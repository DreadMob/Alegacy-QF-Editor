<script lang="ts">
  import { untrack } from "svelte";
  import { retainDrafts, saveDrafts } from "../lib/editorDrafts";
  import { forgetHistory } from "../lib/history";
  import { RefreshCw, Save, Plus, Search, X, AlertCircle, ScrollText, Target, Gift, Play, Trash2, ChevronDown, ChevronRight, Layers, Clock, MapPin, Sword, Eye, Zap, Copy, GitBranch, LayoutList, Shield } from "@lucide/svelte";
  import { loadQuestConfigs, saveJsonFile, api } from "../lib/fileService";
  import { createQuestTemplate, QUEST_TEMPLATES, type QuestTemplateType } from "../lib/templates";
  import { t, type Lang } from "../lib/i18n";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import { recordChange, seedSnapshot, markSaved, snapshotFor, onEditorHistory } from "../lib/dirtyStore";
  import { QUEST_OBJECTIVES, QUEST_OBJECTIVE_CODES, QUEST_ACTIONS, QUEST_ACTION_CODES, QUEST_ACTION_PICKER_CODES, QUEST_TRACKER_TYPES, ACTION_DEFAULT_ARGS } from "../lib/types";
  import { objectiveIcon as getObjIcon, objectiveSeedArgs } from "../lib/questEditorHelpers";
  import QuestActionCard from "./QuestActionCard.svelte";
  import QuestObjectiveCard from "./QuestObjectiveCard.svelte";
  import QuestCodeObjectiveCard from "./QuestCodeObjectiveCard.svelte";
  import QuestCustomObjectiveCard from "./QuestCustomObjectiveCard.svelte";
  import { questFrameworkRules } from "../lib/validation";
  import LangKeyInput from "./LangKeyInput.svelte";
  import AutocompleteInput from "./AutocompleteInput.svelte";
  import ItemPicker from "./ItemPicker.svelte";
  import ConfirmDialog from "./ConfirmDialog.svelte";
  import QuestGraph from "./QuestGraph.svelte";
  import QuestList from "./QuestList.svelte";
  import QuestMetaFields from "./QuestMetaFields.svelte";
  import LangKeySelect from "./LangKeySelect.svelte";
  import { loadPackIds, type PackIds } from "../lib/packIds";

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
  let writingQuest = $state(false);
  let newQuestTemplate = $state<QuestTemplateType>("blank");
  let createError = $state("");
  let localizationData = $state<Record<string, Record<string, string>>>({});
  let packIds = $state<Pick<PackIds, "reputation">>({ reputation: [] });
  $effect(() => { const p = modPath; loadPackIds(p).then((r) => { if (p === modPath) packIds = r; }); });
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
    for (const r of questFrameworkRules(q))
      issues.push({ severity: r.severity === "error" ? "error" : "warning", text: `${r.code} ${r.message}${r.hint ? ` (${r.hint})` : ""}` });
    return issues;
  });

  let categories = $derived.by(() => { const cats = new Set<string>(); for (const q of quests) cats.add(q.category); return Array.from(cats).sort(); });
  let allQuestIds = $derived.by(() => quests.map(q => q.data.id));
  let filteredQuests = $derived.by(() => { if (!filter) return quests; const f = filter.toLowerCase(); return quests.filter(q => q.data.id.toLowerCase().includes(f) || q.category.toLowerCase().includes(f)); });
  let currentQuest = $derived.by(() => selectedQuest >= 0 && selectedQuest < quests.length ? quests[selectedQuest] : null);
  // objectiveIds of the open quest (its stages too), offered by objectiveId args of actions and objectives
  let questObjectiveIds = $derived.by(() => {
    const q: any = currentQuest?.data;
    if (!q) return [] as string[];
    const scopes = [q, ...(Array.isArray(q.stages) ? q.stages : [])];
    const ids = scopes.flatMap((sc: any) => ["actionObjectives", "killObjectives", "gatherObjectives", "blockBreakObjectives", "blockPlaceObjectives", "interactObjectives"]
      .flatMap((k) => (Array.isArray(sc?.[k]) ? sc[k] : []).map((o: any) => o?.objectiveId)));
    return [...new Set(ids.filter((x: unknown): x is string => typeof x === "string" && x.length > 0))];
  });
  let hasStages = $derived.by(() => currentQuest?.data.stages && currentQuest.data.stages.length > 0);
  let currentStage = $derived.by(() => hasStages && currentQuest?.data.stages?.[selectedStage] ? currentQuest.data.stages[selectedStage] : null);

  function toggleSection(id: string) { if (expandedSections.has(id)) expandedSections.delete(id); else expandedSections.add(id); expandedSections = new Set(expandedSections); }
  function markChanged() {
    if (!currentQuest) return;
    unsavedChanges.add(currentQuest.path); unsavedChanges = new Set(unsavedChanges);
    recordChange(currentQuest.path, "quest", currentQuest.data.id, currentQuest.data);
    quests = [...quests];
  }

  let loadId = 0;
  async function loadQuests(selectPath = currentQuest?.path) {
    const request = ++loadId;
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
      if (request !== loadId) return;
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
      quests = retainDrafts(
        results.map(r => ({ path: r.path, data: r.data as QuestConfig, category: r.category })),
        quests, unsavedChanges,
      );
      for (const q of quests) if (!unsavedChanges.has(q.path)) seedSnapshot(q.path, q.data);
      // Build localization lookup
      const langObj: Record<string, Record<string, string>> = {};
      for (const lf of langResult) {
        if (!langObj[lf.locale]) langObj[lf.locale] = {};
        Object.assign(langObj[lf.locale], lf.data);
      }
      localizationData = langObj;
      const requested = selectPath && quests.findIndex(q => q.path === selectPath);
      const savedId = localStorage.getItem("alegacy-quest-selected");
      const saved = quests.findIndex(q => q.data.id === savedId);
      selectedQuest = !quests.length ? -1 : typeof requested === "number" && requested >= 0 ? requested : Math.max(0, saved);
      if (!quests.length) error = t("quests.notFound", lang);
    } catch (e: any) {
      if (request === loadId) error = String(e?.message || e);
    } finally {
      if (request === loadId) loading = false;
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
    if (field === "cooldown") { const n = parseInt(value); currentQuest.data.cooldown = isNaN(n) ? 0 : n; }
    else if (field === "maxCharges") { const n = parseInt(value); currentQuest.data.maxCharges = isNaN(n) || n < 1 ? 1 : n; }
    else if (field === "chargeCooldown") { const n = parseInt(value); currentQuest.data.chargeCooldown = isNaN(n) ? 0 : n; }
    else if (field === "perPlayer") currentQuest.data.perPlayer = value === "true";
    else if (field === "notifyOnComplete") currentQuest.data.notifyOnComplete = value === "" ? undefined : value === "true";
    else if (field === "predecessor") currentQuest.data.predecessor = value || undefined;
    else if (field === "predecessors") currentQuest.data.predecessors = value.split(",").map(s => s.trim()).filter(Boolean);
    else if (field === "descriptionLangKey") currentQuest.data.descriptionLangKey = value || undefined;
    else if (field === "ambientActiveBoss") currentQuest.data.ambientActiveBoss = value || undefined;
    else if (field === "eventId") currentQuest.data.eventId = value || undefined;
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
    arr.push({ id: type, args: objectiveSeedArgs(type, currentQuest!.data.id) }); markChanged();
  }
  function addAction(type: string, section: "actionRewards" | "onAcceptedActions") {
    if (!currentQuest) return;
    const arr = (currentQuest.data[section] ??= []) as any[];
    arr.push({ id: type, args: [...(ACTION_DEFAULT_ARGS[type] ?? [])] }); markChanged();
  }
  function addStageAction(type: string) {
    if (!currentStage) return;
    (currentStage.onStageCompleteActions ??= []).push({ id: type, args: [...(ACTION_DEFAULT_ARGS[type] ?? [])] }); markChanged();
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

  async function duplicateQuest() {
    if (!currentQuest || writingQuest) return;
    const source = currentQuest;
    const data = JSON.parse(JSON.stringify(source.data));
    const ids = new Set(quests.map(quest => quest.data.id));
    const baseId = `${data.id}-copy`;
    let id = baseId;
    for (let suffix = 2; ids.has(id); suffix++) id = `${baseId}-${suffix}`;
    data.id = id;
    writingQuest = true;
    try {
      const path = await api.createQuestFile(modPath, source.category, id, data);
      await loadQuests(path);
    } catch (e: any) {
      error = String(e?.message || e);
    } finally {
      writingQuest = false;
    }
  }

  async function saveCurrentQuest() {
    if (writingQuest || unsavedChanges.size === 0) return;
    writingQuest = true;
    saveStatus = t("quests.saving", lang);
    try {
      await saveDrafts(unsavedChanges, path => quests.find(q => q.path === path), saveJsonFile, (path, data) => {
        markSaved(path, data);
        unsavedChanges.delete(path);
        unsavedChanges = new Set(unsavedChanges);
      });
      saveStatus = t("quests.saved", lang);
      setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) {
      saveStatus = `Error: ${e?.message || e}`;
    } finally {
      writingQuest = false;
    }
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
    } catch (e: any) { error = `Failed to create lang key "${key}": ${e?.message || e}`; }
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
    if (writingQuest) return;
    createError = "";
    const id = newQuestId.trim();
    const category = newQuestCategory.trim();

    if (!id || id.length < 3 || id.length > 64) { createError = "ID must be 3-64 characters"; return; }
    if (!/^(?:[a-z0-9]+:)?[a-z0-9-]+$/.test(id)) { createError = "ID can only contain a-z, 0-9, dash, colon"; return; }
    if (!category) { createError = "Category is required"; return; }

    writingQuest = true;
    try {
      const data = createQuestTemplate(id, newQuestTemplate);
      const path = await api.createQuestFile(modPath, category, id, data);

      // Lang stubs: <questId>-title / -desc auto-looked-up by the engine
      const problems: string[] = [];
      const locStub = async (k: string, v: string) => {
        try { await api.addLocalizationKey(modPath, k, v); }
        catch (e: any) { problems.push(`lang key "${k}": ${e?.message || e}`); }
      };
      const domain = id.includes(":") ? id.split(":")[0] : "";
      const titleKey = `${id}-title`, descKey = `${id}-desc`;
      await locStub(titleKey, "TODO: quest title");
      await locStub(descKey, "TODO: quest description");
      if (Array.isArray(data.stages))
        for (const s of data.stages)
          if (s.stageTitleLangKey) await locStub(s.stageTitleLangKey, "TODO: stage title");
      if (newQuestTemplate === "random") await locStub(`${id}-kill-notify`, "Kill {0} × {1}");

      // Encounter-linked template also creates the encounter stub + its name key
      if (newQuestTemplate === "encounter") {
        const encId = domain ? `${domain}:encounter:${id.split(":").pop()}` : id;
        await api.createEncounterFile(modPath, encId, {
          encounterId: encId,
          nameKey: `${encId}-name`,
          activationBlock: "",
          mode: { rotationDays: 7, activationRange: 160, respawnInGameHours: 24, bosses: [], spawnMode: "proximity" },
          // a bare quest id in questHooks force-completes that quest when the encounter is won
          questHooks: { onComplete: [id] },
        }).catch((e: any) => problems.push(`encounter "${encId}": ${e?.message || e}`));
        await locStub(`${encId}-name`, "TODO: encounter name");
      }

      // Reload and select the new quest
      await loadQuests(path);
      if (problems.length) error = `Created, but helper files failed: ${problems.join("; ")}`;
      selectedStage = 0;
      filter = "";

      // Reset form
      showCreateForm = false;
      newQuestId = "";
      newQuestCategory = "";
    } catch (e: any) { createError = e?.message || String(e); }
    finally { writingQuest = false; }
  }

  async function deleteQuest() {
    if (!currentQuest || writingQuest) return;
    const path = currentQuest.path;
    writingQuest = true;
    try {
      await api.deleteJsonFile(path);
      showDeleteDialog = false;
      const arrayElement = /^(.*\.json)#(\d+)$/i.exec(path);
      const shifted = new Set<string>();
      quests = quests.filter(quest => quest.path !== path).map(quest => {
        if (!arrayElement || !quest.path.startsWith(`${arrayElement[1]}#`)) return quest;
        const index = Number(quest.path.slice(arrayElement[1].length + 1));
        if (index <= Number(arrayElement[2])) return quest;
        shifted.add(quest.path);
        return { ...quest, path: `${arrayElement[1]}#${index - 1}` };
      });
      unsavedChanges = new Set([...unsavedChanges].filter(draft => draft !== path).map(draft =>
        shifted.has(draft) ? `${arrayElement![1]}#${Number(draft.slice(arrayElement![1].length + 1)) - 1}` : draft,
      ));
      forgetHistory(entry => entry.filePath === path || shifted.has(entry.filePath));
      for (const quest of quests) if (unsavedChanges.has(quest.path)) seedSnapshot(quest.path, quest.data);
      await loadQuests();
    } catch (e: any) {
      error = e?.message || String(e);
      showDeleteDialog = false;
    } finally {
      writingQuest = false;
    }
  }

  $effect(() => { if (modPath) untrack(() => void loadQuests()); });
  $effect(() => onEditorSave(saveCurrentQuest, unsavedChanges.size > 0));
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
      {#each QUEST_ACTION_PICKER_CODES as code}<option value={code}>{QUEST_ACTIONS[code]?.[lang] || QUEST_ACTIONS[code]?.["en"] || code}</option>{/each}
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
      <button onclick={() => loadQuests()} disabled={loading || writingQuest} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if currentQuest}<button onclick={duplicateQuest} disabled={writingQuest} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Copy size={13} /></button><button onclick={() => showDeleteDialog = true} class="flex items-center gap-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Trash2 size={13} /></button>{/if}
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
      <button data-tour="quest-create-confirm" onclick={createQuest} disabled={writingQuest} class="flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Plus size={13} />{t("common.create", lang)}</button>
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
      <QuestList {quests} {filteredQuests} {categories} {selectedQuest} {unsavedChanges} bind:filter {lang} {getQuestTitle} onSelect={(idx) => { selectedQuest = idx; selectedStage = 0; }} />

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
                  <div class="text-[11px] text-yellow-300/80 flex items-start gap-1.5"><span class="shrink-0 mt-[5px] w-1.5 h-1.5 rounded-full {issue.severity === "error" ? "bg-red-400" : "bg-amber-400"}"></span><span class="font-mono">{issue.text}</span></div>
                {/each}
              </div>
            {/if}

            <QuestMetaFields quest={currentQuest.data} {hasStages} {allQuestIds} {entityCodes} {localizationData} {lang} onUpdate={updateMeta} onConvertToStaged={convertToStaged} onCreateLangKey={handleCreateLangKey} />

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
                          <QuestCodeObjectiveCard obj={obj} type={"kill"} {lang} {modPath} {entityCodes} onchange={markChanged} onremove={() => { currentStage.killObjectives?.splice(idx, 1); markChanged(); }} />
                        {/each}
                      </div>
                    {/if}

                    <!-- Stage Gather Objectives -->
                    <div class="space-y-1.5">
                      <div class="flex items-center gap-2"><span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("quests.gatherObj", lang)}</span><button onclick={() => addGatherObj(currentStage)} class="text-[10px] text-zinc-600 hover:text-emerald-400">+add</button></div>
                      {#each currentStage.gatherObjectives || [] as obj, idx}
                        <QuestCodeObjectiveCard obj={obj} type={"gather"} {lang} {modPath} {entityCodes} onchange={markChanged} onremove={() => { currentStage.gatherObjectives?.splice(idx, 1); markChanged(); }} />
                      {/each}
                    </div>

                    <!-- Stage Action Objectives -->
                    <div class="space-y-1.5">
                      <div class="flex items-center gap-2">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("quests.actionObj", lang)}</span>
                        <select onchange={(e) => { const v = (e.target as HTMLSelectElement).value; if (v) { addActionObj(v, currentStage); (e.target as HTMLSelectElement).value = ""; } }} class="text-[10px] bg-zinc-800 border border-zinc-700 text-zinc-400 rounded px-1.5 py-0.5"><option value="">+add</option>{#each QUEST_OBJECTIVE_CODES as c}<option value={c}>{QUEST_OBJECTIVES[c]?.[lang] || QUEST_OBJECTIVES[c]?.["en"] || c}</option>{/each}</select>
                      </div>
                      {#each currentStage.actionObjectives || [] as obj, idx}
                        <QuestObjectiveCard obj={obj} {lang} {modPath} objectiveIds={questObjectiveIds} onchange={markChanged} onremove={() => { currentStage.actionObjectives?.splice(idx, 1); markChanged(); }} />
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
                          <QuestCodeObjectiveCard obj={obj} type={field === "blockBreakObjectives" ? "break" : field === "blockPlaceObjectives" ? "place" : "interact"} {lang} {modPath} {entityCodes} onchange={markChanged} onremove={() => { currentStage![field]?.splice(idx, 1); markChanged(); }} />
                        {/each}
                      </div>
                    {/each}

                    <div class="space-y-1.5">
                      <div class="flex items-center gap-2">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("quest.customObjectives", lang)}</span>
                        <button onclick={() => addObjectiveList("customObjectives", currentStage!)} class="text-[10px] text-zinc-600 hover:text-emerald-400">+add</button>
                      </div>
                      {#each (currentStage.customObjectives ?? []) as obj, idx}
                        <QuestCustomObjectiveCard obj={obj} onchange={markChanged} onremove={() => { currentStage!.customObjectives?.splice(idx, 1); markChanged(); }} />
                      {/each}
                    </div>

                    <!-- Stage Complete Actions -->
                    <div class="space-y-1.5">
                      <div class="flex items-center gap-2">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("quests.onStageComplete", lang)}</span>
                        <select onchange={(e) => { const v = (e.target as HTMLSelectElement).value; if (v) { addStageAction(v); (e.target as HTMLSelectElement).value = ""; } }} class="text-[10px] bg-zinc-800 border border-zinc-700 text-zinc-400 rounded px-1.5 py-0.5"><option value="">+add</option>{#each QUEST_ACTION_PICKER_CODES as c}<option value={c}>{QUEST_ACTIONS[c]?.[lang] || QUEST_ACTIONS[c]?.["en"] || c}</option>{/each}</select>
                      </div>
                      {#each currentStage.onStageCompleteActions || [] as action, idx}
                        <QuestActionCard action={action} color="#a78bfa" {lang} {modPath} {entityCodes} objectiveIds={questObjectiveIds} onchange={markChanged} onremove={() => { currentStage.onStageCompleteActions?.splice(idx, 1); markChanged(); }} />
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
                  <div class="p-3 space-y-1.5 border-x border-b border-zinc-800 rounded-b-lg">{#each currentQuest.data.killObjectives as obj, idx}<QuestCodeObjectiveCard obj={obj} type={"kill"} {lang} {modPath} {entityCodes} onchange={markChanged} onremove={() => { currentQuest.data.killObjectives?.splice(idx, 1); markChanged(); }} />{/each}</div>
                {/if}
              </div>

              <div class="rounded-lg overflow-hidden border border-zinc-800">
                {@render sectionHeader("gatherObj", Gift, t("quests.gatherObj", lang), currentQuest.data.gatherObjectives?.length ?? 0, () => addGatherObj())}
                {#if expandedSections.has("gatherObj") && currentQuest.data.gatherObjectives?.length}
                  <div class="p-3 space-y-1.5 border-x border-b border-zinc-800 rounded-b-lg">{#each currentQuest.data.gatherObjectives as obj, idx}<QuestCodeObjectiveCard obj={obj} type={"gather"} {lang} {modPath} {entityCodes} onchange={markChanged} onremove={() => { currentQuest.data.gatherObjectives?.splice(idx, 1); markChanged(); }} />{/each}</div>
                {/if}
              </div>

              <div class="rounded-lg overflow-hidden border border-zinc-800">
                {@render sectionHeader("actionObj", Target, t("quests.actionObj", lang), currentQuest.data.actionObjectives?.length ?? 0, undefined, (type) => addActionObj(type))}
                {#if expandedSections.has("actionObj") && currentQuest.data.actionObjectives?.length}
                  <div class="p-3 space-y-2 border-x border-b border-zinc-800 rounded-b-lg">{#each currentQuest.data.actionObjectives as obj, idx}<QuestObjectiveCard obj={obj} {lang} {modPath} objectiveIds={questObjectiveIds} onchange={markChanged} onremove={() => { currentQuest.data.actionObjectives?.splice(idx, 1); markChanged(); }} />{/each}</div>
                {/if}
              </div>

              <div class="rounded-lg overflow-hidden border border-zinc-800">
                {@render sectionHeader("blockBreak", Zap, t("quest.breakBlocks", lang), currentQuest.data.blockBreakObjectives?.length ?? 0, () => addObjectiveList("blockBreakObjectives"))}
                {#if expandedSections.has("blockBreak") && currentQuest.data.blockBreakObjectives?.length}
                  <div class="p-3 space-y-1.5 border-x border-b border-zinc-800 rounded-b-lg">{#each currentQuest.data.blockBreakObjectives as obj, idx}<QuestCodeObjectiveCard obj={obj} type={"break"} {lang} {modPath} {entityCodes} onchange={markChanged} onremove={() => { currentQuest.data.blockBreakObjectives?.splice(idx, 1); markChanged(); }} />{/each}</div>
                {/if}
              </div>

              <div class="rounded-lg overflow-hidden border border-zinc-800">
                {@render sectionHeader("blockPlace", Zap, t("quest.placeBlocks", lang), currentQuest.data.blockPlaceObjectives?.length ?? 0, () => addObjectiveList("blockPlaceObjectives"))}
                {#if expandedSections.has("blockPlace") && currentQuest.data.blockPlaceObjectives?.length}
                  <div class="p-3 space-y-1.5 border-x border-b border-zinc-800 rounded-b-lg">{#each currentQuest.data.blockPlaceObjectives as obj, idx}<QuestCodeObjectiveCard obj={obj} type={"place"} {lang} {modPath} {entityCodes} onchange={markChanged} onremove={() => { currentQuest.data.blockPlaceObjectives?.splice(idx, 1); markChanged(); }} />{/each}</div>
                {/if}
              </div>

              <div class="rounded-lg overflow-hidden border border-zinc-800">
                {@render sectionHeader("interact", Zap, t("quest.interactObjectives", lang), currentQuest.data.interactObjectives?.length ?? 0, () => addObjectiveList("interactObjectives"))}
                {#if expandedSections.has("interact") && currentQuest.data.interactObjectives?.length}
                  <div class="p-3 space-y-1.5 border-x border-b border-zinc-800 rounded-b-lg">{#each currentQuest.data.interactObjectives as obj, idx}<QuestCodeObjectiveCard obj={obj} type={"interact"} {lang} {modPath} {entityCodes} onchange={markChanged} onremove={() => { currentQuest.data.interactObjectives?.splice(idx, 1); markChanged(); }} />{/each}</div>
                {/if}
              </div>

              <div class="rounded-lg overflow-hidden border border-zinc-800">
                {@render sectionHeader("customObj", Zap, t("quest.customObjectives", lang), currentQuest.data.customObjectives?.length ?? 0, () => addObjectiveList("customObjectives"))}
                {#if expandedSections.has("customObj") && currentQuest.data.customObjectives?.length}
                  <div class="p-3 space-y-1.5 border-x border-b border-zinc-800 rounded-b-lg">{#each currentQuest.data.customObjectives as obj, idx}<QuestCustomObjectiveCard obj={obj} onchange={markChanged} onremove={() => { currentQuest.data.customObjectives?.splice(idx, 1); markChanged(); }} />{/each}</div>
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
                <div class="p-3 space-y-2 border-x border-b border-zinc-800 rounded-b-lg">{#each currentQuest.data.actionRewards as action, idx}<QuestActionCard action={action} color="#34d399" {lang} {modPath} {entityCodes} objectiveIds={questObjectiveIds} onchange={markChanged} onremove={() => { currentQuest.data.actionRewards?.splice(idx, 1); markChanged(); }} />{/each}</div>
              {/if}
            </div>

            <!-- On Accepted -->
            <div class="rounded-lg overflow-hidden border border-zinc-800">
              {@render actionSectionHeader("onAccepted", Play, t("quests.onAccepted", lang), currentQuest.data.onAcceptedActions?.length ?? 0, (type) => addAction(type, "onAcceptedActions"), "#f59e0b")}
              {#if expandedSections.has("onAccepted") && currentQuest.data.onAcceptedActions?.length}
                <div class="p-3 space-y-2 border-x border-b border-zinc-800 rounded-b-lg">{#each currentQuest.data.onAcceptedActions as action, idx}<QuestActionCard action={action} color="#f59e0b" {lang} {modPath} {entityCodes} objectiveIds={questObjectiveIds} onchange={markChanged} onremove={() => { currentQuest.data.onAcceptedActions?.splice(idx, 1); markChanged(); }} />{/each}</div>
              {/if}
            </div>

            <!-- Reputation Requirements -->
            <div class="rounded-lg overflow-hidden border border-zinc-800">
              {@render sectionHeader("repReq", Shield, t("quest.reputationRequirements", lang), currentQuest.data.reputationRequirements?.length ?? 0, addReputationRequirement)}
              {#if expandedSections.has("repReq") && currentQuest.data.reputationRequirements?.length}
                <div class="p-3 space-y-1.5 border-x border-b border-zinc-800 rounded-b-lg">
                  {#each currentQuest.data.reputationRequirements as req, idx}
                    <div class="flex items-center gap-2 bg-zinc-950 border border-zinc-800 rounded-md p-2">
                      <select value={req.scope ?? ""} onchange={(e) => { req.scope = (e.target as HTMLSelectElement).value; markChanged(); }} class="w-28 text-xs font-mono px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded text-zinc-300">
                        <option value="">scope…</option>
                        {#each ["npc", "faction"] as sc}<option value={sc}>{sc}</option>{/each}
                        {#if req.scope && !["npc", "faction"].includes(req.scope)}<option value={req.scope}>{req.scope} (custom)</option>{/if}
                      </select>
                      <div class="flex-1"><AutocompleteInput value={req.id ?? ""} suggestions={packIds.reputation} placeholder="id" className="text-xs font-mono px-1.5 py-0.5 bg-zinc-900 border border-zinc-800 rounded" onchange={(v) => { req.id = v; markChanged(); }} /></div>
                      <input type="number" value={req.minValue} onchange={(e) => { const n = parseInt((e.target as HTMLInputElement).value); if (!isNaN(n)) req.minValue = n; markChanged(); }} class="w-16 text-xs text-center" title="minValue" />
                      <div class="w-48"><LangKeySelect value={req.rankLangKey ?? ""} {lang} {localizationData} placeholder="rankLangKey" className="!py-0.5" onchange={(v) => { req.rankLangKey = v; markChanged(); }} /></div>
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
