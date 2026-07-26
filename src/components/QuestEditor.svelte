<script lang="ts">
  import { RefreshCw, Save, Plus, Search, X, AlertCircle, ScrollText, Target, Gift, Play, Trash2, ChevronDown, ChevronRight, Layers, Clock, MapPin, Sword, Eye, Zap, Copy, GitBranch, LayoutList } from "@lucide/svelte";
  import { loadQuestConfigs, saveJsonFile, api } from "../lib/fileService";
  import { createQuestTemplate, type QuestTemplateType } from "../lib/templates";
  import { t, type Lang } from "../lib/i18n";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import { QUEST_OBJECTIVES, QUEST_OBJECTIVE_CODES, QUEST_ACTIONS, QUEST_ACTION_CODES } from "../lib/types";
  import LangKeyInput from "./LangKeyInput.svelte";
  import AutocompleteInput from "./AutocompleteInput.svelte";
  import ItemPicker from "./ItemPicker.svelte";
  import ConfirmDialog from "./ConfirmDialog.svelte";
  import QuestGraph from "./QuestGraph.svelte";

  interface Props { modPath: string; lang: Lang; initialFilter?: string; }
  let { modPath, lang, initialFilter = "" }: Props = $props();

  interface QuestConfig {
    id: string; cooldown?: number; perPlayer?: boolean; predecessor?: string;
    killObjectives?: { validCodes: string[]; demand: number }[];
    actionObjectives?: { id: string; objectiveId?: string; args: string[]; onCompleteActions?: string }[];
    gatherObjectives?: { validCodes: string[]; demand: number }[];
    itemRewards?: { itemCode: string; amount: number }[];
    randomItemRewards?: { selectAmount: number; items: { itemCode: string; minAmount: number; maxAmount: number }[] };
    actionRewards?: { id: string; args: string[] }[];
    onAcceptedActions?: { id: string; args: string[] }[];
    onFailedActions?: { id: string; args: string[] }[];
    stages?: Stage[];
    [key: string]: any;
  }

  interface Stage {
    stageTitleLangKey: string;
    gatherObjectives?: { validCodes: string[]; demand: number }[];
    killObjectives?: { validCodes: string[]; demand: number }[];
    actionObjectives?: { id: string; objectiveId?: string; args: string[]; onCompleteActions?: string }[];
    onStageCompleteActions?: { id: string; args: string[] }[];
  }

  let quests = $state<{ path: string; data: QuestConfig; category: string }[]>([]);
  let loading = $state(false);
  let error = $state("");
  let selectedQuest = $state<number>(-1);
  let filter = $state("");

  // Apply initial filter from command palette navigation
  $effect(() => { if (initialFilter) filter = initialFilter; });
  let unsavedChanges = $state<Set<string>>(new Set());
  let saveStatus = $state("");
  let expandedSections = $state<Set<string>>(new Set(["meta","killObj","actionObj","itemRewards","actionRewards","onAccepted","stages","gatherObj","randomRewards"]));
  let selectedStage = $state<number>(0);

  let showCreateForm = $state(false);
  let showDeleteDialog = $state(false);
  let newQuestId = $state("");
  let newQuestCategory = $state("");
  let newQuestTemplate = $state<QuestTemplateType>("blank");
  let createError = $state("");
  let localizationData = $state<Record<string, Record<string, string>>>({});
  let entityCodes = $state<string[]>([]);
  let itemCodes = $state<string[]>([]);
  let viewMode = $state<"list" | "graph">(localStorage.getItem("alegacy-quest-view") as any || "list");

  function setViewMode(mode: "list" | "graph") {
    viewMode = mode;
    localStorage.setItem("alegacy-quest-view", mode);
  }

  function selectQuestFromGraph(id: string) {
    const idx = quests.findIndex(q => q.data.id === id);
    if (idx >= 0) {
      selectedQuest = idx;
      viewMode = "list"; // Switch to list to show details
    }
  }

  let categories = $derived.by(() => { const cats = new Set<string>(); for (const q of quests) cats.add(q.category); return Array.from(cats).sort(); });
  let allQuestIds = $derived.by(() => quests.map(q => q.data.id));
  let filteredQuests = $derived.by(() => { if (!filter) return quests; const f = filter.toLowerCase(); return quests.filter(q => q.data.id.toLowerCase().includes(f) || q.category.toLowerCase().includes(f)); });
  let currentQuest = $derived.by(() => selectedQuest >= 0 && selectedQuest < quests.length ? quests[selectedQuest] : null);
  let hasStages = $derived.by(() => currentQuest?.data.stages && currentQuest.data.stages.length > 0);
  let currentStage = $derived.by(() => hasStages && currentQuest?.data.stages?.[selectedStage] ? currentQuest.data.stages[selectedStage] : null);

  function toggleSection(id: string) { if (expandedSections.has(id)) expandedSections.delete(id); else expandedSections.add(id); expandedSections = new Set(expandedSections); }
  function markChanged() { if (!currentQuest) return; unsavedChanges.add(currentQuest.path); unsavedChanges = new Set(unsavedChanges); quests = [...quests]; }

  async function loadQuests() {
    if (!modPath) { error = t("quests.selectFolder", lang); return; }
    loading = true; error = "";
    try {
      const [results, langResult, bosses, items] = await Promise.all([
        loadQuestConfigs(modPath),
        api.loadLocalization(modPath),
        api.loadBosses(modPath).catch(() => []),
        api.loadItems(modPath).catch(() => []),
      ]);
      entityCodes = [...new Set(bosses.map((b: any) => b.data?.entityCode).filter((c: any): c is string => typeof c === "string" && c.length > 0))].sort();
      itemCodes = [...new Set(items.map((i: any) => i.item?.itemCode).filter((c: any): c is string => typeof c === "string" && c.length > 0))].sort();
      quests = results.map(r => ({ path: r.path, data: r.data as QuestConfig, category: r.category }));
      // Build localization lookup
      const langObj: Record<string, Record<string, string>> = {};
      for (const lf of langResult) {
        if (!langObj[lf.locale]) langObj[lf.locale] = {};
        Object.assign(langObj[lf.locale], lf.data);
      }
      localizationData = langObj;
      if (quests.length > 0 && selectedQuest < 0) selectedQuest = 0;
      if (quests.length === 0) error = t("quests.notFound", lang);
    } catch (e: any) { error = `${e?.message || e}`; }
    loading = false;
    // Restore last selected quest
    const savedId = localStorage.getItem("alegacy-quest-selected");
    if (savedId) {
      const idx = quests.findIndex(q => q.data.id === savedId);
      if (idx >= 0) selectedQuest = idx;
    }
  }

  // Persist selected quest
  $effect(() => {
    if (selectedQuest >= 0 && quests[selectedQuest]) {
      localStorage.setItem("alegacy-quest-selected", quests[selectedQuest].data.id);
    }
  });

  function updateMeta(field: string, value: string) {
    if (!currentQuest) return;
    if (field === "cooldown") { const n = parseInt(value); currentQuest.data.cooldown = isNaN(n) ? -1 : n; }
    else if (field === "maxCharges") { const n = parseInt(value); currentQuest.data.maxCharges = isNaN(n) || n < 1 ? 1 : n; }
    else if (field === "chargeCooldown") { const n = parseInt(value); currentQuest.data.chargeCooldown = isNaN(n) ? 0 : n; }
    else if (field === "perPlayer") currentQuest.data.perPlayer = value === "true";
    else if (field === "predecessor") currentQuest.data.predecessor = value || undefined;
    else if (field === "id") currentQuest.data.id = value;
    markChanged();
  }

  // Generic action/objective helpers
  function addToArray(arr: any[], item: any) { arr.push(item); markChanged(); }
  function removeFromArray(arr: any[], idx: number) { arr.splice(idx, 1); markChanged(); }
  function updateArg(obj: { args: string[] }, idx: number, value: string) { obj.args[idx] = value; markChanged(); }
  function addArg(obj: { args: string[] }) { obj.args.push(""); markChanged(); }
  function removeArg(obj: { args: string[] }, idx: number) { obj.args.splice(idx, 1); markChanged(); }

  // Kill/Gather objectives
  function addKillObj(target?: Stage) {
    const arr = target ? (target.killObjectives ??= []) : (currentQuest!.data.killObjectives ??= []);
    arr.push({ validCodes: ["entity-code"], demand: 1 }); markChanged();
  }
  function addGatherObj(target?: Stage) {
    const arr = target ? (target.gatherObjectives ??= []) : (currentQuest!.data.gatherObjectives ??= []);
    arr.push({ validCodes: ["game:item-code"], demand: 1 }); markChanged();
  }
  function addActionObj(type: string, target?: Stage) {
    const arr = target ? (target.actionObjectives ??= []) : (currentQuest!.data.actionObjectives ??= []);
    arr.push({ id: type, args: [currentQuest!.data.id] }); markChanged();
  }
  function addAction(type: string, section: "actionRewards" | "onAcceptedActions" | "onFailedActions") {
    if (!currentQuest) return;
    const arr = (currentQuest.data[section] ??= []) as any[];
    arr.push({ id: type, args: [] }); markChanged();
  }
  function addStageAction(type: string) {
    if (!currentStage) return;
    (currentStage.onStageCompleteActions ??= []).push({ id: type, args: [] }); markChanged();
  }

  // Item rewards
  function addItemReward() { if (!currentQuest) return; (currentQuest.data.itemRewards ??= []).push({ itemCode: "game:item", amount: 1 }); markChanged(); }
  function addRandomRewardItem() {
    if (!currentQuest) return;
    if (!currentQuest.data.randomItemRewards) currentQuest.data.randomItemRewards = { selectAmount: 2, items: [] };
    currentQuest.data.randomItemRewards.items.push({ itemCode: "game:item", minAmount: 1, maxAmount: 3 }); markChanged();
  }

  // Stages
  function addStage() {
    if (!currentQuest) return;
    (currentQuest.data.stages ??= []).push({ stageTitleLangKey: `${currentQuest.data.id}-stage${(currentQuest.data.stages?.length || 0) + 1}-title`, actionObjectives: [] });
    selectedStage = (currentQuest.data.stages?.length || 1) - 1; markChanged();
  }
  function removeStage(idx: number) {
    if (!currentQuest?.data.stages) return;
    currentQuest.data.stages.splice(idx, 1);
    if (selectedStage >= (currentQuest.data.stages.length || 0)) selectedStage = Math.max(0, (currentQuest.data.stages.length || 0) - 1);
    markChanged();
  }
  function moveStage(idx: number, direction: -1 | 1) {
    if (!currentQuest?.data.stages) return;
    const newIdx = idx + direction;
    if (newIdx < 0 || newIdx >= currentQuest.data.stages.length) return;
    const temp = currentQuest.data.stages[idx];
    currentQuest.data.stages[idx] = currentQuest.data.stages[newIdx];
    currentQuest.data.stages[newIdx] = temp;
    selectedStage = newIdx;
    markChanged();
  }
  function convertToStaged() {
    if (!currentQuest || hasStages) return;
    const stage: Stage = { stageTitleLangKey: `${currentQuest.data.id}-stage1-title`, killObjectives: currentQuest.data.killObjectives, gatherObjectives: currentQuest.data.gatherObjectives, actionObjectives: currentQuest.data.actionObjectives };
    currentQuest.data.stages = [stage];
    delete currentQuest.data.killObjectives; delete currentQuest.data.gatherObjectives; delete currentQuest.data.actionObjectives;
    selectedStage = 0; markChanged();
  }

  // Duplicate quest
  function duplicateQuest() {
    if (!currentQuest) return;
    const newData = JSON.parse(JSON.stringify(currentQuest.data));
    newData.id = newData.id + "-copy";
    quests = [...quests, { path: currentQuest.path, data: newData, category: currentQuest.category }];
    unsavedChanges.add(currentQuest.path); unsavedChanges = new Set(unsavedChanges);
    selectedQuest = quests.length - 1;
  }

  async function saveCurrentQuest() {
    if (!currentQuest) return; saveStatus = t("quests.saving", lang);
    try { await saveJsonFile(currentQuest.path, currentQuest.data); unsavedChanges.delete(currentQuest.path); unsavedChanges = new Set(unsavedChanges); saveStatus = t("quests.saved", lang); setTimeout(() => saveStatus = "", 3000); }
    catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  // Objective icon helper
  function getObjIcon(id: string): string {
    if (["walkdistance","reachwaypoint","inland","landgate"].includes(id)) return "🗺️";
    if (["randomkill","killnear","killactiontarget","killwithweapon"].includes(id)) return "⚔️";
    if (["hasitem","wearing"].includes(id)) return "🎒";
    if (["interactat","interactcount","interactwithentity"].includes(id)) return "👆";
    if (["timeofday","timer"].includes(id)) return "⏰";
    if (["checkvariable","hasattribute"].includes(id)) return "🔍";
    if (["harvestcrop","mineblock","placeblock","fishcatch","craftitem","smeltitem"].includes(id)) return "⛏️";
    if (["temporalstorm"].includes(id)) return "🌩️";
    if (["sequence"].includes(id)) return "📋";
    return "📌";
  }

  async function handleCreateLangKey(key: string) {
    if (!modPath || !key) return;
    try {
      await api.addLocalizationKey(modPath, key, "");
      const langResult = await api.loadLocalization(modPath);
      const langObj: Record<string, Record<string, string>> = {};
      for (const lf of langResult) {
        if (!langObj[lf.locale]) langObj[lf.locale] = {};
        Object.assign(langObj[lf.locale], lf.data);
      }
      localizationData = langObj;
    } catch (e: any) { console.error("Failed to create lang key:", e); }
  }

  // Get translated quest title for sidebar display
  function getQuestTitle(questId: string): string {
    const bareKey = questId.includes(":") ? questId.split(":").slice(1).join(":") : questId;
    const fullPrefix = questId.includes(":") ? questId : "";
    const keysToTry = [
      bareKey + "-title", bareKey + "-name", bareKey,
      fullPrefix + "-title", fullPrefix + "-name", fullPrefix,
    ].filter(Boolean);
    for (const k of keysToTry) {
      const translated = localizationData[lang]?.[k] || localizationData["ru"]?.[k] || localizationData["en"]?.[k];
      if (translated) return translated;
    }
    return "";
  }

  // Create new quest
  async function createQuest() {
    createError = "";
    const id = newQuestId.trim();
    const category = newQuestCategory.trim();

    if (!id || id.length < 3 || id.length > 64) { createError = "ID must be 3-64 characters"; return; }
    if (!/^[a-z0-9\-:]+$/.test(id)) { createError = "ID can only contain a-z, 0-9, dash, colon"; return; }
    if (!category) { createError = "Category is required"; return; }

    try {
      await api.createQuestFile(modPath, category, id, createQuestTemplate(id, newQuestTemplate));

      // Reload and select the new quest
      await loadQuests();
      const idx = quests.findIndex(q => q.data.id === id && q.category === category);
      if (idx >= 0) selectedQuest = idx;

      // Reset form
      showCreateForm = false;
      newQuestId = "";
      newQuestCategory = "";
    } catch (e: any) { createError = e?.message || String(e); }
  }

  async function deleteQuest() {
    if (!currentQuest) return;
    try {
      await api.deleteJsonFile(currentQuest.path);
      showDeleteDialog = false;
      await loadQuests();
      if (selectedQuest >= quests.length) selectedQuest = Math.max(0, quests.length - 1);
    } catch (e: any) { error = e?.message || String(e); showDeleteDialog = false; }
  }

  $effect(() => { if (modPath) loadQuests(); });
  $effect(() => onEditorSave(saveCurrentQuest));
</script>

{#snippet actionNode(action: {id: string; args: string[]}, onRemove: () => void, color: string)}
  <div class="bg-zinc-950 border border-zinc-800 rounded-md p-2.5">
    <div class="flex items-center gap-2 mb-1.5">
      <span class="font-mono text-xs font-semibold" style="color: {color}">{action.id}</span>
      <span class="text-[10px] text-zinc-500 truncate flex-1">{QUEST_ACTIONS[action.id]?.[lang] || QUEST_ACTIONS[action.id]?.["en"] || ""}</span>
      <button onclick={onRemove} class="p-0.5 text-zinc-600 hover:text-red-400 rounded"><X size={11} /></button>
    </div>
    <div class="flex flex-wrap gap-1 items-center">
      {#each action.args as arg, argIdx}
        <input type="text" value={arg} onchange={(e) => { action.args[argIdx] = (e.target as HTMLInputElement).value; markChanged(); }} class="text-[11px] font-mono w-28 px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded" />
      {/each}
      <button onclick={() => { action.args.push(""); markChanged(); }} class="text-[10px] text-zinc-600 hover:text-zinc-300 border border-dashed border-zinc-700 rounded px-1.5 py-0.5">+</button>
    </div>
  </div>
{/snippet}

{#snippet objectiveNode(obj: {id: string; objectiveId?: string; args: string[]; onCompleteActions?: string}, onRemove: () => void)}
  <div class="bg-zinc-950 border border-zinc-800 rounded-md p-2.5">
    <div class="flex items-center gap-2 mb-1.5">
      <span class="text-sm">{getObjIcon(obj.id)}</span>
      <span class="font-mono text-xs text-blue-400 font-semibold">{obj.id}</span>
      <span class="text-[10px] text-zinc-500 truncate flex-1">{QUEST_OBJECTIVES[obj.id]?.[lang] || QUEST_OBJECTIVES[obj.id]?.["en"] || ""}</span>
      <button onclick={onRemove} class="p-0.5 text-zinc-600 hover:text-red-400 rounded"><X size={11} /></button>
    </div>
    {#if obj.objectiveId !== undefined}
      <div class="mb-1.5"><input type="text" value={obj.objectiveId || ""} onchange={(e) => { obj.objectiveId = (e.target as HTMLInputElement).value; markChanged(); }} class="text-[11px] font-mono w-full px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded" placeholder="objectiveId" /></div>
    {/if}
    <div class="flex flex-wrap gap-1 items-center">
      {#each obj.args as arg, argIdx}
        <input type="text" value={arg} onchange={(e) => { obj.args[argIdx] = (e.target as HTMLInputElement).value; markChanged(); }} class="text-[11px] font-mono w-28 px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded" />
      {/each}
      <button onclick={() => { obj.args.push(""); markChanged(); }} class="text-[10px] text-zinc-600 hover:text-zinc-300 border border-dashed border-zinc-700 rounded px-1.5 py-0.5">+</button>
    </div>
    {#if obj.onCompleteActions !== undefined}
      <div class="mt-1.5"><input type="text" value={obj.onCompleteActions || ""} onchange={(e) => { obj.onCompleteActions = (e.target as HTMLInputElement).value; markChanged(); }} class="text-[10px] font-mono w-full px-1.5 py-0.5 bg-zinc-900 border border-emerald-800/30 rounded text-emerald-400/70" placeholder="onCompleteActions..." /></div>
    {/if}
  </div>
{/snippet}

{#snippet killGatherNode(obj: {validCodes: string[]; demand: number}, type: string, onRemove: () => void)}
  <div class="flex items-center gap-2 bg-zinc-950 border border-zinc-800 rounded-md p-2">
    <span class="text-sm">{type === "kill" ? "⚔️" : "📦"}</span>
    {#if type === "kill"}
      <AutocompleteInput value={obj.validCodes.join(", ")} suggestions={entityCodes} placeholder="entity-code" className="flex-1 text-xs font-mono" onchange={(v) => { obj.validCodes = v.split(",").map(s => s.trim()).filter(s => s); markChanged(); }} />
    {:else}
      <ItemPicker value={obj.validCodes.join(", ")} {modPath} {lang} placeholder="item-code" className="flex-1 text-xs font-mono" onchange={(v) => { obj.validCodes = v.split(",").map(s => s.trim()).filter(s => s); markChanged(); }} />
    {/if}
    <span class="text-[10px] text-zinc-500">×</span>
    <input type="number" value={obj.demand} onchange={(e) => { const n = parseInt((e.target as HTMLInputElement).value); if (!isNaN(n)) obj.demand = n; markChanged(); }} class="w-12 text-xs text-center" />
    <button onclick={onRemove} class="p-1 text-zinc-500 hover:text-red-400 rounded"><X size={11} /></button>
  </div>
{/snippet}

{#snippet sectionHeader(id: string, Icon: any, title: string, count: number, addFn?: () => void, selectFn?: (type: string) => void)}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <div onclick={() => toggleSection(id)} class="flex items-center gap-2 px-4 py-2.5 bg-zinc-900/50 hover:bg-zinc-900 cursor-pointer rounded-t-lg border border-zinc-800">
    {#if expandedSections.has(id)}<ChevronDown size={13} class="text-zinc-500" />{:else}<ChevronRight size={13} class="text-zinc-500" />{/if}
    <Icon size={14} class="text-zinc-400" />
    <span class="text-sm font-semibold text-zinc-100">{title}</span>
    <span class="text-zinc-500 text-xs">({count})</span>
    {#if addFn}
      <button onclick={(e) => { e.stopPropagation(); addFn(); }} class="ml-auto flex items-center gap-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 px-2 py-1 rounded text-xs"><Plus size={11} /></button>
    {/if}
    {#if selectFn}
      <select onclick={(e) => e.stopPropagation()} onchange={(e) => { const v = (e.target as HTMLSelectElement).value; if (v) { selectFn(v); (e.target as HTMLSelectElement).value = ""; } }} class="ml-auto bg-zinc-800 border border-zinc-700 text-zinc-300 text-[11px] rounded px-2 py-1">
        <option value="">+ Add...</option>
        {#each QUEST_OBJECTIVE_CODES as code}<option value={code}>{getObjIcon(code)} {QUEST_OBJECTIVES[code]?.[lang] || QUEST_OBJECTIVES[code]?.["en"] || code}</option>{/each}
      </select>
    {/if}
  </div>
{/snippet}

{#snippet actionSectionHeader(id: string, Icon: any, title: string, count: number, addFn: (type: string) => void, color: string)}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <div onclick={() => toggleSection(id)} class="flex items-center gap-2 px-4 py-2.5 bg-zinc-900/50 hover:bg-zinc-900 cursor-pointer rounded-t-lg border border-zinc-800">
    {#if expandedSections.has(id)}<ChevronDown size={13} class="text-zinc-500" />{:else}<ChevronRight size={13} class="text-zinc-500" />{/if}
    <Icon size={14} style="color: {color}" />
    <span class="text-sm font-semibold text-zinc-100">{title}</span>
    <span class="text-zinc-500 text-xs">({count})</span>
    <select onclick={(e) => e.stopPropagation()} onchange={(e) => { const v = (e.target as HTMLSelectElement).value; if (v) { addFn(v); (e.target as HTMLSelectElement).value = ""; } }} class="ml-auto bg-zinc-800 border border-zinc-700 text-zinc-300 text-[11px] rounded px-2 py-1">
      <option value="">+ Add...</option>
      {#each QUEST_ACTION_CODES as code}<option value={code}>{QUEST_ACTIONS[code]?.[lang] || QUEST_ACTIONS[code]?.["en"] || code}</option>{/each}
    </select>
  </div>
{/snippet}

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100">{t("quests.title", lang)}</h2>
    <span class="text-xs text-zinc-500">{quests.length} {t("quests.total", lang)}</span>

    <!-- View mode toggle -->
    <div class="flex items-center gap-0.5 bg-zinc-900 border border-zinc-800 rounded-md p-0.5 ml-3">
      <button onclick={() => setViewMode("list")} class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors {viewMode === 'list' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><LayoutList size={12} />{lang === "ru" ? "Список" : "List"}</button>
      <button onclick={() => setViewMode("graph")} class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors {viewMode === 'graph' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><GitBranch size={12} />{lang === "ru" ? "Граф" : "Graph"}</button>
    </div>

    <div class="ml-auto flex items-center gap-2">
      <button onclick={() => showCreateForm = !showCreateForm} class="flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Plus size={13} />{t("create.quest", lang)}</button>
      <button onclick={loadQuests} disabled={loading} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if currentQuest}<button onclick={duplicateQuest} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Copy size={13} /></button><button onclick={() => showDeleteDialog = true} class="flex items-center gap-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Trash2 size={13} /></button>{/if}
      {#if unsavedChanges.size > 0}<button onclick={saveCurrentQuest} class="flex items-center gap-1.5 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{t("quests.save", lang)}</button>{/if}
    </div>
  </div>
  {#if showCreateForm}
  <div class="px-6 py-3 border-b border-zinc-800 bg-zinc-900/50">
    <div class="flex items-end gap-3">
      <div class="flex flex-col gap-1">
        <span class="text-xs text-zinc-400">{t("form.questId", lang)}</span>
        <input type="text" bind:value={newQuestId} placeholder="my-quest-id" class="bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs text-zinc-200 w-48 focus:border-emerald-500/50 focus:outline-none" />
      </div>
      <div class="flex flex-col gap-1">
        <span class="text-xs text-zinc-400">{t("form.category", lang)}</span>
        <div class="flex gap-1">
          <select bind:value={newQuestCategory} class="bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs text-zinc-200 focus:border-emerald-500/50 focus:outline-none">
            <option value="">{t("form.selectOrNew", lang)}</option>
            {#each categories as cat}<option value={cat}>{cat}</option>{/each}
          </select>
          <input type="text" bind:value={newQuestCategory} placeholder="new-category" class="bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs text-zinc-200 w-32 focus:border-emerald-500/50 focus:outline-none" />
        </div>
      </div>
      <div class="flex flex-col gap-1">
        <span class="text-xs text-zinc-400">{t("form.template", lang)}</span>
        <select bind:value={newQuestTemplate} class="bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs text-zinc-200 focus:border-emerald-500/50 focus:outline-none">
          <option value="blank">{lang === "ru" ? "Пустой" : "Blank"}</option>
          <option value="kill">{lang === "ru" ? "Убить мобов" : "Kill mobs"}</option>
          <option value="gather">{lang === "ru" ? "Собрать предметы" : "Gather items"}</option>
          <option value="explore">{lang === "ru" ? "Дойти до точки" : "Reach waypoint"}</option>
          <option value="staged">{lang === "ru" ? "Многоэтапный" : "Multi-stage"}</option>
        </select>
      </div>
      <button onclick={createQuest} class="flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Plus size={13} />{t("common.create", lang)}</button>
      <button onclick={() => { showCreateForm = false; createError = ""; }} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><X size={13} /></button>
    </div>
    {#if createError}<p class="mt-2 text-xs text-red-400">{createError}</p>{/if}
  </div>
  {/if}
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if error}<div class="mx-6 mt-4 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  {#if loading}
    <div class="flex-1 flex items-center justify-center text-zinc-500 text-sm"><RefreshCw size={16} class="animate-spin mr-2" /></div>
  {:else if viewMode === "graph"}
    <div class="flex-1 overflow-hidden">
      <QuestGraph {modPath} {lang} onSelectQuest={selectQuestFromGraph} />
    </div>
  {:else if quests.length > 0}
    <div class="flex-1 flex overflow-hidden">
      <!-- Quest list -->
      <div class="w-64 border-r border-zinc-800 bg-zinc-950 flex flex-col">
        <div class="p-3 border-b border-zinc-800"><div class="relative"><Search size={13} class="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500" /><input type="text" placeholder={t("common.filter", lang)} bind:value={filter} class="pl-8 pr-3 py-1.5 w-full text-xs" /></div></div>
        <div class="flex-1 overflow-y-auto p-2">
          {#each categories as cat}
            <div class="mb-3">
              <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider px-2 mb-1">{cat}</div>
              {#each filteredQuests.filter(q => q.category === cat) as quest}
                {@const idx = quests.indexOf(quest)}
                <button onclick={() => { selectedQuest = idx; selectedStage = 0; }} class="w-full text-left px-3 py-1.5 rounded text-[11px] transition-colors {selectedQuest === idx ? 'bg-blue-500/10 text-blue-400 border border-blue-500/30' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'} {unsavedChanges.has(quest.path) ? '!border-emerald-500/40' : ''}">
                  {#if quest.data.stages?.length && getQuestTitle(quest.data.id)}
                    <div class="flex items-center gap-1.5">
                      <Layers size={10} class="text-purple-400 shrink-0" />
                      <div class="flex-1 min-w-0">
                        <div class="truncate text-zinc-200">{getQuestTitle(quest.data.id)}</div>
                        <div class="truncate font-mono text-[9px] text-zinc-600">{quest.data.id.split(":").pop()}</div>
                      </div>
                    </div>
                  {:else if getQuestTitle(quest.data.id)}
                    <div class="flex items-center gap-1.5">
                      <div class="flex-1 min-w-0">
                        <div class="truncate text-zinc-200">{getQuestTitle(quest.data.id)}</div>
                        <div class="truncate font-mono text-[9px] text-zinc-600">{quest.data.id.split(":").pop()}</div>
                      </div>
                    </div>
                  {:else}
                    <div class="flex items-center gap-1.5">
                      {#if quest.data.stages?.length}<Layers size={10} class="text-purple-400 shrink-0" />{/if}
                      <span class="truncate font-mono">{quest.data.id.split(":").pop()}</span>
                    </div>
                  {/if}
                </button>
              {/each}
            </div>
          {/each}
        </div>
      </div>

      <!-- Quest details -->
      <div class="flex-1 overflow-y-auto p-6">
        {#if currentQuest}
          <div class="max-w-4xl space-y-4">
            <!-- Header -->
            <div class="flex items-center gap-3 pb-4 border-b border-zinc-800">
              <ScrollText size={20} class="text-zinc-400" />
              <input type="text" value={currentQuest.data.id} onchange={(e) => updateMeta("id", (e.target as HTMLInputElement).value)} class="text-lg font-semibold text-zinc-100 font-mono bg-transparent border-b border-transparent hover:border-zinc-700 focus:border-blue-500 outline-none flex-1" />
              {#if hasStages}<span class="text-[10px] bg-purple-500/10 text-purple-400 px-2 py-0.5 rounded border border-purple-500/20">{currentQuest.data.stages?.length} stages</span>{/if}
              {#if currentQuest.data.perPlayer}<span class="text-[10px] bg-blue-500/10 text-blue-400 px-2 py-0.5 rounded border border-blue-500/20">per-player</span>{/if}
              {#if (currentQuest.data.maxCharges ?? 1) > 1}<span class="text-[10px] bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded border border-amber-500/20">{currentQuest.data.maxCharges} charges</span>{/if}
            </div>

            <!-- Meta -->
            <div class="grid grid-cols-4 gap-3">
              <div><span class="text-[10px] text-zinc-500 uppercase">Cooldown</span><input type="number" value={currentQuest.data.cooldown ?? -1} onchange={(e) => updateMeta("cooldown", (e.target as HTMLInputElement).value)} class="w-full text-xs mt-0.5" /></div>
              <div><span class="text-[10px] text-zinc-500 uppercase">Max Charges</span><input type="number" min="1" value={currentQuest.data.maxCharges ?? 1} onchange={(e) => updateMeta("maxCharges", (e.target as HTMLInputElement).value)} class="w-full text-xs mt-0.5" /></div>
              <div><span class="text-[10px] text-zinc-500 uppercase">Charge Cooldown</span><input type="number" value={currentQuest.data.chargeCooldown ?? 0} onchange={(e) => updateMeta("chargeCooldown", (e.target as HTMLInputElement).value)} class="w-full text-xs mt-0.5" /></div>
              <div><span class="text-[10px] text-zinc-500 uppercase">Per Player</span><select value={currentQuest.data.perPlayer ? "true" : "false"} onchange={(e) => updateMeta("perPlayer", (e.target as HTMLSelectElement).value)} class="w-full text-xs mt-0.5 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300"><option value="true">true</option><option value="false">false</option></select></div>
              <div><span class="text-[10px] text-zinc-500 uppercase">Predecessor</span>
                <AutocompleteInput
                  value={currentQuest.data.predecessor || ""}
                  suggestions={allQuestIds}
                  placeholder="none"
                  className="w-full text-xs mt-0.5 font-mono"
                  onchange={(v) => updateMeta("predecessor", v)}
                />
              </div>
              <div class="flex items-end">
                {#if !hasStages}<button onclick={convertToStaged} class="w-full flex items-center justify-center gap-1.5 bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 text-purple-400 px-2 py-1.5 rounded text-xs transition-colors"><Layers size={12} />{lang === "ru" ? "→ Стадии" : "→ Stages"}</button>{/if}
              </div>
            </div>

            {#if hasStages}
              <!-- STAGED QUEST -->
              <div class="border border-purple-500/20 bg-purple-500/5 rounded-lg p-4">
                <div class="flex items-center gap-2 mb-3">
                  <Layers size={14} class="text-purple-400" />
                  <h4 class="text-sm font-semibold text-purple-300">Stages ({currentQuest.data.stages?.length})</h4>
                  <button onclick={addStage} class="ml-auto flex items-center gap-1 bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 text-purple-400 px-2 py-1 rounded text-xs"><Plus size={11} /></button>
                </div>
                <!-- Stage tabs -->
                <div class="flex items-center gap-1 mb-4 flex-wrap">
                  {#each currentQuest.data.stages || [] as stage, idx}
                    <div class="flex items-center gap-0.5">
                      {#if idx > 0}
                        <button onclick={() => moveStage(idx, -1)} class="text-zinc-600 hover:text-purple-400 text-[10px] px-0.5" title="Move left">◀</button>
                      {/if}
                      <button onclick={() => selectedStage = idx} class="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium transition-colors {selectedStage === idx ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30' : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200'}">
                        Stage {idx + 1}
                      </button>
                      {#if idx < (currentQuest.data.stages?.length || 0) - 1}
                        <button onclick={() => moveStage(idx, 1)} class="text-zinc-600 hover:text-purple-400 text-[10px] px-0.5" title="Move right">▶</button>
                      {/if}
                      <!-- svelte-ignore a11y_no_static_element_interactions -->
                      <!-- svelte-ignore a11y_click_events_have_key_events -->
                      <span onclick={(e) => { e.stopPropagation(); removeStage(idx); }} class="text-zinc-600 hover:text-red-400 cursor-pointer"><X size={10} /></span>
                    </div>
                  {/each}
                </div>

                {#if currentStage}
                  <div class="space-y-3">
                    <div><span class="text-[10px] text-zinc-500 uppercase">Stage Title Lang Key</span>
                      <LangKeyInput
                        value={currentStage.stageTitleLangKey}
                        {lang}
                        {localizationData}
                        placeholder="quest-stage-title-key"
                        onchange={(v) => { currentStage.stageTitleLangKey = v; markChanged(); }}
                        oncreatekey={handleCreateLangKey}
                      />
                    </div>

                    <!-- Stage Kill Objectives -->
                    {#if currentStage.killObjectives?.length || true}
                      <div class="space-y-1.5">
                        <div class="flex items-center gap-2"><span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("quests.killObj", lang)}</span><button onclick={() => addKillObj(currentStage)} class="text-[10px] text-zinc-600 hover:text-emerald-400">+add</button></div>
                        {#each currentStage.killObjectives || [] as obj, idx}
                          {@render killGatherNode(obj, "kill", () => { currentStage.killObjectives?.splice(idx, 1); markChanged(); })}
                        {/each}
                      </div>
                    {/if}

                    <!-- Stage Gather Objectives -->
                    <div class="space-y-1.5">
                      <div class="flex items-center gap-2"><span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("quests.gatherObj", lang)}</span><button onclick={() => addGatherObj(currentStage)} class="text-[10px] text-zinc-600 hover:text-emerald-400">+add</button></div>
                      {#each currentStage.gatherObjectives || [] as obj, idx}
                        {@render killGatherNode(obj, "gather", () => { currentStage.gatherObjectives?.splice(idx, 1); markChanged(); })}
                      {/each}
                    </div>

                    <!-- Stage Action Objectives -->
                    <div class="space-y-1.5">
                      <div class="flex items-center gap-2">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("quests.actionObj", lang)}</span>
                        <select onchange={(e) => { const v = (e.target as HTMLSelectElement).value; if (v) { addActionObj(v, currentStage); (e.target as HTMLSelectElement).value = ""; } }} class="text-[10px] bg-zinc-800 border border-zinc-700 text-zinc-400 rounded px-1.5 py-0.5"><option value="">+add</option>{#each QUEST_OBJECTIVE_CODES as c}<option value={c}>{QUEST_OBJECTIVES[c]?.[lang] || QUEST_OBJECTIVES[c]?.["en"] || c}</option>{/each}</select>
                      </div>
                      {#each currentStage.actionObjectives || [] as obj, idx}
                        {@render objectiveNode(obj, () => { currentStage.actionObjectives?.splice(idx, 1); markChanged(); })}
                      {/each}
                    </div>

                    <!-- Stage Complete Actions -->
                    <div class="space-y-1.5">
                      <div class="flex items-center gap-2">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("quests.onStageComplete", lang)}</span>
                        <select onchange={(e) => { const v = (e.target as HTMLSelectElement).value; if (v) { addStageAction(v); (e.target as HTMLSelectElement).value = ""; } }} class="text-[10px] bg-zinc-800 border border-zinc-700 text-zinc-400 rounded px-1.5 py-0.5"><option value="">+add</option>{#each QUEST_ACTION_CODES as c}<option value={c}>{QUEST_ACTIONS[c]?.[lang] || QUEST_ACTIONS[c]?.["en"] || c}</option>{/each}</select>
                      </div>
                      {#each currentStage.onStageCompleteActions || [] as action, idx}
                        {@render actionNode(action, () => { currentStage.onStageCompleteActions?.splice(idx, 1); markChanged(); }, "#a78bfa")}
                      {/each}
                    </div>
                  </div>
                {/if}
              </div>
            {:else}
              <!-- NON-STAGED: Kill/Gather/Action Objectives -->
              <div class="rounded-lg overflow-hidden border border-zinc-800">
                {@render sectionHeader("killObj", Target, t("quests.killObj", lang), currentQuest.data.killObjectives?.length ?? 0, () => addKillObj())}
                {#if expandedSections.has("killObj") && currentQuest.data.killObjectives?.length}
                  <div class="p-3 space-y-1.5 border-x border-b border-zinc-800 rounded-b-lg">{#each currentQuest.data.killObjectives as obj, idx}{@render killGatherNode(obj, "kill", () => { currentQuest.data.killObjectives?.splice(idx, 1); markChanged(); })}{/each}</div>
                {/if}
              </div>

              <div class="rounded-lg overflow-hidden border border-zinc-800">
                {@render sectionHeader("gatherObj", Gift, t("quests.gatherObj", lang), currentQuest.data.gatherObjectives?.length ?? 0, () => addGatherObj())}
                {#if expandedSections.has("gatherObj") && currentQuest.data.gatherObjectives?.length}
                  <div class="p-3 space-y-1.5 border-x border-b border-zinc-800 rounded-b-lg">{#each currentQuest.data.gatherObjectives as obj, idx}{@render killGatherNode(obj, "gather", () => { currentQuest.data.gatherObjectives?.splice(idx, 1); markChanged(); })}{/each}</div>
                {/if}
              </div>

              <div class="rounded-lg overflow-hidden border border-zinc-800">
                {@render sectionHeader("actionObj", Target, t("quests.actionObj", lang), currentQuest.data.actionObjectives?.length ?? 0, undefined, (type) => addActionObj(type))}
                {#if expandedSections.has("actionObj") && currentQuest.data.actionObjectives?.length}
                  <div class="p-3 space-y-2 border-x border-b border-zinc-800 rounded-b-lg">{#each currentQuest.data.actionObjectives as obj, idx}{@render objectiveNode(obj, () => { currentQuest.data.actionObjectives?.splice(idx, 1); markChanged(); })}{/each}</div>
                {/if}
              </div>
            {/if}

            <!-- Rewards (always shown) -->
            <div class="rounded-lg overflow-hidden border border-zinc-800">
              {@render sectionHeader("itemRewards", Gift, t("quests.itemRewards", lang), currentQuest.data.itemRewards?.length ?? 0, addItemReward)}
              {#if expandedSections.has("itemRewards") && currentQuest.data.itemRewards?.length}
                <div class="p-3 space-y-1.5 border-x border-b border-zinc-800 rounded-b-lg">
                  {#each currentQuest.data.itemRewards as reward, idx}
                    <div class="flex items-center gap-2 bg-zinc-950 border border-zinc-800 rounded-md p-2">
                      <ItemPicker value={reward.itemCode} {modPath} {lang} onchange={(v) => { reward.itemCode = v; markChanged(); }} className="flex-1 text-xs font-mono" />
                      <span class="text-[10px] text-zinc-500">×</span>
                      <input type="number" value={reward.amount} onchange={(e) => { const n = parseInt((e.target as HTMLInputElement).value); if (!isNaN(n)) reward.amount = n; markChanged(); }} class="w-12 text-xs text-center" />
                      <button onclick={() => { currentQuest.data.itemRewards?.splice(idx, 1); markChanged(); }} class="p-1 text-zinc-500 hover:text-red-400 rounded"><X size={11} /></button>
                    </div>
                  {/each}
                </div>
              {/if}
            </div>

            <!-- Random Item Rewards -->
            <div class="rounded-lg overflow-hidden border border-zinc-800">
              {@render sectionHeader("randomRewards", Zap, t("quests.randomRewards", lang), currentQuest.data.randomItemRewards?.items?.length ?? 0, addRandomRewardItem)}
              {#if expandedSections.has("randomRewards") && currentQuest.data.randomItemRewards}
                <div class="p-3 space-y-2 border-x border-b border-zinc-800 rounded-b-lg">
                  <div class="flex items-center gap-2 mb-2"><span class="text-[10px] text-zinc-500">Select:</span><input type="number" value={currentQuest.data.randomItemRewards.selectAmount} onchange={(e) => { const n = parseInt((e.target as HTMLInputElement).value); if (!isNaN(n) && currentQuest.data.randomItemRewards) currentQuest.data.randomItemRewards.selectAmount = n; markChanged(); }} class="w-12 text-xs text-center" /></div>
                  {#each currentQuest.data.randomItemRewards.items as item, idx}
                    <div class="flex items-center gap-2 bg-zinc-950 border border-zinc-800 rounded-md p-2">
                      <ItemPicker value={item.itemCode} {modPath} {lang} onchange={(v) => { item.itemCode = v; markChanged(); }} className="flex-1 text-xs font-mono" />
                      <input type="number" value={item.minAmount} onchange={(e) => { const n = parseInt((e.target as HTMLInputElement).value); if (!isNaN(n)) item.minAmount = n; markChanged(); }} class="w-10 text-xs text-center" title="min" />
                      <span class="text-[10px] text-zinc-600">-</span>
                      <input type="number" value={item.maxAmount} onchange={(e) => { const n = parseInt((e.target as HTMLInputElement).value); if (!isNaN(n)) item.maxAmount = n; markChanged(); }} class="w-10 text-xs text-center" title="max" />
                      <button onclick={() => { currentQuest.data.randomItemRewards?.items.splice(idx, 1); markChanged(); }} class="p-1 text-zinc-500 hover:text-red-400 rounded"><X size={11} /></button>
                    </div>
                  {/each}
                </div>
              {/if}
            </div>

            <!-- Action Rewards -->
            <div class="rounded-lg overflow-hidden border border-zinc-800">
              {@render actionSectionHeader("actionRewards", Gift, t("quests.actionRewards", lang), currentQuest.data.actionRewards?.length ?? 0, (type) => addAction(type, "actionRewards"), "#34d399")}
              {#if expandedSections.has("actionRewards") && currentQuest.data.actionRewards?.length}
                <div class="p-3 space-y-2 border-x border-b border-zinc-800 rounded-b-lg">{#each currentQuest.data.actionRewards as action, idx}{@render actionNode(action, () => { currentQuest.data.actionRewards?.splice(idx, 1); markChanged(); }, "#34d399")}{/each}</div>
              {/if}
            </div>

            <!-- On Accepted -->
            <div class="rounded-lg overflow-hidden border border-zinc-800">
              {@render actionSectionHeader("onAccepted", Play, t("quests.onAccepted", lang), currentQuest.data.onAcceptedActions?.length ?? 0, (type) => addAction(type, "onAcceptedActions"), "#f59e0b")}
              {#if expandedSections.has("onAccepted") && currentQuest.data.onAcceptedActions?.length}
                <div class="p-3 space-y-2 border-x border-b border-zinc-800 rounded-b-lg">{#each currentQuest.data.onAcceptedActions as action, idx}{@render actionNode(action, () => { currentQuest.data.onAcceptedActions?.splice(idx, 1); markChanged(); }, "#f59e0b")}{/each}</div>
              {/if}
            </div>

            <!-- Raw JSON -->
            <details class="border border-zinc-800 rounded-lg"><summary class="px-4 py-2 text-xs text-zinc-400 cursor-pointer hover:text-zinc-200 select-none">Raw JSON</summary><pre class="px-4 pb-4 text-[10px] font-mono text-zinc-500 overflow-auto max-h-96">{JSON.stringify(currentQuest.data, null, 2)}</pre></details>
          </div>
        {:else}
          <div class="h-full flex items-center justify-center text-zinc-500 text-sm">{t("quests.select", lang)}</div>
        {/if}
      </div>
    </div>
  {/if}

<ConfirmDialog
  open={showDeleteDialog}
  title={lang === "ru" ? "Удалить квест" : "Delete Quest"}
  message={lang === "ru" ? `Удалить квест "${currentQuest?.data.id}"?` : `Delete quest "${currentQuest?.data.id}"?`}
  {lang}
  onconfirm={deleteQuest}
  oncancel={() => showDeleteDialog = false}
/>
</div>
