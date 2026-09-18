<script lang="ts">
  import { RefreshCw, Save, Plus, X, AlertCircle, Users, ScrollText, MessageSquare, Bot, User, ArrowRight, Star, TrendingUp } from "@lucide/svelte";
  import { saveJsonFile, api } from "../lib/fileService";
  import { createNpcTemplate, createDialogueTemplate, type NpcTemplateType } from "../lib/templates";
  import { t, type Lang } from "../lib/i18n";
  import { resolveDisplayName } from "../lib/displayNames";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import { recordChange, seedSnapshot, markSaved, snapshotFor, onEditorHistory } from "../lib/dirtyStore";
  import { ENTITY_CLASSES, ENTITY_CLASS_CODES, ENTITY_SHAPES, ENTITY_SHAPE_CODES, ENTITY_TEXTURES, ENTITY_TEXTURE_CODES } from "../lib/types";
  import LangKeyInput from "./LangKeyInput.svelte";
  import ConfirmDialog from "./ConfirmDialog.svelte";
  import DialogueFlowchart from "./DialogueFlowchart.svelte";
  import BoolToggle from "./BoolToggle.svelte";
  import AutocompleteInput from "./AutocompleteInput.svelte";
  import { loadShapes, groupShapesByCategory, type ShapeEntry, type ShapeGroup } from "../lib/shapeStore";

  interface Props { modPath: string; lang: Lang; initialFilter?: string; }
  let { modPath, lang, initialFilter = "" }: Props = $props();

  interface QuestGiverBehavior { code: string; quests?: string[]; alwaysquests?: string[]; priorityquests?: string[]; rotationpool?: string[]; reputationnpc?: string; singlequestatatime?: boolean; chaincooldowndays?: number; maxavailablequests?: number; bosshuntactiveonly?: boolean; trialactiveonly?: boolean; [key: string]: any; }
  interface NpcEntity { code: string; class?: string; server?: { behaviors?: any[]; [key: string]: any }; client?: { behaviors?: any[]; [key: string]: any }; [key: string]: any; }
  interface TextEntry { value: string; jumpTo?: string; trigger?: string; }
  interface DialogueComponent { code: string; owner: string; type: string; text: TextEntry[]; jumpTo?: string; trigger?: string; }
  interface DialogueFile { components: DialogueComponent[]; }

  let npcs = $state<{ path: string; data: NpcEntity; questGiver: QuestGiverBehavior | null }[]>([]);
  let dialogues = $state<{ path: string; name: string; data: DialogueFile }[]>([]);
  let loading = $state(false);
  let error = $state("");
  let selected = $state<number>(-1);
  let tab = $state<"config" | "appearance" | "dialogue" | "preview" | "reputation">("config");
  let selectedComp = $state<number>(0);
  let unsavedChanges = $state<Set<string>>(new Set());
  let saveStatus = $state("");
  let showCreateNpc = $state(false);
  let newNpcCode = $state("");
  let newNpcIsQuestGiver = $state(true);
  let newNpcTemplate = $state<NpcTemplateType>("questgiver");
  let dynamicShapes = $state<ShapeEntry[]>([]);
  let shapeGroups = $state<ShapeGroup[]>([]);
  let shapeFilter = $state("");

  // Dialogue preview: build a tree view
  function getTranslatedText(value: string): string {
    const bareKey = value.includes(":") ? value.split(":").slice(1).join(":") : value;
    return localizationData[lang]?.[value] || localizationData[lang]?.[bareKey]
      || localizationData["ru"]?.[value] || localizationData["ru"]?.[bareKey]
      || localizationData["en"]?.[value] || localizationData["en"]?.[bareKey]
      || "";
  }

  function findCompByCode(code: string): DialogueComponent | null {
    if (!currentDialogue) return null;
    return currentDialogue.data.components.find((c) => c.code === code) || null;
  }

  interface PreviewNode {
    comp: DialogueComponent;
    children: PreviewNode[];
    depth: number;
    isChoice: boolean;
  }

  let previewTree = $state<PreviewNode[]>([]);
  let previewVisited = new Set<string>();

  function buildPreviewTree() {
    if (!currentDialogue || currentDialogue.data.components.length === 0) {
      previewTree = [];
      return;
    }
    previewVisited = new Set();
    // Find first NPC component
    const firstNpc = currentDialogue.data.components.find((c) => c.owner === "npc");
    const first = firstNpc || currentDialogue.data.components[0];
    previewTree = [buildNode(first, 0, false)];
  }

  function buildNode(comp: DialogueComponent, depth: number, isChoice: boolean): PreviewNode {
    const node: PreviewNode = { comp, children: [], depth, isChoice };
    
    // Prevent infinite loops — track visited by code+depth
    const visitKey = `${comp.code}:${depth}`;
    if (previewVisited.has(visitKey)) return node;
    previewVisited.add(visitKey);

    if (comp.owner === "npc") {
      // NPC component: follow jumpTo or component jumpTo
      let nextCode = comp.jumpTo;
      // Also check if last text entry has jumpTo
      if (!nextCode && comp.text.length > 0 && comp.text[comp.text.length - 1].jumpTo) {
        nextCode = comp.text[comp.text.length - 1].jumpTo;
      }
      if (nextCode) {
        const target = findCompByCode(nextCode);
        if (target) {
          node.children.push(buildNode(target, depth + 1, target.owner === "player"));
        }
      } else {
        // No jumpTo — find next component in order
        const idx = currentDialogue!.data.components.indexOf(comp);
        if (idx >= 0 && idx + 1 < currentDialogue!.data.components.length) {
          const next = currentDialogue!.data.components[idx + 1];
          node.children.push(buildNode(next, depth + 1, next.owner === "player"));
        }
      }
    } else {
      // Player component: each text entry with a jumpTo is a separate choice
      const addedCodes = new Set<string>();
      for (const entry of comp.text) {
        if (entry.jumpTo) {
          if (addedCodes.has(entry.jumpTo)) continue;
          addedCodes.add(entry.jumpTo);
          const target = findCompByCode(entry.jumpTo);
          if (target) {
            node.children.push(buildNode(target, depth + 1, false));
          }
        }
      }
      // If component has a jumpTo (component-level), follow it
      if (comp.jumpTo && !addedCodes.has(comp.jumpTo)) {
        const target = findCompByCode(comp.jumpTo);
        if (target) {
          node.children.push(buildNode(target, depth + 1, false));
        }
      }
      // If no jumpTo at all, find next component in order
      if (node.children.length === 0) {
        const idx = currentDialogue!.data.components.indexOf(comp);
        if (idx >= 0 && idx + 1 < currentDialogue!.data.components.length) {
          const next = currentDialogue!.data.components[idx + 1];
          node.children.push(buildNode(next, depth + 1, next.owner === "player"));
        }
      }
    }
    return node;
  }

  let filteredShapeGroups = $derived.by(() => {
    if (!shapeFilter) return shapeGroups;
    const f = shapeFilter.toLowerCase();
    return shapeGroups
      .map((g) => ({
        ...g,
        shapes: g.shapes.filter((s) => s.name.toLowerCase().includes(f) || s.path.toLowerCase().includes(f)),
      }))
      .filter((g) => g.shapes.length > 0);
  });

  $effect(() => { (async () => { dynamicShapes = await loadShapes(); shapeGroups = groupShapesByCategory(dynamicShapes); })(); });
  let newDialoguePreset = $state<"blank" | "greeting" | "quest" | "shop">("greeting");
  let createNpcError = $state("");
  let showDeleteNpc = $state(false);
  let localizationData = $state<Record<string, Record<string, string>>>({});

  // Reputation
  interface Rank { min: number; rankLangKey: string; rewardAction?: string; }
  interface NpcReputation { titleLangKey: string; ranks: Rank[]; }
  interface ReputationConfig { npcs: Record<string, NpcReputation>; }
  let reputationConfig = $state<ReputationConfig | null>(null);
  let reputationPath = $state("");
  let rankFiles = $state<{ path: string; data: any }[]>([]);
  let questIds = $state<string[]>([]);
  let npcCodes = $state<string[]>([]);
  let questFilter = $state("");
  let currentNpcReputation = $derived.by(() => {
    if (!reputationConfig || !current) return null;
    return reputationConfig.npcs[current.data.code] || null;
  });

  let current = $derived.by(() => selected >= 0 && selected < npcs.length ? npcs[selected] : null);
  let currentDialogue = $derived.by(() => {
    if (!current) return null;
    return dialogues.find(d => d.name === current.data.code) || null;
  });
  let currentComp = $derived.by(() => currentDialogue && selectedComp >= 0 && selectedComp < currentDialogue.data.components.length ? currentDialogue.data.components[selectedComp] : null);

  // Rebuild tree when switching to preview tab or changing NPC
  $effect(() => {
    if (tab === "preview" && currentDialogue) {
      buildPreviewTree();
    }
  });

  async function load() {
    if (!modPath) return;
    loading = true; error = "";
    try {
      const [npcResult, dlgResult, langResult, repResult, rankResult, questResult] = await Promise.all([
        api.loadNpcs(modPath),
        api.loadDialogues(modPath),
        api.loadLocalization(modPath),
        api.loadReputation(modPath).catch(() => null),
        api.loadRanks(modPath).catch(() => []),
        api.loadQuests(modPath).catch(() => []),
      ]);
      npcs = npcResult.map(n => ({ path: n.path, data: n.data, questGiver: n.quest_giver }));
      dialogues = dlgResult;
      questIds = questResult.map((q: any) => q.data?.id).filter((id: string) => id);
      npcCodes = npcResult.map((n: any) => n.data?.code).filter((c: string) => c);
      // Build localization lookup
      const langObj: Record<string, Record<string, string>> = {};
      for (const lf of langResult) {
        if (!langObj[lf.locale]) langObj[lf.locale] = {};
        Object.assign(langObj[lf.locale], lf.data);
      }
      localizationData = langObj;
      // Load reputation config
      if (repResult) {
        const [path, data] = repResult;
        reputationPath = path;
        reputationConfig = data;
      }
      // Load rank files
      rankFiles = rankResult.map((r: any) => ({ path: r.path, data: r.data }));
      // Seed history baselines once everything is assigned
      for (const n of npcs) seedSnapshot(n.path, n.data);
      for (const d of dialogues) seedSnapshot(d.path, d.data);
      for (const r of rankFiles) seedSnapshot(r.path, r.data);
      if (reputationPath && reputationConfig) seedSnapshot(reputationPath, reputationConfig);
      if (npcs.length > 0 && selected < 0) selected = 0;
      if (npcs.length === 0) error = t("npc.noNpcsFound", lang);
    } catch (e: any) { error = e?.message || e; }
    loading = false;
    // Validation/search navigation wins over the saved selection.
    if (initialFilter) {
      const idx = npcs.findIndex(n => n.data.code === initialFilter);
      if (idx >= 0) { selected = idx; return; }
    }
    // Restore last selected NPC
    const savedCode = localStorage.getItem("alegacy-npc-selected");
    if (savedCode) {
      const idx = npcs.findIndex(n => n.data.code === savedCode);
      if (idx >= 0) selected = idx;
    }
  }

  // Re-apply navigation target when it changes while already on this view.
  $effect(() => {
    if (!initialFilter || npcs.length === 0) return;
    const idx = npcs.findIndex(n => n.data.code === initialFilter);
    if (idx >= 0) selected = idx;
  });

  // Persist selected NPC
  $effect(() => {
    if (selected >= 0 && npcs[selected]) {
      localStorage.setItem("alegacy-npc-selected", npcs[selected].data.code);
    }
  });

  async function handleCreateLangKey(key: string) {
    if (!modPath || !key) return;
    try {
      await api.addLocalizationKey(modPath, key, "");
      // Refresh localization data
      const langResult = await api.loadLocalization(modPath);
      const langObj: Record<string, Record<string, string>> = {};
      for (const lf of langResult) {
        if (!langObj[lf.locale]) langObj[lf.locale] = {};
        Object.assign(langObj[lf.locale], lf.data);
      }
      localizationData = langObj;
    } catch (e: any) {
      console.error("Failed to create lang key:", e);
    }
  }

  function dataForPath(p: string): unknown {
    if (p === reputationPath) return reputationConfig;
    return npcs.find(n => n.path === p)?.data
        ?? dialogues.find(d => d.path === p)?.data
        ?? rankFiles.find(r => r.path === p)?.data;
  }

  function markChanged(path?: string) {
    const p = path || current?.path;
    if (p) {
      unsavedChanges.add(p); unsavedChanges = new Set(unsavedChanges);
      const data = dataForPath(p);
      if (data != null) recordChange(p, "npc", npcs.find(n => n.path === p)?.data?.code ?? p.split("/").pop() ?? "", data);
    }
    npcs = [...npcs];
  }

  function updateQuestList(field: string, value: string) {
    if (!current?.questGiver) return;
    (current.questGiver as any)[field] = value.split(",").map(s => s.trim()).filter(s => s);
    markChanged();
  }

  function toggleRotationQuest(questId: string) {
    if (!current?.questGiver) return;
    if (!current.questGiver.rotationpool) current.questGiver.rotationpool = [];
    const idx = current.questGiver.rotationpool.indexOf(questId);
    if (idx >= 0) {
      current.questGiver.rotationpool.splice(idx, 1);
    } else {
      current.questGiver.rotationpool.push(questId);
    }
    markChanged();
  }

  function updateQgField(field: string, value: string) {
    if (!current?.questGiver) return;
    if (["singlequestatatime","bosshuntactiveonly","trialactiveonly"].includes(field)) (current.questGiver as any)[field] = value === "true";
    else if (["chaincooldowndays","maxavailablequests"].includes(field)) { const n = parseInt(value); if (!isNaN(n)) (current.questGiver as any)[field] = n; }
    else { if (value) (current.questGiver as any)[field] = value; else delete (current.questGiver as any)[field]; }
    markChanged();
  }

  function updateEntityField(field: string, value: any) {
    if (!current) return;
    (current.data as any)[field] = value;
    markChanged();
  }

  function updateClientField(field: string, value: any) {
    if (!current) return;
    if (!current.data.client) current.data.client = {};
    (current.data.client as any)[field] = value;
    markChanged();
  }

  function updateClientShape(base: string) {
    if (!current) return;
    if (!current.data.client) current.data.client = {};
    if (!current.data.client.shape) current.data.client.shape = {};
    current.data.client.shape.base = base;
    markChanged();
  }

  function updateClientTexture(base: string) {
    if (!current) return;
    if (!current.data.client) current.data.client = {};
    if (!current.data.client.texture) current.data.client.texture = {};
    current.data.client.texture.base = base;
    markChanged();
  }

  function updateHitbox(axis: "x" | "y", value: string) {
    if (!current) return;
    const n = parseFloat(value);
    if (isNaN(n)) return;
    if (!current.data.hitboxSize) current.data.hitboxSize = { x: 0.6, y: 1.75 };
    current.data.hitboxSize[axis] = n;
    markChanged();
  }

  function updateNametagName(value: string) {
    if (!current) return;
    const behaviors = current.data.server?.behaviors as any[];
    if (!behaviors) return;
    const nametag = behaviors.find((b: any) => b.code === "nametag");
    if (nametag) {
      nametag.selectFromRandomName = value ? [value] : undefined;
      if (!value) delete nametag.selectFromRandomName;
    }
    markChanged();
  }

  function getNametagName(): string {
    if (!current) return "";
    const behaviors = current.data.server?.behaviors as any[];
    if (!behaviors) return "";
    const nametag = behaviors.find((b: any) => b.code === "nametag");
    return nametag?.selectFromRandomName?.[0] || "";
  }

  function updateDialogueComp(field: string, value: string) {
    if (!currentComp || !currentDialogue) return;
    if (value === "") delete (currentComp as any)[field]; else (currentComp as any)[field] = value;
    markChanged(currentDialogue.path);
  }

  function addDialogueComp() {
    if (!currentDialogue) return;
    currentDialogue.data.components.push({ code: "new-node", owner: "npc", type: "talk", text: [{ value: "langkey:text" }] });
    selectedComp = currentDialogue.data.components.length - 1;
    markChanged(currentDialogue.path);
  }

  function syncQuestGiverToData(npc: typeof npcs[number]) {
    if (!npc.questGiver || !npc.data.server?.behaviors) return;
    const behaviors = npc.data.server.behaviors as any[];
    const idx = behaviors.findIndex((b: any) => b.code === "questgiver");
    if (idx >= 0) {
      behaviors[idx] = npc.questGiver;
    } else {
      behaviors.push(npc.questGiver);
    }
  }

  async function save() {
    saveStatus = "...";
    try {
      for (const path of unsavedChanges) {
        if (path === reputationPath && reputationConfig) {
          await saveJsonFile(reputationPath, reputationConfig);
          markSaved(reputationPath, reputationConfig);
          continue;
        }
        const rankFile = rankFiles.find(rf => rf.path === path);
        if (rankFile) { await saveJsonFile(rankFile.path, rankFile.data); markSaved(rankFile.path, rankFile.data); continue; }
        const npc = npcs.find(n => n.path === path);
        if (npc) { syncQuestGiverToData(npc); await saveJsonFile(npc.path, npc.data); markSaved(npc.path, npc.data); continue; }
        const dlg = dialogues.find(d => d.path === path);
        if (dlg) { await saveJsonFile(dlg.path, dlg.data); markSaved(dlg.path, dlg.data); }
      }
      unsavedChanges = new Set(); saveStatus = t("bosses.saved", lang); setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  // Reputation helpers
  function markReputationChanged() {
    if (reputationPath) {
      unsavedChanges.add(reputationPath);
      unsavedChanges = new Set(unsavedChanges);
      recordChange(reputationPath, "npc", "reputation", reputationConfig);
    }
    reputationConfig = { ...reputationConfig! };
  }

  function createReputationForCurrent() {
    if (!current || !reputationConfig) return;
    reputationConfig.npcs[current.data.code] = {
      titleLangKey: `${current.data.code}-reputation-title`,
      ranks: [{ min: 0, rankLangKey: `${current.data.code}-rank-0` }],
    };
    markReputationChanged();
  }

  function addRank() {
    if (!currentNpcReputation) return;
    const lastMin = currentNpcReputation.ranks.length > 0 ? currentNpcReputation.ranks[currentNpcReputation.ranks.length - 1].min : 0;
    currentNpcReputation.ranks.push({ min: lastMin + 500, rankLangKey: "modid:rank-new" });
    markReputationChanged();
  }

  function removeRank(idx: number) {
    if (!currentNpcReputation) return;
    currentNpcReputation.ranks.splice(idx, 1);
    markReputationChanged();
  }

  function updateRank(idx: number, field: string, value: string) {
    if (!currentNpcReputation) return;
    if (field === "min") { const n = parseInt(value); if (!isNaN(n)) currentNpcReputation.ranks[idx].min = n; }
    else if (field === "rewardAction") { if (value) currentNpcReputation.ranks[idx].rewardAction = value; else delete currentNpcReputation.ranks[idx].rewardAction; }
    else (currentNpcReputation.ranks[idx] as any)[field] = value;
    markReputationChanged();
  }

  // Rank files helpers
  let repSubTab = $state<"npc" | "ranks">("npc");
  function addRankFile() {
    if (rankFiles.length === 0) rankFiles.push({ path: "", data: { reputationKey: "", ranks: [] } });
    rankFiles[0].data.ranks.push({ nameKey: "", requiredReputation: 0 });
    markRankChanged(); rankFiles = [...rankFiles];
  }
  function removeRankFile(idx: number) { if (rankFiles.length === 0) return; rankFiles[0].data.ranks.splice(idx, 1); markRankChanged(); rankFiles = [...rankFiles]; }
  function markRankChanged() {
    if (rankFiles.length > 0 && rankFiles[0].path) {
      unsavedChanges.add(rankFiles[0].path);
      unsavedChanges = new Set(unsavedChanges);
    }
    rankFiles = [...rankFiles];
  }

  async function createNpc() {
    createNpcError = "";
    const code = newNpcCode.trim();
    if (!code || code.length > 64) { createNpcError = "Code: 1-64 characters"; return; }
    if (!/^[a-z0-9\-]+$/.test(code)) { createNpcError = "Code: only lowercase letters, digits, dash"; return; }
    if (npcs.some(n => n.data.code === code)) { createNpcError = "NPC with this code already exists"; return; }

    try {
      const npcTemplate = createNpcTemplate(code, newNpcTemplate);
      const dlgTemplate = newNpcIsQuestGiver ? createDialogueTemplate(newDialoguePreset) : null;
      await api.createNpcFiles(modPath, code, npcTemplate, dlgTemplate);

      // Reload
      await load();
      const idx = npcs.findIndex(n => n.data.code === code);
      if (idx >= 0) selected = idx;

      showCreateNpc = false;
      newNpcCode = "";
      newNpcIsQuestGiver = true;
      newNpcTemplate = "questgiver";
      newDialoguePreset = "greeting";
    } catch (e: any) { createNpcError = e?.message || String(e); }
  }

  async function deleteNpc() {
    if (!current) return;
    try {
      await api.deleteJsonFile(current.path);
      // Also try to delete associated dialogue file
      const dlg = dialogues.find(d => d.name === current.data.code);
      if (dlg) {
        try { await api.deleteJsonFile(dlg.path); } catch {}
      }
      showDeleteNpc = false;
      await load();
      if (selected >= npcs.length) selected = Math.max(0, npcs.length - 1);
    } catch (e: any) { error = e?.message || String(e); showDeleteNpc = false; }
  }

  $effect(() => { if (modPath) load(); });
  $effect(() => onEditorSave(save));
  $effect(() => onEditorHistory((entry, dir) => {
    const data = snapshotFor(entry, dir, entry.filePath);
    if (data == null) return;
    let touched = false;
    const ni = npcs.findIndex(n => n.path === entry.filePath);
    if (ni >= 0) { npcs[ni] = { ...npcs[ni], data: data as any }; touched = true; }
    const di = dialogues.findIndex(d => d.path === entry.filePath);
    if (di >= 0) { dialogues[di] = { ...dialogues[di], data: data as any }; dialogues = [...dialogues]; touched = true; }
    const ri = rankFiles.findIndex(r => r.path === entry.filePath);
    if (ri >= 0) { rankFiles[ri] = { ...rankFiles[ri], data }; rankFiles = [...rankFiles]; touched = true; }
    if (entry.filePath === reputationPath) { reputationConfig = data as any; touched = true; }
    if (touched) {
      unsavedChanges.add(entry.filePath); unsavedChanges = new Set(unsavedChanges);
      npcs = [...npcs];
    }
  }));
</script>

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100">NPCs</h2>
    <span class="text-xs text-zinc-500">{npcs.length}</span>
    <div class="ml-auto flex items-center gap-2">
      <button data-tour="npc-create" onclick={() => showCreateNpc = !showCreateNpc} class="flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Plus size={13} />{t("create.npc", lang)}</button>
      <button onclick={load} disabled={loading} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if current}<button onclick={() => showDeleteNpc = true} class="flex items-center gap-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><X size={13} /></button>{/if}
      {#if unsavedChanges.size > 0}<button data-tour="npc-save" onclick={save} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{t("quests.save", lang)}</button>{/if}
    </div>
  </div>
  {#if showCreateNpc}
    <div class="px-6 py-3 border-b border-zinc-800 bg-zinc-900/50 space-y-2">
      <div class="flex items-center gap-3 flex-wrap">
        <div class="flex-1 min-w-48">
          <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("form.npcCode", lang)}</span>
          <input data-tour="npc-code-input" type="text" bind:value={newNpcCode} placeholder="my-npc-name" class="w-full mt-0.5 text-sm font-mono bg-zinc-900 border border-zinc-700 rounded px-2 py-1.5 text-zinc-200 placeholder:text-zinc-600 focus:border-emerald-500/50 focus:outline-none" />
        </div>
        <div class="flex flex-col gap-1">
          <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("npc.npcType", lang)}</span>
          <select bind:value={newNpcTemplate} class="text-xs bg-zinc-900 border border-zinc-700 rounded px-2 py-1.5 text-zinc-200">
            <option value="questgiver">{t("npc.questGiver", lang)}</option>
            <option value="bosshunter">{t("npc.bossHunter", lang)}</option>
            <option value="trader">{t("npc.trader", lang)}</option>
            <option value="plain">{t("npc.plain", lang)}</option>
          </select>
        </div>
        <div class="flex flex-col gap-1">
          <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("npc.dialoguePreset", lang)}</span>
          <select bind:value={newDialoguePreset} disabled={!newNpcIsQuestGiver} class="text-xs bg-zinc-900 border border-zinc-700 rounded px-2 py-1.5 text-zinc-200 disabled:opacity-40">
            <option value="blank">{t("common.blank", lang)}</option>
            <option value="greeting">{t("npc.greeting", lang)}</option>
            <option value="quest">{t("npc.questDialog", lang)}</option>
            <option value="shop">{t("npc.shop", lang)}</option>
          </select>
        </div>
        <label class="flex items-center gap-2 cursor-pointer mt-5">
          <input type="checkbox" bind:checked={newNpcIsQuestGiver} class="w-4 h-4 rounded border-zinc-700 bg-zinc-900 text-emerald-500 focus:ring-emerald-500/30" />
          <span class="text-xs text-zinc-300">{t("form.questGiver", lang)}</span>
        </label>
        <button data-tour="npc-create-confirm" onclick={createNpc} class="mt-5 flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-4 py-1.5 rounded-md text-xs font-medium transition-colors"><Plus size={13} />{t("common.create", lang)}</button>
        <button onclick={() => { showCreateNpc = false; createNpcError = ""; newNpcCode = ""; }} class="mt-5 p-1.5 text-zinc-500 hover:text-zinc-300 rounded"><X size={14} /></button>
      </div>
      {#if createNpcError}<div class="flex items-center gap-1.5 text-xs text-red-400"><AlertCircle size={12} />{createNpcError}</div>{/if}
    </div>
  {/if}
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  {#if loading}
    <div class="flex-1 flex items-center justify-center text-zinc-500 text-sm"><RefreshCw size={16} class="animate-spin mr-2" /></div>
  {:else if npcs.length > 0}
    <div class="flex-1 flex overflow-hidden">
      <!-- NPC list -->
      <div class="w-48 border-r border-zinc-800 bg-zinc-950 flex flex-col overflow-y-auto p-2 space-y-0.5">
        {#each npcs as npc, idx}
          <button onclick={() => { selected = idx; selectedComp = 0; }} class="w-full flex items-center gap-2 px-3 py-2 rounded-md text-xs transition-colors {selected === idx ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'}">
            <Users size={13} class="shrink-0 {npc.questGiver ? 'text-emerald-400' : 'text-zinc-600'}" />
            <span class="truncate text-[11px] text-zinc-200">{resolveDisplayName("npc", npc.data.code, localizationData, lang) || npc.data.code}</span>
            <span class="truncate font-mono text-[9px] text-zinc-600 ml-auto">{npc.data.code.split(":").pop()}</span>
          </button>
        {/each}
      </div>

      <!-- NPC detail -->
      <div class="flex-1 overflow-y-auto p-6">
        {#if current}
          <div class="max-w-4xl space-y-4">
            <div class="flex items-center gap-3 pb-3 border-b border-zinc-800">
              <Users size={20} class="text-emerald-400" />
              <h3 class="text-lg font-semibold text-zinc-100">{resolveDisplayName("npc", current.data.code, localizationData, lang) || current.data.code}</h3>
              <span class="text-[10px] font-mono text-zinc-500">{current.data.code}</span>
              {#if current.questGiver?.bosshuntactiveonly}<span class="text-[10px] bg-amber-500/10 text-amber-400 px-2 py-0.5 rounded border border-amber-500/20">Boss Hunt</span>{/if}
              {#if current.questGiver?.trialactiveonly}<span class="text-[10px] bg-purple-500/10 text-purple-400 px-2 py-0.5 rounded border border-purple-500/20">Trial</span>{/if}
            </div>

            <!-- Tabs -->
            <div class="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-md p-0.5 w-fit">
              <button data-tour="npc-tab-config" onclick={() => tab = "config"} class="px-3 py-1.5 rounded text-xs font-medium transition-colors {tab === 'config' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><ScrollText size={12} class="inline mr-1.5" />Quest Giver</button>
              <button onclick={() => tab = "appearance"} class="px-3 py-1.5 rounded text-xs font-medium transition-colors {tab === 'appearance' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><Bot size={12} class="inline mr-1.5" />{t("boss.appearance", lang)}</button>
              <button data-tour="npc-tab-dialogue" onclick={() => tab = "dialogue"} class="px-3 py-1.5 rounded text-xs font-medium transition-colors {tab === 'dialogue' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><MessageSquare size={12} class="inline mr-1.5" />Dialogue {currentDialogue ? `(${currentDialogue.data.components.length})` : ""}</button>
              <button onclick={() => tab = "preview"} class="px-3 py-1.5 rounded text-xs font-medium transition-colors {tab === 'preview' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><MessageSquare size={12} class="inline mr-1.5" />{t("npc.preview", lang)}</button>
              <button data-tour="npc-tab-reputation" onclick={() => tab = "reputation"} class="px-3 py-1.5 rounded text-xs font-medium transition-colors {tab === 'reputation' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><Star size={12} class="inline mr-1.5" />{t("achievements.reputation", lang)}</button>
            </div>

            {#if tab === "config" && current.questGiver}
              <!-- Quest Giver Config -->
              <div class="border border-emerald-500/20 bg-emerald-500/5 rounded-lg p-4 space-y-4">
                <div class="grid grid-cols-2 gap-3">
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Reputation NPC</span>
                    <span class="text-[9px] text-zinc-600 mb-0.5">{t("npc.npcIdForReputation", lang)}</span>
                    <AutocompleteInput value={current.questGiver.reputationnpc || ""} suggestions={npcCodes} placeholder="none" className="w-full text-sm font-mono mt-0.5" onchange={(v) => updateQgField("reputationnpc", v)} />
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Max Available</span>
                    <span class="text-[9px] text-zinc-600 mb-0.5">{t("npc.maxSimultaneousQuests", lang)}</span>
                    <input type="number" value={current.questGiver.maxavailablequests ?? 1} onchange={(e) => updateQgField("maxavailablequests", (e.target as HTMLInputElement).value)} class="w-full text-sm mt-0.5" />
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Chain Cooldown (days)</span>
                    <span class="text-[9px] text-zinc-600 mb-0.5">{t("npc.chainCooldownDays", lang)}</span>
                    <input type="number" value={current.questGiver.chaincooldowndays ?? 0} onchange={(e) => updateQgField("chaincooldowndays", (e.target as HTMLInputElement).value)} class="w-full text-sm mt-0.5" />
                  </div>
                  <div class="flex items-end pb-1">
                    <BoolToggle value={current.questGiver.singlequestatatime ?? false} onchange={(v) => updateQgField("singlequestatatime", v ? "true" : "false")} label="Single Quest at a Time" description={t("npc.onlyOneQuestAtA", lang)} />
                  </div>
                </div>
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">Always Quests</span>
                  <span class="text-[9px] text-zinc-600 mb-0.5">{t("npc.alwaysAvailableQuestsCommaSeparated", lang)}</span>
                  <AutocompleteInput value={(current.questGiver.alwaysquests || []).join(", ")} suggestions={questIds} placeholder="quest-id" className="w-full text-xs font-mono mt-0.5" onchange={(v) => updateQuestList("alwaysquests", v)} />
                </div>
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">Priority Quests</span>
                  <span class="text-[9px] text-zinc-600 mb-0.5">{t("npc.priorityQuestsCommaSeparated", lang)}</span>
                  <AutocompleteInput value={(current.questGiver.priorityquests || []).join(", ")} suggestions={questIds} placeholder="quest-id" className="w-full text-xs font-mono mt-0.5" onchange={(v) => updateQuestList("priorityquests", v)} />
                </div>
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">Rotation Pool</span>
                  <span class="text-[9px] text-zinc-600 mb-0.5">{t("npc.rotationPoolSelectQuests", lang)}</span>
                  <div class="flex items-center gap-2 mb-1.5">
                    <input type="text" placeholder={t("npc.filterQuests", lang)} bind:value={questFilter} class="flex-1 text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1" />
                    <span class="text-[10px] text-zinc-500">{(current.questGiver.rotationpool || []).length} {t("npc.selected", lang)}</span>
                  </div>
                  <div class="border border-zinc-800 rounded-md p-2 max-h-48 overflow-y-auto space-y-0.5 bg-zinc-950">
                    {#if questIds.length === 0}
                      <div class="text-[10px] text-zinc-600 italic px-2 py-1">{t("npc.noQuestsFound", lang)}</div>
                    {:else}
                      {#each questIds.filter(q => !questFilter || q.toLowerCase().includes(questFilter.toLowerCase())) as qid}
                        <button
                          onclick={() => toggleRotationQuest(qid)}
                          class="w-full flex items-center gap-2 px-2 py-1 rounded text-xs text-left transition-colors {(current.questGiver.rotationpool || []).includes(qid) ? 'bg-emerald-500/10 text-emerald-300' : 'text-zinc-400 hover:bg-zinc-800'}"
                        >
                          <span class="w-3 h-3 rounded border shrink-0 flex items-center justify-center {(current.questGiver.rotationpool || []).includes(qid) ? 'bg-emerald-500 border-emerald-500' : 'border-zinc-600'}">
                            {#if (current.questGiver.rotationpool || []).includes(qid)}<span class="text-[8px] text-white">✓</span>{/if}
                          </span>
                          <span class="truncate">{resolveDisplayName("quest", qid, localizationData, lang) || qid}</span>
                          <span class="font-mono text-[9px] text-zinc-600 truncate ml-auto">{qid}</span>
                        </button>
                      {/each}
                    {/if}
                  </div>
                </div>
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">Fixed Quests</span>
                  <span class="text-[9px] text-zinc-600 mb-0.5">{t("npc.fixedQuestsCommaSeparated", lang)}</span>
                  <AutocompleteInput value={(current.questGiver.quests || []).join(", ")} suggestions={questIds} placeholder="quest-id" className="w-full text-xs font-mono mt-0.5" onchange={(v) => updateQuestList("quests", v)} />
                </div>
                <div class="flex gap-6 pt-2">
                  <BoolToggle value={current.questGiver.bosshuntactiveonly ?? false} onchange={(v) => updateQgField("bosshuntactiveonly", v ? "true" : "false")} label="Boss Hunt Only" description={t("npc.activeOnlyDuringBossHunt", lang)} />
                  <BoolToggle value={current.questGiver.trialactiveonly ?? false} onchange={(v) => updateQgField("trialactiveonly", v ? "true" : "false")} label="Trial Only" description={t("npc.activeOnlyDuringTrial", lang)} />
                </div>
              </div>
            {:else if tab === "config" && !current.questGiver}
              <div class="text-sm text-zinc-500 italic">{t("npc.notAQuestGiver", lang)}</div>
            {/if}

            {#if tab === "appearance"}
              <!-- Entity Appearance -->
              <div class="border border-amber-500/20 bg-amber-500/5 rounded-lg p-4 space-y-4">
                <!-- Entity Class -->
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("boss.entityClass", lang)}</span>
                  <span class="text-[9px] text-zinc-600 mb-0.5">{t("npc.npcTypeAgentTraderPlayerbot", lang)}</span>
                  <select value={current.data.class || "EntityAgent"} onchange={(e) => updateEntityField("class", (e.target as HTMLSelectElement).value)} class="w-full text-sm mt-0.5 bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200">
                    {#each ENTITY_CLASS_CODES as code}
                      <option value={code}>{ENTITY_CLASSES[code]?.[lang] || ENTITY_CLASSES[code]?.["en"] || code}</option>
                    {/each}
                  </select>
                </div>

                <!-- Shape -->
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("boss.shape", lang)}</span>
                  <span class="text-[9px] text-zinc-600 mb-0.5">{t("npc.entity3dModel", lang)}</span>
                  <div class="flex flex-col gap-1 mt-0.5">
                    <div class="flex gap-2">
                      <select value={current.data.client?.shape?.base || ""} onchange={(e) => updateClientShape((e.target as HTMLSelectElement).value)} class="flex-1 text-sm bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200">
                        <option value="">— {t("boss.none", lang)} —</option>
                        {#if shapeGroups.length === 0}
                          {#each ENTITY_SHAPE_CODES as code}
                            <option value={code}>{ENTITY_SHAPES[code]?.[lang] || ENTITY_SHAPES[code]?.["en"] || code}</option>
                          {/each}
                        {:else}
                          <optgroup label="{t("boss.quickAccess", lang)}">
                            {#each ENTITY_SHAPE_CODES as code}
                              <option value={code}>{ENTITY_SHAPES[code]?.[lang] || ENTITY_SHAPES[code]?.["en"] || code}</option>
                            {/each}
                          </optgroup>
                          {#each filteredShapeGroups as group}
                            <optgroup label={group.category}>
                              {#each group.shapes as shape}
                                <option value={shape.path}>{shape.name}</option>
                              {/each}
                            </optgroup>
                          {/each}
                        {/if}
                      </select>
                      <input type="text" value={current.data.client?.shape?.base || ""} onchange={(e) => updateClientShape((e.target as HTMLInputElement).value)} class="w-64 text-xs font-mono bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 text-zinc-400" placeholder="custom:path/to/shape" />
                    </div>
                    {#if shapeGroups.length > 0}
                      <input type="text" bind:value={shapeFilter} placeholder={t("boss.filterShapes", lang)} class="w-full text-[10px] bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-500" />
                    {/if}
                  </div>
                </div>

                <!-- Texture -->
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("boss.texture", lang)}</span>
                  <span class="text-[9px] text-zinc-600 mb-0.5">{t("npc.entitySkinTexture", lang)}</span>
                  <div class="flex gap-2 mt-0.5">
                    <select value={current.data.client?.texture?.base || ""} onchange={(e) => updateClientTexture((e.target as HTMLSelectElement).value)} class="flex-1 text-sm bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200">
                      <option value="">— {t("boss.none", lang)} —</option>
                      {#each ENTITY_TEXTURE_CODES as code}
                        <option value={code}>{ENTITY_TEXTURES[code]?.[lang] || ENTITY_TEXTURES[code]?.["en"] || code}</option>
                      {/each}
                    </select>
                    <input type="text" value={current.data.client?.texture?.base || ""} onchange={(e) => updateClientTexture((e.target as HTMLInputElement).value)} class="w-64 text-xs font-mono bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 text-zinc-400" placeholder="custom:path/to/texture" />
                  </div>
                </div>

                <!-- Size & Hitbox -->
                <div class="grid grid-cols-3 gap-3">
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("boss.size", lang)}</span>
                    <span class="text-[9px] text-zinc-600 mb-0.5">{t("npc.modelScale", lang)}</span>
                    <input type="number" step="0.05" value={current.data.client?.size ?? 1.0} onchange={(e) => updateClientField("size", parseFloat((e.target as HTMLInputElement).value) || 1.0)} class="w-full text-sm mt-0.5" />
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Hitbox X</span>
                    <input type="number" step="0.1" value={current.data.hitboxSize?.x ?? 0.6} onchange={(e) => updateHitbox("x", (e.target as HTMLInputElement).value)} class="w-full text-sm mt-0.5" />
                  </div>
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Hitbox Y</span>
                    <input type="number" step="0.1" value={current.data.hitboxSize?.y ?? 1.75} onchange={(e) => updateHitbox("y", (e.target as HTMLInputElement).value)} class="w-full text-sm mt-0.5" />
                  </div>
                </div>

                <!-- Name (nametag) -->
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("createpackdialog.npcName", lang)}</span>
                  <span class="text-[9px] text-zinc-600 mb-0.5">{t("npc.displayNameFromNametagBehavior", lang)}</span>
                  <input type="text" value={getNametagName()} onchange={(e) => updateNametagName((e.target as HTMLInputElement).value)} class="w-full text-sm mt-0.5" placeholder="NPC name" />
                </div>

                <!-- CanClimb -->
                <BoolToggle value={current.data.canClimb ?? true} onchange={(v) => updateEntityField("canClimb", v)} label={t("boss.canClimb", lang)} description={t("npc.allowNpcToClimbBlocks", lang)} />

                <!-- Renderer -->
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">Renderer</span>
                  <select value={current.data.client?.renderer || "Shape"} onchange={(e) => updateClientField("renderer", (e.target as HTMLSelectElement).value)} class="w-full text-sm mt-0.5 bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200">
                    <option value="Shape">Shape</option>
                    <option value="EntityShape">EntityShape</option>
                  </select>
                </div>
              </div>
            {/if}

            {#if tab === "dialogue"}
              {#if currentDialogue}
                <!-- Flowchart view -->
                <div class="h-64 mb-4">
                  <DialogueFlowchart
                    components={currentDialogue.data.components}
                    {lang}
                    onSelectNode={(code) => { const idx = currentDialogue.data.components.findIndex(c => c.code === code); if (idx >= 0) selectedComp = idx; }}
                  />
                </div>
                <div class="flex gap-4">
                  <!-- Dialogue nodes -->
                  <div class="w-48 space-y-0.5 shrink-0">
                    <div class="flex items-center justify-between mb-2"><span class="text-[10px] text-zinc-500 uppercase font-semibold">Nodes</span><button onclick={addDialogueComp} class="p-1 text-zinc-500 hover:text-emerald-400 rounded"><Plus size={12} /></button></div>
                    {#each currentDialogue.data.components as comp, idx}
                      <button onclick={() => selectedComp = idx} class="w-full flex items-center gap-1.5 px-2 py-1.5 rounded text-[11px] transition-colors {selectedComp === idx ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' : 'text-zinc-400 hover:bg-zinc-900 border border-transparent'}">
                        {#if comp.owner === "npc"}<Bot size={10} class="text-amber-400 shrink-0" />{:else}<User size={10} class="text-amber-400 shrink-0" />{/if}
                        <span class="truncate font-mono">{comp.code}</span>
                        {#if comp.jumpTo}<ArrowRight size={8} class="text-zinc-600 shrink-0" />{/if}
                      </button>
                    {/each}
                  </div>
                  <!-- Node editor -->
                  {#if currentComp}
                    <div class="flex-1 space-y-3">
                      <div class="grid grid-cols-3 gap-2">
                        <div><span class="text-[10px] text-zinc-500 uppercase">Code</span><input type="text" value={currentComp.code} onchange={(e) => updateDialogueComp("code", (e.target as HTMLInputElement).value)} class="w-full text-xs font-mono mt-0.5" /></div>
                        <div><span class="text-[10px] text-zinc-500 uppercase">Owner</span><select value={currentComp.owner} onchange={(e) => updateDialogueComp("owner", (e.target as HTMLSelectElement).value)} class="w-full text-xs mt-0.5 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300"><option value="npc">NPC</option><option value="player">Player</option></select></div>
                        <div><span class="text-[10px] text-zinc-500 uppercase">Jump To</span>
                          <select value={currentComp.jumpTo || ""} onchange={(e) => updateDialogueComp("jumpTo", (e.target as HTMLSelectElement).value)} class="w-full text-xs mt-0.5 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300">
                            <option value="">— none —</option>
                            {#each currentDialogue.data.components as comp}
                              {#if comp.code !== currentComp.code}<option value={comp.code}>{comp.code}</option>{/if}
                            {/each}
                          </select>
                        </div>
                      </div>
                      <div><span class="text-[10px] text-zinc-500 uppercase">Trigger (action on this node)</span>
                        <select value={currentComp.trigger || ""} onchange={(e) => updateDialogueComp("trigger", (e.target as HTMLSelectElement).value)} class="w-full text-xs mt-0.5 bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300">
                          <option value="">— none —</option>
                          <option value="openquests">openquests — Open quest selection</option>
                          <option value="closedialogue">closedialogue — Close dialogue</option>
                          <option value="openui">openui — Open custom UI</option>
                          <option value="playsound">playsound — Play sound</option>
                          <option value="startquest">startquest — Start quest</option>
                          <option value="completequest">completequest — Complete quest</option>
                          <option value="discover">discover — Show discovery message</option>
                          <option value="addjournal">addjournal — Add journal entry</option>
                          <option value="teleport">teleport — Teleport player</option>
                          <option value="giveitem">giveitem — Give item to player</option>
                          <option value="setplayerattribute">setplayerattribute — Set attribute</option>
                          <option value="addplayerattribute">addplayerattribute — Add attribute</option>
                          <option value="opentrade">opentrade — Open trade window</option>
                          <option value="openreroll">openreroll — Open reroll UI</option>
                        </select>
                      </div>
                      <div class="space-y-1.5">
                        <div class="flex items-center justify-between"><span class="text-[10px] text-zinc-500 uppercase font-semibold">Text ({currentComp.text.length})</span><button onclick={() => { currentComp.text.push({ value: "langkey:new" }); markChanged(currentDialogue.path); }} class="text-[10px] text-zinc-600 hover:text-emerald-400">+add</button></div>
                        {#each currentComp.text as entry, idx}
                          <div class="bg-zinc-900 border border-zinc-800 rounded p-2 space-y-1">
                            <div class="flex gap-1.5 items-start">
                              <div class="flex-1">
                                <LangKeyInput
                                  value={entry.value}
                                  {lang}
                                  {localizationData}
                                  placeholder="langkey:text"
                                  onchange={(v) => { entry.value = v; markChanged(currentDialogue.path); }}
                                  oncreatekey={handleCreateLangKey}
                                />
                              </div>
                              <button onclick={() => { currentComp.text.splice(idx, 1); markChanged(currentDialogue.path); }} class="text-zinc-600 hover:text-red-400 mt-1"><X size={10} /></button>
                            </div>
                            <div class="flex gap-1.5">
                              <select value={entry.jumpTo || ""} onchange={(e) => { if ((e.target as HTMLSelectElement).value) entry.jumpTo = (e.target as HTMLSelectElement).value; else delete entry.jumpTo; markChanged(currentDialogue.path); }} class="flex-1 text-[10px] bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5 text-zinc-400">
                                <option value="">jumpTo: none</option>
                                {#each currentDialogue.data.components as comp}
                                  {#if comp.code !== currentComp.code}<option value={comp.code}>{comp.code}</option>{/if}
                                {/each}
                              </select>
                              <select value={entry.trigger || ""} onchange={(e) => { if ((e.target as HTMLSelectElement).value) entry.trigger = (e.target as HTMLSelectElement).value; else delete entry.trigger; markChanged(currentDialogue.path); }} class="flex-1 text-[10px] bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5 text-zinc-400">
                                <option value="">trigger: none</option>
                                <option value="openquests">openquests</option>
                                <option value="closedialogue">closedialogue</option>
                                <option value="openui">openui</option>
                                <option value="playsound">playsound</option>
                                <option value="startquest">startquest</option>
                                <option value="completequest">completequest</option>
                                <option value="discover">discover</option>
                                <option value="addjournal">addjournal</option>
                                <option value="giveitem">giveitem</option>
                                <option value="opentrade">opentrade</option>
                                <option value="openreroll">openreroll</option>
                              </select>
                            </div>
                          </div>
                        {/each}
                      </div>
                    </div>
                  {/if}
                </div>
              {:else}
                <div class="text-sm text-zinc-500 italic">{t("npc.noDialogueFoundForThis", lang)}</div>
              {/if}
            {/if}

            {#if tab === "preview"}
              {#if currentDialogue}
                <div class="border border-zinc-800 rounded-lg overflow-hidden">
                  <div class="px-4 py-2.5 bg-zinc-900/50 border-b border-zinc-800 flex items-center gap-2">
                    <MessageSquare size={14} class="text-zinc-400" />
                    <span class="text-xs font-semibold text-zinc-200">{t("npc.dialogueFlow", lang)}</span>
                    <span class="text-[10px] text-zinc-600 ml-auto">{t("npc.messageAndChoiceFlow", lang)}</span>
                  </div>
                  <div class="p-4 max-h-[500px] overflow-y-auto bg-zinc-950/50">
                    {#snippet renderNode(node: PreviewNode)}
                      <div class="mb-2" style="padding-left: {node.depth > 0 ? node.depth * 20 : 0}px">
                        <!-- Speaker label -->
                        <div class="text-[9px] text-zinc-600 mb-0.5 flex items-center gap-1">
                          {#if node.depth > 0}
                            <span class="text-zinc-700">↳</span>
                          {/if}
                          {#if node.comp.owner === "npc"}
                            <span class="text-zinc-500">{current.data.code}</span>
                          {:else}
                            <span class="text-amber-500/70">{t("npc.player", lang)}</span>
                          {/if}
                          <span class="text-zinc-700 font-mono">[{node.comp.code}]</span>
                          {#if node.comp.owner === "player" && node.comp.text.length > 1}
                            <span class="text-amber-500/50 text-[8px]">{node.comp.text.length} {t("npc.choices", lang)}</span>
                          {/if}
                        </div>
                        <!-- Messages -->
                        {#if node.comp.owner === "player"}
                          <!-- Player: show all text entries as choices -->
                          {#each node.comp.text as entry, tIdx}
                            {@const translated = getTranslatedText(entry.value)}
                            <div class="rounded-lg px-3 py-1.5 text-xs leading-relaxed mb-0.5 bg-amber-500/10 text-amber-200/90 border border-amber-500/15 rounded-br-sm">
                              <span class="text-[8px] text-amber-500/50 mr-1">{tIdx + 1}.</span>
                              {#if translated}{translated}{:else}<span class="font-mono text-zinc-500 text-[10px]">{entry.value}</span>{/if}
                              {#if entry.jumpTo}<span class="text-[8px] text-zinc-600 ml-1">→ {entry.jumpTo}</span>{/if}
                              {#if entry.trigger}<span class="text-[8px] text-amber-500/70 block mt-0.5">⚡ {entry.trigger}</span>{/if}
                            </div>
                          {/each}
                        {:else}
                          <!-- NPC: show all text entries -->
                          {#each node.comp.text as entry}
                            {@const translated = getTranslatedText(entry.value)}
                            <div class="rounded-lg px-3 py-1.5 text-xs leading-relaxed mb-0.5 bg-zinc-800 text-zinc-200 border border-zinc-700 rounded-bl-sm">
                              {#if translated}{translated}{:else}<span class="font-mono text-zinc-500 text-[10px]">{entry.value}</span>{/if}
                              {#if entry.trigger}<span class="text-[8px] text-amber-500/70 block mt-0.5">⚡ {entry.trigger}</span>{/if}
                            </div>
                          {/each}
                        {/if}
                        {#if node.comp.jumpTo}
                          <div class="text-[8px] text-zinc-700 mt-0.5 mb-1">→ {node.comp.jumpTo}</div>
                        {/if}
                        <!-- Children -->
                        {#if node.children.length > 0}
                          <div class="mt-1.5 border-l border-zinc-800/50 ml-2 pl-2">
                            {#each node.children as child}
                              {@render renderNode(child)}
                            {/each}
                          </div>
                        {/if}
                      </div>
                    {/snippet}
                    {#each previewTree as node}
                      {@render renderNode(node)}
                    {/each}
                    {#if previewTree.length === 0}
                      <div class="text-center text-sm text-zinc-500 italic">{t("npc.noDialogueComponents", lang)}</div>
                    {/if}
                  </div>
                </div>
              {:else}
                <div class="text-sm text-zinc-500 italic">{t("npc.noDialogueFound", lang)}</div>
              {/if}
            {/if}

            {#if tab === "reputation"}
              <div class="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-md p-0.5 w-fit mb-4">
                <button onclick={() => repSubTab = "npc"} class="px-3 py-1.5 rounded text-xs font-medium transition-colors {repSubTab === 'npc' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{t("npc.npcReputation", lang)}</button>
                <button onclick={() => repSubTab = "ranks"} class="px-3 py-1.5 rounded text-xs font-medium transition-colors {repSubTab === 'ranks' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{t("npc.rankDefinitions", lang)}</button>
              </div>

              {#if repSubTab === "ranks"}
                {#if rankFiles.length > 0}
                  <div class="max-w-3xl space-y-4">
                    <div class="flex items-center justify-between">
                      <h3 class="text-base font-semibold text-zinc-100">{t("npc.reputationRanks", lang)}</h3>
                      <button onclick={addRankFile} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {t("common.add", lang)}</button>
                    </div>
                    <div>
                      <span class="text-[10px] text-zinc-500 uppercase block mb-1">Reputation Key</span>
                      <input type="text" value={rankFiles[0].data.reputationKey || ""} onchange={(e) => { rankFiles[0].data.reputationKey = (e.target as HTMLInputElement).value; markRankChanged(); }} class="w-full text-xs font-mono" />
                    </div>
                    {#each rankFiles[0].data.ranks || [] as rank, idx}
                      <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2">
                        <div class="flex-1"><LangKeyInput value={rank.nameKey || ""} {lang} {localizationData} placeholder="rank-name-key" onchange={(v) => { rank.nameKey = v; markRankChanged(); }} oncreatekey={handleCreateLangKey} /></div>
                        <input type="number" value={rank.requiredReputation || 0} onchange={(e) => { rank.requiredReputation = parseInt((e.target as HTMLInputElement).value) || 0; markRankChanged(); }} class="w-24 text-xs" placeholder="required rep" />
                        <button onclick={() => removeRankFile(idx)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                      </div>
                    {/each}
                    {#if (rankFiles[0].data.ranks || []).length === 0}
                      <div class="text-sm text-zinc-600 italic py-2 text-center">{t("npc.noRanksClickAdd", lang)}</div>
                    {/if}
                  </div>
                {:else}
                  <div class="text-sm text-zinc-500 italic">{t("npc.noRankFilesFound", lang)}</div>
                {/if}
              {:else}
              {#if !reputationConfig}
                <div class="text-sm text-zinc-500 italic">{t("npc.reputationJsonNotFound", lang)}</div>
              {:else if currentNpcReputation}
                <div class="max-w-3xl space-y-5">
                  <div class="flex items-center gap-3">
                    <Star size={20} class="text-amber-400" />
                    <h3 class="text-lg font-semibold text-zinc-100">{resolveDisplayName("npc", current.data.code, localizationData, lang) || current.data.code}</h3>
                    <span class="text-[10px] font-mono text-zinc-500">{current.data.code}</span>
                    <span class="text-xs text-zinc-500">{currentNpcReputation.ranks.length} {t("npc.ranks", lang)}</span>
                  </div>

                  <div>
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Title Lang Key</span>
                    <div class="mt-0.5">
                      <LangKeyInput
                        value={currentNpcReputation.titleLangKey}
                        {lang}
                        {localizationData}
                        placeholder="npc-reputation-title"
                        onchange={(v) => { currentNpcReputation.titleLangKey = v; markReputationChanged(); }}
                        oncreatekey={handleCreateLangKey}
                      />
                    </div>
                  </div>

                  <!-- Reputation progress visualization -->
                  <div class="bg-zinc-900 rounded-lg p-4">
                    <div class="text-[10px] text-zinc-500 uppercase mb-2">Progression</div>
                    <div class="relative h-8 bg-zinc-800 rounded overflow-hidden">
                      {#each currentNpcReputation.ranks as rank, idx}
                        {@const maxRep = currentNpcReputation.ranks[currentNpcReputation.ranks.length - 1]?.min || 1}
                        <div class="absolute top-0 bottom-0 border-l border-amber-500/50" style="left: {(rank.min / maxRep) * 100}%" title="{rank.min}: {rank.rankLangKey}">
                          <div class="absolute -top-0.5 -left-1 w-2 h-2 bg-amber-400 rounded-full"></div>
                        </div>
                      {/each}
                      <div class="absolute inset-0 bg-gradient-to-r from-zinc-700/50 to-amber-500/20 rounded"></div>
                    </div>
                    <div class="flex justify-between text-[10px] text-zinc-600 mt-1">
                      <span>0</span>
                      <span>{currentNpcReputation.ranks[currentNpcReputation.ranks.length - 1]?.min || 0}</span>
                    </div>
                  </div>

                  <!-- Ranks -->
                  <div class="border border-zinc-800 rounded-lg p-4">
                    <div class="flex items-center justify-between mb-3">
                      <h4 class="text-sm font-semibold text-zinc-100">Ranks ({currentNpcReputation.ranks.length})</h4>
                      <button onclick={addRank} class="flex items-center gap-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 px-2 py-1 rounded text-xs"><Plus size={11} /></button>
                    </div>
                    <div class="space-y-2">
                      {#each currentNpcReputation.ranks as rank, idx}
                        <div class="bg-zinc-900 border border-zinc-800 rounded-md p-3">
                          <div class="flex items-center gap-3">
                            <div class="flex items-center gap-2 shrink-0">
                              <TrendingUp size={12} class="text-amber-400" />
                              <input type="number" value={rank.min} onchange={(e) => updateRank(idx, "min", (e.target as HTMLInputElement).value)} class="w-16 text-xs text-center" />
                            </div>
                            <div class="flex-1">
                              <LangKeyInput
                                value={rank.rankLangKey}
                                {lang}
                                {localizationData}
                                placeholder="rank-lang-key"
                                onchange={(v) => updateRank(idx, "rankLangKey", v)}
                                oncreatekey={handleCreateLangKey}
                              />
                            </div>
                            <button onclick={() => removeRank(idx)} class="p-1 text-zinc-500 hover:text-red-400 rounded"><X size={12} /></button>
                          </div>
                          {#if rank.rewardAction !== undefined || idx > 0}
                            <div class="mt-2">
                              <input type="text" value={rank.rewardAction || ""} onchange={(e) => updateRank(idx, "rewardAction", (e.target as HTMLInputElement).value)} class="w-full text-[11px] font-mono text-emerald-400/70" placeholder="reward action..." />
                            </div>
                          {/if}
                        </div>
                      {/each}
                    </div>
                  </div>
                </div>
              {:else}
                <div class="flex flex-col items-center gap-4 py-12">
                  <Star size={32} class="text-zinc-700" />
                  <div class="text-sm text-zinc-500">{t("npc.thisNpcHasNoReputation", lang)}</div>
                  <button onclick={createReputationForCurrent} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-4 py-2 rounded-md text-xs font-medium transition-colors">
                    <Plus size={13} />
                    {t("npc.createReputation", lang)}
                  </button>
                </div>
              {/if}
              {/if}
            {/if}

            <div class="text-[10px] text-zinc-600 font-mono border-t border-zinc-800 pt-3">{current.path}</div>
          </div>
        {/if}
      </div>
    </div>
  {/if}
<ConfirmDialog
  open={showDeleteNpc}
  title={t("npc.deleteNpc", lang)}
  message={t("npc.deleteNpc0AndIts", lang, [current?.data.code])}
  {lang}
  onconfirm={deleteNpc}
  oncancel={() => showDeleteNpc = false}
/>
</div>
