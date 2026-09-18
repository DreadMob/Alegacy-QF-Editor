<script lang="ts">
  import { RefreshCw, Save, Plus, Search, X, AlertCircle, ScrollText, Target, Gift, Play, Trash2, ChevronDown, ChevronRight, Layers, Clock, MapPin, Sword, Eye, Zap, Copy, GitBranch, LayoutList, Shield } from "@lucide/svelte";
  import { loadQuestConfigs, saveJsonFile, api } from "../lib/fileService";
  import { createQuestTemplate, QUEST_TEMPLATES, type QuestTemplateType } from "../lib/templates";
  import { t, type Lang } from "../lib/i18n";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import { recordChange, seedSnapshot, markSaved, snapshotFor, onEditorHistory } from "../lib/dirtyStore";
  import { QUEST_OBJECTIVES, QUEST_OBJECTIVE_CODES, QUEST_ACTIONS, QUEST_ACTION_CODES, QUEST_TRACKER_TYPES } from "../lib/types";
  import LangKeyInput from "./LangKeyInput.svelte";
  import AutocompleteInput from "./AutocompleteInput.svelte";
  import ItemPicker from "./ItemPicker.svelte";
  import ConfirmDialog from "./ConfirmDialog.svelte";
  import QuestGraph from "./QuestGraph.svelte";

  interface Props { modPath: string; lang: Lang; initialFilter?: string; }
  let { modPath, lang, initialFilter = "" }: Props = $props();

  // Types derived from the framework's JSON schema (docs/schemas/quest.schema.json)
  // — regenerated via `npm run sync-schemas`; editor-only strictness via intersections.
  import type {
    Quest as SchemaQuest, Objective as SchemaObjective, Stage as SchemaStage,
    Action as SchemaAction, CustomObjective as SchemaCustomObjective,
  } from "../lib/generated/questSchema";

  interface Objective extends SchemaObjective { demand: number; [key: string]: any; }
  interface CustomObjective extends SchemaCustomObjective { demand: number; type: string; [key: string]: any; }
  type ActionDef = SchemaAction & { args: string[]; [key: string]: any };
  type QuestConfig = Omit<SchemaQuest, "stages" | "actionObjectives" | "customObjectives" | "killObjectives" | "gatherObjectives" | "blockBreakObjectives" | "blockPlaceObjectives" | "interactObjectives"> & {
    killObjectives?: Objective[];
    gatherObjectives?: Objective[];
    blockBreakObjectives?: Objective[];
    blockPlaceObjectives?: Objective[];
    interactObjectives?: Objective[];
    customObjectives?: CustomObjective[];
    actionObjectives?: ActionDef[];
    stages?: Stage[];
    [key: string]: any;
  };
  type Stage = Omit<SchemaStage, "actionObjectives" | "customObjectives" | "killObjectives" | "gatherObjectives" | "blockBreakObjectives" | "blockPlaceObjectives" | "interactObjectives" | "onStageCompleteActions"> & {
    stageTitleLangKey?: string;
    killObjectives?: Objective[];
    gatherObjectives?: Objective[];
    blockBreakObjectives?: Objective[];
    blockPlaceObjectives?: Objective[];
    interactObjectives?: Objective[];
    customObjectives?: CustomObjective[];
    actionObjectives?: ActionDef[];
    onStageCompleteActions?: ActionDef[];
    [key: string]: any;
  };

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
  let customDataError = $state("");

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

  // Field-level validation for the selected quest: unknown action/objective
  // ids (vs the generated framework catalog) and missing lang keys.
  let questIssues = $derived.by(() => {
    const issues: { severity: "error" | "warning"; text: string }[] = [];
    const q = currentQuest?.data;
    if (!q) return issues;

    const checkAction = (a: { id?: string }, where: string) => {
      if (a?.id && !QUEST_ACTION_CODES.includes(a.id))
        issues.push({ severity: "warning", text: `${where}: unknown action id "${a.id}"` });
    };
    const checkObjective = (o: { id?: string }, where: string) => {
      if (o?.id && !QUEST_OBJECTIVE_CODES.includes(o.id))
        issues.push({ severity: "warning", text: `${where}: unknown objective id "${o.id}"` });
    };
    const checkLangKey = (key: string | undefined, where: string) => {
      if (!key) return;
      const bare = key.includes(":") ? key : `${q.id.split(":")[0]}:${key}`;
      const found = Object.values(localizationData).some(l => l && (bare in l || key in l));
      if (!found) issues.push({ severity: "warning", text: `${where}: lang key "${key}" not found in any locale` });
    };

    // Own-domain reference checks against the pack index (itemCodes / entityCodes /
    // allQuestIds). Vanilla "game:" codes and wildcards are skipped.
    const packDomain = (q.id ?? "").split(":")[0] || "";
    const isCheckable = (code?: string) =>
      !!code && code.includes(":") && !code.startsWith("game:") && !code.includes("*");
    const checkItemRef = (code: string | undefined, where: string) => {
      if (!isCheckable(code)) return;
      // check the full pack asset index (itemtypes/action-items) — skips foreign domains
      if (code!.startsWith(packDomain + ":") && !entityCodes.includes(code!) && !itemCodes.includes(code!))
        issues.push({ severity: "warning", text: `${where}: itemCode "${code}" not found in pack` });
    };
    const checkEntityRef = (code: string | undefined, where: string) => {
      if (!isCheckable(code)) return;
      if (code!.startsWith(packDomain + ":") && !entityCodes.includes(code!) && !itemCodes.includes(code!))
        issues.push({ severity: "warning", text: `${where}: "${code}" not found in pack entities/items` });
    };
    const checkPredecessor = (id: string | undefined, where: string) => {
      if (id && !allQuestIds.includes(id))
        issues.push({ severity: "warning", text: `${where}: predecessor quest "${id}" not found` });
    };

    q.actionRewards?.forEach((a: SchemaAction) => checkAction(a, "actionRewards"));
    q.onAcceptedActions?.forEach((a: SchemaAction) => checkAction(a, "onAcceptedActions"));
    q.onFailedActions?.forEach((a: SchemaAction) => checkAction(a, "onFailedActions"));
    checkPredecessor(q.predecessor, "predecessor");
    (q.predecessors ?? []).forEach((p: string) => checkPredecessor(p, "predecessors"));
    (q.itemRewards ?? []).forEach((r: { itemCode?: string }) => checkItemRef(r.itemCode, "itemRewards"));
    (q.randomItemRewards?.items ?? []).forEach((r: { itemCode?: string }) => checkItemRef(r.itemCode, "randomItemRewards"));
    const stages: (Stage | QuestConfig)[] = q.stages?.length ? q.stages : [q];
    stages.forEach((s, i) => {
      const where = q.stages?.length ? `stage ${i + 1}` : "root";
      s.actionObjectives?.forEach(o => checkObjective(o, `${where}.actionObjectives`));
      s.customObjectives?.forEach((o: CustomObjective) => {
        if (o.type && !QUEST_TRACKER_TYPES.includes(o.type))
          issues.push({ severity: "warning", text: `${where}.customObjectives: unknown tracker type "${o.type}"` });
      });
      s.onStageCompleteActions?.forEach((a: ActionDef) => checkAction(a, `${where}.onStageCompleteActions`));
      // validCodes reference checks (entity-ish for kill/interact, item-ish otherwise)
      const codeLists: [Objective[] | undefined, string][] = [
        [s.killObjectives, "killObjectives"], [s.interactObjectives, "interactObjectives"],
        [s.gatherObjectives, "gatherObjectives"], [s.blockBreakObjectives, "blockBreakObjectives"],
        [s.blockPlaceObjectives, "blockPlaceObjectives"],
      ];
      for (const [list, name] of codeLists)
        list?.forEach(o => o.validCodes?.forEach(c => checkEntityRef(c, `${where}.${name}`)));
    });
    checkLangKey(q.descriptionLangKey, "descriptionLangKey");
    return issues;
  });

  let categories = $derived.by(() => { const cats = new Set<string>(); for (const q of quests) cats.add(q.category); return Array.from(cats).sort(); });
  let allQuestIds = $derived.by(() => quests.map(q => q.data.id));
  let filteredQuests = $derived.by(() => { if (!filter) return quests; const f = filter.toLowerCase(); return quests.filter(q => q.data.id.toLowerCase().includes(f) || q.category.toLowerCase().includes(f)); });
  let currentQuest = $derived.by(() => selectedQuest >= 0 && selectedQuest < quests.length ? quests[selectedQuest] : null);
  let hasStages = $derived.by(() => currentQuest?.data.stages && currentQuest.data.stages.length > 0);
  let currentStage = $derived.by(() => hasStages && currentQuest?.data.stages?.[selectedStage] ? currentQuest.data.stages[selectedStage] : null);

  function toggleSection(id: string) { if (expandedSections.has(id)) expandedSections.delete(id); else expandedSections.add(id); expandedSections = new Set(expandedSections); }
  function markChanged() {
    if (!currentQuest) return;
    unsavedChanges.add(currentQuest.path); unsavedChanges = new Set(unsavedChanges);
    recordChange(currentQuest.path, "quest", currentQuest.data.id, currentQuest.data);
    quests = [...quests];
  }

  async function loadQuests() {
    if (!modPath) { error = t("quests.selectFolder", lang); return; }
    loading = true; error = "";
    try {
      const [results, langResult, bosses, items, npcs, assetCodes] = await Promise.all([
        loadQuestConfigs(modPath),
        api.loadLocalization(modPath),
        api.loadBosses(modPath).catch(() => []),
        api.loadItems(modPath).catch(() => []),
        api.loadNpcs(modPath).catch(() => []),
        api.listAssetCodes(modPath).catch(() => [] as string[]),
      ]);
      // entity codes for validCodes checks: boss entityCode + npc code + all
      // entity asset codes (itemtypes/blocktypes/entities) from the pack index
      const packDomains = new Set(results.map(r => (r.data?.id ?? "").split(":")[0]).filter(Boolean));
      const rawNpc = npcs.map((n: any) => n.data?.code ?? n.code).filter((c: any): c is string => typeof c === "string" && c.length > 0);
      entityCodes = [...new Set([
        ...bosses.map((b: any) => b.data?.entityCode),
        ...rawNpc,
        ...rawNpc.filter(c => !c.includes(":")).flatMap(c => [...packDomains].map(d => `${d}:${c}`)),
        ...assetCodes,
      ].filter((c: any): c is string => typeof c === "string" && c.length > 0))].sort();
      itemCodes = [...new Set(items.map((i: any) => i.item?.itemCode).filter((c: any): c is string => typeof c === "string" && c.length > 0))].sort();
      quests = results.map(r => ({ path: r.path, data: r.data as QuestConfig, category: r.category }));
      for (const q of quests) seedSnapshot(q.path, q.data);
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
    else if (field === "notifyOnComplete") currentQuest.data.notifyOnComplete = value === "" ? undefined : value === "true";
    else if (field === "predecessor") currentQuest.data.predecessor = value || undefined;
    else if (field === "predecessors") currentQuest.data.predecessors = value.split(",").map(s => s.trim()).filter(Boolean);
    else if (field === "descriptionLangKey") currentQuest.data.descriptionLangKey = value || undefined;
    else if (field === "ambientActiveBoss") currentQuest.data.ambientActiveBoss = value || undefined;
    else if (field === "killObjectiveCompleteSound") currentQuest.data.killObjectiveCompleteSound = value || undefined;
    else if (field === "killObjectiveCompleteSoundPitch") { const n = parseFloat(value); currentQuest.data.killObjectiveCompleteSoundPitch = isNaN(n) ? undefined : n; }
    else if (field === "killObjectiveCompleteSoundVolume") { const n = parseFloat(value); currentQuest.data.killObjectiveCompleteSoundVolume = isNaN(n) ? undefined : n; }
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
  function addObjectiveList(field: "blockBreakObjectives" | "blockPlaceObjectives" | "interactObjectives" | "customObjectives", target?: Stage) {
    const scope: any = target ?? currentQuest!.data;
    const arr = (scope[field] ??= []);
    if (field === "customObjectives") arr.push({ type: QUEST_TRACKER_TYPES[0] ?? "escort", validCodes: [], demand: 1 });
    else arr.push({ validCodes: ["game:block-code"], demand: 1 });
    markChanged();
  }
  function addReputationRequirement() {
    if (!currentQuest) return;
    (currentQuest.data.reputationRequirements ??= []).push({ scope: "", id: "", minValue: 0, rankLangKey: "" });
    markChanged();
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
    currentQuest.data.randomItemRewards.items?.push({ itemCode: "game:item", minAmount: 1, maxAmount: 3 }); markChanged();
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
  const OBJECTIVE_LIST_FIELDS = ["killObjectives", "gatherObjectives", "blockBreakObjectives", "blockPlaceObjectives", "interactObjectives", "customObjectives", "actionObjectives"] as const;

  function convertToStaged() {
    if (!currentQuest || hasStages) return;
    const stage: Stage = { stageTitleLangKey: `${currentQuest.data.id}-stage1-title` };
    for (const f of OBJECTIVE_LIST_FIELDS) {
      const v = currentQuest.data[f];
      if (v?.length) (stage as any)[f] = v;
    }
    currentQuest.data.stages = [stage];
    for (const f of OBJECTIVE_LIST_FIELDS) delete (currentQuest.data as any)[f];
    selectedStage = 0; markChanged();
  }

  // Duplicate quest — new id AND new file path so saving never clobbers the source.
  function duplicateQuest() {
    if (!currentQuest) return;
    const newData = JSON.parse(JSON.stringify(currentQuest.data));
    newData.id = newData.id + "-copy";
    const dir = currentQuest.path.replace(/[\\/][^\\/]+$/, "");
    const newPath = `${dir}/${newData.id.split(":").pop()}.json`;
    quests = [...quests, { path: newPath, data: newData, category: currentQuest.category }];
    seedSnapshot(newPath, newData);
    unsavedChanges.add(newPath); unsavedChanges = new Set(unsavedChanges);
    selectedQuest = quests.length - 1;
  }

  async function saveCurrentQuest() {
    if (!currentQuest) return; saveStatus = t("quests.saving", lang);
    try { await saveJsonFile(currentQuest.path, currentQuest.data); markSaved(currentQuest.path, currentQuest.data); unsavedChanges.delete(currentQuest.path); unsavedChanges = new Set(unsavedChanges); saveStatus = t("quests.saved", lang); setTimeout(() => saveStatus = "", 3000); }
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
      const data = createQuestTemplate(id, newQuestTemplate);
      await api.createQuestFile(modPath, category, id, data);

      // Lang stubs: <questId>-title / -desc auto-looked-up by the engine
      const locStub = (k: string, v: string) =>
        api.addLocalizationKey(modPath, k, v).catch(() => {});
      const domain = id.includes(":") ? id.split(":")[0] : "";
      const titleKey = `${id}-title`, descKey = `${id}-desc`;
      await locStub(titleKey, "TODO: quest title");
      await locStub(descKey, "TODO: quest description");
      if (Array.isArray(data.stages))
        for (const s of data.stages)
          if (s.stageTitleLangKey) await locStub(s.stageTitleLangKey, "TODO: stage title");

      // Encounter-linked template also creates the encounter stub + its name key
      if (newQuestTemplate === "encounter") {
        const encId = domain ? `${domain}:encounter:${id.split(":").pop()}` : id;
        const encFile = `${modPath}/assets/${domain || modPath.split("/").pop()}/config/encounters/${id.split(":").pop()}.json`;
        await api.createJsonFile(encFile, {
          encounterId: encId,
          nameKey: `${encId}-name`,
          activationBlock: "",
          ambient: { rotationDays: 7, activationRange: 160, respawnInGameHours: 24, bosses: [], spawnMode: "proximity" },
        }).catch(() => {});
        await locStub(`${encId}-name`, "TODO: encounter name");
      }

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
  // Undo/redo: apply the stored snapshot back into the matching loaded quest.
  $effect(() => onEditorHistory((entry, dir) => {
    const idx = quests.findIndex(q => q.path === entry.filePath);
    if (idx < 0) return;
    const data = snapshotFor(entry, dir, quests[idx].path);
    if (data == null) return;
    quests[idx] = { ...quests[idx], data: data as QuestConfig };
    unsavedChanges.add(entry.filePath); unsavedChanges = new Set(unsavedChanges);
    quests = [...quests];
  }));
</script>

{#snippet actionNode(action: {id: string; args?: string[]}, onRemove: () => void, color: string)}
  <div class="bg-zinc-950 border border-zinc-800 rounded-md p-2.5">
    <div class="flex items-center gap-2 mb-1.5">
      <span class="font-mono text-xs font-semibold" style="color: {color}">{action.id}</span>
      <span class="text-[10px] text-zinc-500 truncate flex-1">{QUEST_ACTIONS[action.id]?.[lang] || QUEST_ACTIONS[action.id]?.["en"] || ""}</span>
      <button onclick={onRemove} class="p-0.5 text-zinc-600 hover:text-red-400 rounded"><X size={11} /></button>
    </div>
    <div class="flex flex-wrap gap-1 items-center">
      {#each (action.args ?? []) as arg, argIdx}
        <input type="text" value={arg} onchange={(e) => { if (!action.args) action.args = []; action.args[argIdx] = (e.target as HTMLInputElement).value; markChanged(); }} class="text-[11px] font-mono w-28 px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded" />
      {/each}
      <button onclick={() => { if (!action.args) action.args = []; action.args.push(""); markChanged(); }} class="text-[10px] text-zinc-600 hover:text-zinc-300 border border-dashed border-zinc-700 rounded px-1.5 py-0.5">+</button>
    </div>
  </div>
{/snippet}

{#snippet objectiveNode(obj: {id: string; objectiveId?: string; args: string[]; onCompleteActions?: string}, onRemove: () => void)}
  <div class="bg-zinc-950 border border-zinc-800 rounded-md p-2.5">
    <div class="flex items-center gap-2 mb-1.5">
      <span class="text-sm">{getObjIcon(obj.id)}</span>
      <span class="font-mono text-xs text-amber-400 font-semibold">{obj.id}</span>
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

{#snippet killGatherNode(obj: Objective, type: string, onRemove: () => void)}
  <div class="bg-zinc-950 border border-zinc-800 rounded-md p-2 space-y-1">
    <div class="flex items-center gap-2">
      <span class="text-sm">{type === "kill" ? "⚔️" : type === "gather" ? "📦" : type === "break" ? "⛏️" : type === "place" ? "🧱" : type === "interact" ? "👆" : "📌"}</span>
      {#if type === "kill" || type === "interact"}
        <AutocompleteInput value={(obj.validCodes ?? []).join(", ")} suggestions={entityCodes} placeholder="entity-code" className="flex-1 text-xs font-mono" onchange={(v) => { obj.validCodes = v.split(",").map(s => s.trim()).filter(s => s); markChanged(); }} />
      {:else}
        <ItemPicker value={(obj.validCodes ?? []).join(", ")} {modPath} {lang} placeholder="item/block-code" className="flex-1 text-xs font-mono" onchange={(v) => { obj.validCodes = v.split(",").map(s => s.trim()).filter(s => s); markChanged(); }} />
      {/if}
      <span class="text-[10px] text-zinc-500">×</span>
      <input type="number" value={obj.demand} onchange={(e) => { const n = parseInt((e.target as HTMLInputElement).value); if (!isNaN(n)) obj.demand = n; markChanged(); }} class="w-12 text-xs text-center" />
      <button onclick={onRemove} class="p-1 text-zinc-500 hover:text-red-400 rounded"><X size={11} /></button>
    </div>
    <div class="flex items-center gap-2">
      <input type="text" value={(obj.validTags ?? []).join(", ")} placeholder="validTags (optional)" onchange={(e) => { const v = (e.target as HTMLInputElement).value; obj.validTags = v ? v.split(",").map(s => s.trim()).filter(s => s) : undefined; markChanged(); }} class="flex-1 text-[10px] font-mono px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded text-zinc-400" />
      <input type="text" value={obj.nameKey ?? ""} placeholder="nameKey (display override)" onchange={(e) => { obj.nameKey = (e.target as HTMLInputElement).value || undefined; markChanged(); }} class="flex-1 text-[10px] font-mono px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded text-zinc-400" />
    </div>
    <details class="group">
      <summary class="text-[9px] text-zinc-600 cursor-pointer hover:text-zinc-400 select-none">{t("objective.advanced", lang)}</summary>
      <div class="mt-1 space-y-1.5 border-l border-zinc-800 pl-2">
        <input type="text" value={(obj.positions ?? []).join(", ")} placeholder={t("objective.positionsHint", lang)} onchange={(e) => { const v = (e.target as HTMLInputElement).value; obj.positions = v ? v.split(",").map(s => s.trim()).filter(s => s) : undefined; markChanged(); }} class="w-full text-[10px] font-mono px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded text-zinc-400" />
        <div class="flex items-center gap-2">
          <input type="text" value={obj.completeSound ?? ""} placeholder={t("objective.completeSoundHint", lang)} onchange={(e) => { obj.completeSound = (e.target as HTMLInputElement).value || undefined; markChanged(); }} class="flex-1 text-[10px] font-mono px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded text-zinc-400" />
          <input type="number" step="0.1" value={obj.completePitch ?? ""} placeholder="pitch" onchange={(e) => { const v = (e.target as HTMLInputElement).value; obj.completePitch = v === "" ? undefined : parseFloat(v); markChanged(); }} class="w-14 text-[10px] px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded text-zinc-400" />
          <input type="number" step="0.1" value={obj.completeVolume ?? ""} placeholder="vol" onchange={(e) => { const v = (e.target as HTMLInputElement).value; obj.completeVolume = v === "" ? undefined : parseFloat(v); markChanged(); }} class="w-14 text-[10px] px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded text-zinc-400" />
          <label class="flex items-center gap-1 text-[9px] text-zinc-500 cursor-pointer whitespace-nowrap">
            <input type="checkbox" checked={obj.removeAfterFinished ?? false} onchange={(e) => { obj.removeAfterFinished = (e.target as HTMLInputElement).checked || undefined; markChanged(); }} />
            {t("objective.removeAfter", lang)}
          </label>
        </div>
        <!-- per-objective action rewards -->
        <div class="space-y-1">
          <div class="flex items-center gap-1">
            <span class="text-[9px] text-zinc-600 uppercase">{t("objective.actionRewards", lang)}</span>
            <button onclick={() => { (obj.actionRewards ??= []).push({ id: "playsound", args: [] }); markChanged(); }} class="text-[9px] text-emerald-500 hover:text-emerald-400">+</button>
          </div>
          {#each (obj.actionRewards ?? []) as ar, arIdx}
            <div class="flex items-center gap-1">
              <AutocompleteInput value={ar.id} suggestions={QUEST_ACTION_CODES} placeholder="action-id" className="w-40 text-[10px] font-mono" onchange={(v) => { ar.id = v; markChanged(); }} />
              <input type="text" value={(ar.args ?? []).join(" ")} placeholder="args" onchange={(e) => { ar.args = (e.target as HTMLInputElement).value ? (e.target as HTMLInputElement).value.split(" ").filter(s => s) : []; markChanged(); }} class="flex-1 text-[10px] font-mono px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded text-zinc-400" />
              <button onclick={() => { obj.actionRewards?.splice(arIdx, 1); markChanged(); }} class="p-0.5 text-zinc-600 hover:text-red-400"><X size={9} /></button>
            </div>
          {/each}
        </div>
      </div>
    </details>
  </div>
{/snippet}

{#snippet customObjNode(obj: CustomObjective, onRemove: () => void)}
  <div class="bg-zinc-950 border border-zinc-800 rounded-md p-2 space-y-1">
    <div class="flex items-center gap-2">
      <span class="text-sm">🧩</span>
      <select value={obj.type} onchange={(e) => { obj.type = (e.target as HTMLSelectElement).value; markChanged(); }} class="text-xs font-mono bg-zinc-900 border border-zinc-800 rounded px-1.5 py-0.5 text-emerald-400">
        {#each QUEST_TRACKER_TYPES as tt}<option value={tt}>{tt}</option>{/each}
        {#if obj.type && !QUEST_TRACKER_TYPES.includes(obj.type)}<option value={obj.type}>{obj.type} (custom)</option>{/if}
      </select>
      <span class="text-[10px] text-zinc-500">×</span>
      <input type="number" value={obj.demand} onchange={(e) => { const n = parseInt((e.target as HTMLInputElement).value); if (!isNaN(n)) obj.demand = n; markChanged(); }} class="w-12 text-xs text-center" />
      <button onclick={onRemove} class="p-1 text-zinc-500 hover:text-red-400 rounded"><X size={11} /></button>
    </div>
    <input type="text" value={(obj.validCodes ?? []).join(", ")} placeholder="validCodes / args (tracker-specific)" onchange={(e) => { const v = (e.target as HTMLInputElement).value; obj.validCodes = v ? v.split(",").map(s => s.trim()).filter(s => s) : undefined; markChanged(); }} class="w-full text-[10px] font-mono px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded text-zinc-400" />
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
      <button onclick={() => setViewMode("list")} class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors {viewMode === 'list' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><LayoutList size={12} />{t("quest.list", lang)}</button>
      <button onclick={() => setViewMode("graph")} class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors {viewMode === 'graph' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><GitBranch size={12} />{t("quest.graph", lang)}</button>
    </div>

    <div class="ml-auto flex items-center gap-2">
      <button data-tour="quest-create" onclick={() => showCreateForm = !showCreateForm} class="flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Plus size={13} />{t("create.quest", lang)}</button>
      <button onclick={loadQuests} disabled={loading} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if currentQuest}<button onclick={duplicateQuest} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Copy size={13} /></button><button onclick={() => showDeleteDialog = true} class="flex items-center gap-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Trash2 size={13} /></button>{/if}
      {#if unsavedChanges.size > 0}<button data-tour="quest-save" onclick={saveCurrentQuest} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{t("quests.save", lang)}</button>{/if}
    </div>
  </div>
  {#if showCreateForm}
  <div class="px-6 py-3 border-b border-zinc-800 bg-zinc-900/50">
    <div class="flex items-end gap-3">
      <div class="flex flex-col gap-1">
        <span class="text-xs text-zinc-400">{t("form.questId", lang)}</span>
        <input data-tour="quest-id-input" type="text" bind:value={newQuestId} placeholder="my-quest-id" class="bg-zinc-950 border border-zinc-700 rounded px-2 py-1 text-xs text-zinc-200 w-48 focus:border-emerald-500/50 focus:outline-none" />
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
      <button data-tour="quest-create-confirm" onclick={createQuest} class="flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Plus size={13} />{t("common.create", lang)}</button>
      <button onclick={() => { showCreateForm = false; createError = ""; }} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><X size={13} /></button>
    </div>
    <!-- Template gallery -->
    <div class="mt-3">
      <div class="text-[10px] text-zinc-500 uppercase tracking-wider mb-1.5">{t("form.template", lang)}</div>
      <div data-tour="quest-templates" class="grid grid-cols-5 gap-1.5">
        {#each (Object.keys(QUEST_TEMPLATES) as QuestTemplateType[]) as tpl}
          {@const meta = QUEST_TEMPLATES[tpl]}
          <button
            onclick={() => newQuestTemplate = tpl}
            class="flex flex-col items-start gap-0.5 rounded-md border px-2.5 py-2 text-left transition-colors {newQuestTemplate === tpl ? 'bg-emerald-500/10 border-emerald-500/40' : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'}"
          >
            <span class="text-sm leading-none">{meta.icon}</span>
            <span class="text-[11px] font-medium {newQuestTemplate === tpl ? 'text-emerald-300' : 'text-zinc-300'}">{t(meta.nameKey, lang)}</span>
            <span class="text-[9px] text-zinc-600 leading-tight line-clamp-2">{t(meta.descKey, lang)}</span>
          </button>
        {/each}
      </div>
      <!-- generated preview -->
      <details class="mt-2">
        <summary class="text-[10px] text-zinc-600 cursor-pointer hover:text-zinc-400">{t("tpl.preview", lang)}</summary>
        <pre class="mt-1 text-[9px] font-mono text-zinc-500 bg-zinc-950 border border-zinc-800 rounded p-2 max-h-32 overflow-auto">{JSON.stringify(createQuestTemplate(newQuestId || "my-quest-id", newQuestTemplate), null, 1)}</pre>
      </details>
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
                <button onclick={() => { selectedQuest = idx; selectedStage = 0; }} class="w-full text-left px-3 py-1.5 rounded text-[11px] transition-colors {selectedQuest === idx ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'} {unsavedChanges.has(quest.path) ? '!border-emerald-500/40' : ''}">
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
              <input type="text" value={currentQuest.data.id} onchange={(e) => updateMeta("id", (e.target as HTMLInputElement).value)} class="text-lg font-semibold text-zinc-100 font-mono bg-transparent border-b border-transparent hover:border-zinc-700 focus:border-amber-500 outline-none flex-1" />
              {#if hasStages}<span class="text-[10px] bg-purple-500/10 text-purple-400 px-2 py-0.5 rounded border border-purple-500/20">{currentQuest.data.stages?.length} stages</span>{/if}
              {#if currentQuest.data.perPlayer}<span class="text-[10px] bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded border border-amber-500/20">per-player</span>{/if}
              {#if (currentQuest.data.maxCharges ?? 1) > 1}<span class="text-[10px] bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded border border-amber-500/20">{currentQuest.data.maxCharges} charges</span>{/if}
              {#if questIssues.length}<span class="text-[10px] bg-yellow-500/10 text-yellow-400 px-2 py-0.5 rounded border border-yellow-500/30">⚠ {questIssues.length} issue{questIssues.length > 1 ? "s" : ""}</span>{/if}
            </div>

            {#if questIssues.length}
              <div class="bg-yellow-500/5 border border-yellow-500/20 rounded-md p-2.5 space-y-0.5">
                {#each questIssues as issue}
                  <div class="text-[11px] text-yellow-300/80 flex items-start gap-1.5"><span class="shrink-0">{issue.severity === "error" ? "🔴" : "🟡"}</span><span class="font-mono">{issue.text}</span></div>
                {/each}
              </div>
            {/if}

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
              <div><span class="text-[10px] text-zinc-500 uppercase">Predecessors</span>
                <AutocompleteInput
                  value={(currentQuest.data.predecessors ?? []).join(", ")}
                  suggestions={allQuestIds}
                  placeholder="quest-a, quest-b"
                  className="w-full text-xs mt-0.5 font-mono"
                  onchange={(v) => updateMeta("predecessors", v)}
                />
              </div>
              <div><span class="text-[10px] text-zinc-500 uppercase">Notify On Complete</span>
                <select value={currentQuest.data.notifyOnComplete === undefined ? "" : String(currentQuest.data.notifyOnComplete)} onchange={(e) => updateMeta("notifyOnComplete", (e.target as HTMLSelectElement).value)} class="w-full text-xs mt-0.5 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300">
                  <option value="">default</option><option value="true">true</option><option value="false">false</option>
                </select>
              </div>
              <div><span class="text-[10px] text-zinc-500 uppercase">Ambient Active Boss</span>
                <AutocompleteInput value={currentQuest.data.ambientActiveBoss ?? ""} suggestions={entityCodes} placeholder="bossKey (gate by rotation)" className="w-full text-xs mt-0.5 font-mono" onchange={(v) => updateMeta("ambientActiveBoss", v)} />
              </div>
              <div class="flex items-end">
                {#if !hasStages}<button onclick={convertToStaged} class="w-full flex items-center justify-center gap-1.5 bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 text-purple-400 px-2 py-1.5 rounded text-xs transition-colors"><Layers size={12} />{t("quest.stages", lang)}</button>{/if}
              </div>
            </div>

            <!-- Localization & sounds -->
            <div class="grid grid-cols-4 gap-3">
              <div><span class="text-[10px] text-zinc-500 uppercase">Description Lang Key</span>
                <LangKeyInput
                  value={currentQuest.data.descriptionLangKey ?? ""}
                  {lang}
                  {localizationData}
                  placeholder="questId-desc (default)"
                  onchange={(v) => updateMeta("descriptionLangKey", v)}
                  oncreatekey={handleCreateLangKey}
                />
              </div>
              <div><span class="text-[10px] text-zinc-500 uppercase">Kill Obj. Complete Sound</span>
                <input type="text" value={currentQuest.data.killObjectiveCompleteSound ?? ""} placeholder="sounds/..." onchange={(e) => updateMeta("killObjectiveCompleteSound", (e.target as HTMLInputElement).value)} class="w-full text-xs mt-0.5 font-mono" />
              </div>
              <div><span class="text-[10px] text-zinc-500 uppercase">Sound Pitch</span>
                <input type="number" step="0.05" value={currentQuest.data.killObjectiveCompleteSoundPitch ?? ""} placeholder="1.0" onchange={(e) => updateMeta("killObjectiveCompleteSoundPitch", (e.target as HTMLInputElement).value)} class="w-full text-xs mt-0.5" />
              </div>
              <div><span class="text-[10px] text-zinc-500 uppercase">Sound Volume</span>
                <input type="number" step="0.05" value={currentQuest.data.killObjectiveCompleteSoundVolume ?? ""} placeholder="1.0" onchange={(e) => updateMeta("killObjectiveCompleteSoundVolume", (e.target as HTMLInputElement).value)} class="w-full text-xs mt-0.5" />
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
                    <div class="grid grid-cols-3 gap-3">
                      <div><span class="text-[10px] text-zinc-500 uppercase">Stage Title Lang Key</span>
                        <LangKeyInput
                          value={currentStage.stageTitleLangKey || ""}
                          {lang}
                          {localizationData}
                          placeholder="quest-stage-title-key"
                          onchange={(v) => { currentStage.stageTitleLangKey = v; markChanged(); }}
                          oncreatekey={handleCreateLangKey}
                        />
                      </div>
                      <div><span class="text-[10px] text-zinc-500 uppercase">Description Lang Key</span>
                        <LangKeyInput
                          value={currentStage.descriptionLangKey ?? ""}
                          {lang}
                          {localizationData}
                          placeholder="questId-desc (fallback)"
                          onchange={(v) => { currentStage.descriptionLangKey = v || undefined; markChanged(); }}
                          oncreatekey={handleCreateLangKey}
                        />
                      </div>
                      <div><span class="text-[10px] text-zinc-500 uppercase">Stage Complete Sound</span>
                        <input type="text" value={currentStage.stageCompleteSound ?? ""} placeholder="sounds/..." onchange={(e) => { currentStage.stageCompleteSound = (e.target as HTMLInputElement).value || undefined; markChanged(); }} class="w-full text-xs mt-0.5 font-mono" />
                      </div>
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

                    <!-- Stage blockBreak / blockPlace / interact / custom -->
                    {#each (["blockBreakObjectives", "blockPlaceObjectives", "interactObjectives"] as const) as field}
                      <div class="space-y-1.5">
                        <div class="flex items-center gap-2">
                          <span class="text-[10px] text-zinc-500 uppercase font-semibold">{field === "blockBreakObjectives" ? (t("quest.breakBlocks", lang)) : field === "blockPlaceObjectives" ? (t("quest.placeBlocks", lang)) : (t("quest.interactObjectives", lang))}</span>
                          <button onclick={() => addObjectiveList(field, currentStage!)} class="text-[10px] text-zinc-600 hover:text-emerald-400">+add</button>
                        </div>
                        {#each (currentStage[field] ?? []) as obj, idx}
                          {@render killGatherNode(obj, field === "blockBreakObjectives" ? "break" : field === "blockPlaceObjectives" ? "place" : "interact", () => { currentStage![field]?.splice(idx, 1); markChanged(); })}
                        {/each}
                      </div>
                    {/each}

                    <div class="space-y-1.5">
                      <div class="flex items-center gap-2">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("quest.customObjectives", lang)}</span>
                        <button onclick={() => addObjectiveList("customObjectives", currentStage!)} class="text-[10px] text-zinc-600 hover:text-emerald-400">+add</button>
                      </div>
                      {#each (currentStage.customObjectives ?? []) as obj, idx}
                        {@render customObjNode(obj, () => { currentStage!.customObjectives?.splice(idx, 1); markChanged(); })}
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

              <div class="rounded-lg overflow-hidden border border-zinc-800">
                {@render sectionHeader("blockBreak", Zap, t("quest.breakBlocks", lang), currentQuest.data.blockBreakObjectives?.length ?? 0, () => addObjectiveList("blockBreakObjectives"))}
                {#if expandedSections.has("blockBreak") && currentQuest.data.blockBreakObjectives?.length}
                  <div class="p-3 space-y-1.5 border-x border-b border-zinc-800 rounded-b-lg">{#each currentQuest.data.blockBreakObjectives as obj, idx}{@render killGatherNode(obj, "break", () => { currentQuest.data.blockBreakObjectives?.splice(idx, 1); markChanged(); })}{/each}</div>
                {/if}
              </div>

              <div class="rounded-lg overflow-hidden border border-zinc-800">
                {@render sectionHeader("blockPlace", Zap, t("quest.placeBlocks", lang), currentQuest.data.blockPlaceObjectives?.length ?? 0, () => addObjectiveList("blockPlaceObjectives"))}
                {#if expandedSections.has("blockPlace") && currentQuest.data.blockPlaceObjectives?.length}
                  <div class="p-3 space-y-1.5 border-x border-b border-zinc-800 rounded-b-lg">{#each currentQuest.data.blockPlaceObjectives as obj, idx}{@render killGatherNode(obj, "place", () => { currentQuest.data.blockPlaceObjectives?.splice(idx, 1); markChanged(); })}{/each}</div>
                {/if}
              </div>

              <div class="rounded-lg overflow-hidden border border-zinc-800">
                {@render sectionHeader("interact", Zap, t("quest.interactObjectives", lang), currentQuest.data.interactObjectives?.length ?? 0, () => addObjectiveList("interactObjectives"))}
                {#if expandedSections.has("interact") && currentQuest.data.interactObjectives?.length}
                  <div class="p-3 space-y-1.5 border-x border-b border-zinc-800 rounded-b-lg">{#each currentQuest.data.interactObjectives as obj, idx}{@render killGatherNode(obj, "interact", () => { currentQuest.data.interactObjectives?.splice(idx, 1); markChanged(); })}{/each}</div>
                {/if}
              </div>

              <div class="rounded-lg overflow-hidden border border-zinc-800">
                {@render sectionHeader("customObj", Zap, t("quest.customObjectives", lang), currentQuest.data.customObjectives?.length ?? 0, () => addObjectiveList("customObjectives"))}
                {#if expandedSections.has("customObj") && currentQuest.data.customObjectives?.length}
                  <div class="p-3 space-y-1.5 border-x border-b border-zinc-800 rounded-b-lg">{#each currentQuest.data.customObjectives as obj, idx}{@render customObjNode(obj, () => { currentQuest.data.customObjectives?.splice(idx, 1); markChanged(); })}{/each}</div>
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
                      <button onclick={() => { currentQuest.data.randomItemRewards?.items?.splice(idx, 1); markChanged(); }} class="p-1 text-zinc-500 hover:text-red-400 rounded"><X size={11} /></button>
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

            <!-- Reputation Requirements -->
            <div class="rounded-lg overflow-hidden border border-zinc-800">
              {@render sectionHeader("repReq", Shield, t("quest.reputationRequirements", lang), currentQuest.data.reputationRequirements?.length ?? 0, addReputationRequirement)}
              {#if expandedSections.has("repReq") && currentQuest.data.reputationRequirements?.length}
                <div class="p-3 space-y-1.5 border-x border-b border-zinc-800 rounded-b-lg">
                  {#each currentQuest.data.reputationRequirements as req, idx}
                    <div class="flex items-center gap-2 bg-zinc-950 border border-zinc-800 rounded-md p-2">
                      <input type="text" value={req.scope ?? ""} placeholder="scope (npc/faction)" onchange={(e) => { req.scope = (e.target as HTMLInputElement).value; markChanged(); }} class="w-36 text-xs font-mono px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded" />
                      <input type="text" value={req.id ?? ""} placeholder="id" onchange={(e) => { req.id = (e.target as HTMLInputElement).value; markChanged(); }} class="flex-1 text-xs font-mono px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded" />
                      <input type="number" value={req.minValue} onchange={(e) => { const n = parseInt((e.target as HTMLInputElement).value); if (!isNaN(n)) req.minValue = n; markChanged(); }} class="w-16 text-xs text-center" title="minValue" />
                      <input type="text" value={req.rankLangKey ?? ""} placeholder="rankLangKey" onchange={(e) => { req.rankLangKey = (e.target as HTMLInputElement).value; markChanged(); }} class="w-40 text-xs font-mono px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded" />
                      <button onclick={() => { currentQuest.data.reputationRequirements?.splice(idx, 1); markChanged(); }} class="p-1 text-zinc-500 hover:text-red-400 rounded"><X size={11} /></button>
                    </div>
                  {/each}
                </div>
              {/if}
            </div>

            <!-- Custom Data (encounter challenges, module extensions) -->
            <div class="rounded-lg overflow-hidden border border-zinc-800">
              <details class="group">
                <summary class="flex items-center gap-2 px-4 py-2.5 bg-zinc-900/50 hover:bg-zinc-900 cursor-pointer border border-zinc-800 rounded-lg select-none">
                  <Zap size={14} class="text-zinc-400" />
                  <span class="text-sm font-semibold text-zinc-100">customData</span>
                  <span class="text-zinc-500 text-xs">({Object.keys(currentQuest.data.customData ?? {}).length} keys)</span>
                </summary>
                <div class="p-3 border-x border-b border-zinc-800 rounded-b-lg">
                  <p class="text-[10px] text-zinc-500 mb-2">{t("quest.arbitraryJsonForModuleExtensions", lang)}</p>
                  <textarea
                    class="w-full h-32 text-[11px] font-mono bg-zinc-950 border border-zinc-800 rounded p-2 text-zinc-300"
                    value={JSON.stringify(currentQuest.data.customData ?? {}, null, 2)}
                    onchange={(e) => {
                      try { currentQuest.data.customData = JSON.parse((e.target as HTMLTextAreaElement).value || "{}"); customDataError = ""; markChanged(); }
                      catch { customDataError = t("quest.invalidJson", lang); }
                    }}
                  ></textarea>
                  {#if customDataError}<p class="text-[10px] text-red-400 mt-1">{customDataError}</p>{/if}
                </div>
              </details>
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
  title={t("quest.deleteQuest", lang)}
  message={t("quest.deleteQuest0", lang, [currentQuest?.data.id])}
  {lang}
  onconfirm={deleteQuest}
  oncancel={() => showDeleteDialog = false}
/>
</div>
