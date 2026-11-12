<script lang="ts">
  import { RefreshCw, Save, Plus, X, AlertCircle, Map, Trash2, TrendingUp, Swords } from "@lucide/svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { saveJsonFile, api } from "../lib/fileService";
  import { recordChange, seedSnapshot, markSaved, snapshotFor, onEditorHistory } from "../lib/dirtyStore";
  import { t, type Lang } from "../lib/i18n";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import LangKeySelect from "./LangKeySelect.svelte";
  import BoolToggle from "./BoolToggle.svelte";

  interface Props { modPath: string; lang: Lang; forceTab?: "questland" | "progression"; }
  let { modPath, lang, forceTab }: Props = $props();

  type Tab = "questland" | "progression" | "challenges";
  let tab = $state<Tab>(forceTab ?? "questland");
  // The progression screen also holds the encounter challenges; the full screen shows every tab.
  const tabs = $derived<Tab[]>(forceTab === "questland" ? [] : forceTab === "progression" ? ["progression", "challenges"] : ["questland", "progression", "challenges"]);
  let loading = $state(false);
  let error = $state("");
  let unsaved = $state(false);
  let saveStatus = $state("");
  let questlandConfigs = $state<{ path: string; data: any }[]>([]);
  let selectedQuestland = $state<number>(0);
  let progressionFiles = $state<{ path: string; data: any }[]>([]);
  let selectedProgression = $state(0);
  let challengeFiles = $state<{ path: string; data: any }[]>([]);
  let selectedChallenge = $state(0);
  // Folders new files go to: <first asset dir>/config/progression and /config/challenges.
  let progressionDir = $state<string | null>(null);
  let challengesDir = $state<string | null>(null);
  let localizationData = $state<Record<string, Record<string, string>>>({});

  async function load() {
    if (!modPath) return; loading = true; error = "";
    try {
      const result = await api.loadMiscConfigs(modPath);
      questlandConfigs = result.questlands.map(([path, data]: [string, any]) => ({ path, data }));
      // Load progression + localization
      const [pros, chs, loc, proSet, chSet] = await Promise.all([
        api.loadProgression(modPath).catch(() => []),
        api.loadChallenges(modPath).catch(() => []),
        api.loadLocalization(modPath).catch(() => []),
        invoke<{ new_file_dir: string | null }>("load_config_set", { modPath, name: "progression" }).catch(() => null),
        invoke<{ new_file_dir: string | null }>("load_config_set", { modPath, name: "challenges" }).catch(() => null),
      ]);
      progressionFiles = pros.map((r: any) => ({ path: r.path, data: r.data }));
      challengeFiles = chs.map((r: any) => ({ path: r.path, data: r.data }));
      progressionDir = proSet?.new_file_dir ?? null;
      challengesDir = chSet?.new_file_dir ?? null;
      if (selectedProgression >= progressionFiles.length) selectedProgression = 0;
      if (selectedChallenge >= challengeFiles.length) selectedChallenge = 0;
      const locMap: Record<string, Record<string, string>> = {};
      for (const l of loc) {
        if (!locMap[l.locale]) locMap[l.locale] = {};
        if (l.data && typeof l.data === "object") {
          for (const [k, v] of Object.entries(l.data)) {
            if (typeof v === "string") locMap[l.locale][k] = v;
          }
        }
      }
      localizationData = locMap;
      seedSnapshot(scopeKey(), snapshot());
    } catch (e: any) { error = e?.message || e; }
    loading = false;
  }

  const scopeKey = () => `${modPath}::miscconfigs`;
  const snapshot = () => ({ questlandConfigs, progressionFiles, challengeFiles });
  function markChanged() { unsaved = true; recordChange(scopeKey(), "config", "miscconfigs", snapshot()); }
  function applySnapshot(d: any) { questlandConfigs = d.questlandConfigs; progressionFiles = d.progressionFiles; challengeFiles = d.challengeFiles ?? challengeFiles; unsaved = true; }

  async function save() {
    saveStatus = "...";
    try {
      for (const ql of questlandConfigs) await saveJsonFile(ql.path, ql.data, false);
      for (const pf of progressionFiles) if (pf.path) await saveJsonFile(pf.path, pf.data, false);
      for (const cf of challengeFiles) if (cf.path) await saveJsonFile(cf.path, cf.data, false);
      markSaved(scopeKey(), snapshot());
      unsaved = false; saveStatus = t("common.saved", lang);
      setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  // QuestLand
  function addQuestlandMessage(qlIdx: number, key: string) {
    const ql = questlandConfigs[qlIdx];
    if (!ql) return;
    if (!ql.data.enterMessages) ql.data.enterMessages = {};
    ql.data.enterMessages[key || "new-zone"] = "";
    markChanged(); questlandConfigs = [...questlandConfigs];
  }
  function removeQuestlandMessage(qlIdx: number, key: string) {
    const ql = questlandConfigs[qlIdx];
    if (!ql) return;
    delete ql.data.enterMessages[key];
    markChanged(); questlandConfigs = [...questlandConfigs];
  }

  // Action string parser: "discover '{message}'; playsound sounds/x 0.5" -> [{type, args}]
  function parseActions(str: string): { type: string; args: string }[] {
    if (!str.trim()) return [];
    return str.split(";").map(s => s.trim()).filter(s => s).map(s => {
      const spaceIdx = s.indexOf(" ");
      if (spaceIdx < 0) return { type: s, args: "" };
      const type = s.slice(0, spaceIdx);
      const args = s.slice(spaceIdx + 1);
      const knownTypes = ["discover", "playsound", "addplayerattribute", "removeplayerattribute", "setplayerattribute", "startquest", "completequest"];
      return { type: knownTypes.includes(type) ? type : "custom", args: knownTypes.includes(type) ? args : s };
    });
  }

  function serializeActions(actions: { type: string; args: string }[]): string {
    return actions.map(a => a.type === "custom" ? a.args : `${a.type} ${a.args}`).join("; ");
  }

  function getActionPlaceholder(type: string): string {
    switch (type) {
      case "discover": return "'{message}' or langkey";
      case "playsound": return "sounds/effect/name 0.5";
      case "addplayerattribute": return "domain:attribute-key";
      case "removeplayerattribute": return "domain:attribute-key";
      case "setplayerattribute": return "domain:key value";
      case "startquest": return "domain:quest-id";
      case "completequest": return "domain:quest-id";
      default: return "raw action string";
    }
  }

  // QuestLand creation
  async function createNewQuestland() {
    const newQl = { allowedQuestPrefixes: [], enterAction: "", exitAction: "", defaultExitMessage: "", enterMessages: {} };
    try {
      // The backend takes questland.json or the first free questland-N.json (the framework loads every config/questland*).
      const path = await api.createQuestlandFile(modPath, questlandConfigs.length + 1, newQl);
      questlandConfigs = [...questlandConfigs, { path, data: newQl }];
      selectedQuestland = questlandConfigs.length - 1;
    } catch (e: any) {
      error = e?.message || String(e);
    }
  }

  // Deleting a region removes its file right away (with a backup), like the other editors' delete.
  async function deleteQuestland(idx: number) {
    const ql = questlandConfigs[idx];
    if (!ql) return;
    if (!confirm(t("miscconfigs.confirmDeleteFile", lang, [ql.path.split(/[\\/]/).pop() ?? ql.path]))) return;
    try {
      await api.deleteJsonFile(ql.path);
      questlandConfigs.splice(idx, 1);
      questlandConfigs = [...questlandConfigs];
      if (selectedQuestland >= questlandConfigs.length) selectedQuestland = Math.max(0, questlandConfigs.length - 1);
      seedSnapshot(scopeKey(), snapshot());
    } catch (e: any) { error = e?.message || String(e); }
  }

  // Progression: the framework picks the type by the asset path (EncounterProgressionBridge):
  // a path with "pity" holds PityDefinitions, one with "progressive" ProgressiveDefinitions, others are ignored.
  type ProgKind = "pity" | "progressive" | "ignored";
  function progKind(path: string): ProgKind {
    const p = path.replace(/\\/g, "/").toLowerCase();
    const i = p.lastIndexOf("/config/");
    const rel = i >= 0 ? p.slice(i + 8) : p;
    return rel.includes("pity") ? "pity" : rel.includes("progressive") ? "progressive" : "ignored";
  }
  const fileName = (p: string) => {
    const n = p.replace(/\\/g, "/");
    const i = n.lastIndexOf("/config/");
    return i >= 0 ? n.slice(i + 8) : n.split("/").pop() ?? n;
  };
  const progFile = $derived(progressionFiles[selectedProgression]);
  const progFileKind = $derived(progFile ? progKind(progFile.path) : "ignored");
  const hasProgFile = (name: string) => !progressionDir || progressionFiles.some((f) => f.path.replace(/\\/g, "/") === `${progressionDir}/${name}`.replace(/\\/g, "/"));

  async function createConfigFile(dir: string | null, name: string, data: any, list: "progression" | "challenges") {
    if (!dir) return;
    const path = `${dir}/${name}`;
    try {
      await api.createJsonFile(path, data);
      if (list === "progression") { progressionFiles = [...progressionFiles, { path, data }]; selectedProgression = progressionFiles.length - 1; }
      else { challengeFiles = [...challengeFiles, { path, data }]; selectedChallenge = challengeFiles.length - 1; }
      seedSnapshot(scopeKey(), snapshot());
    } catch (e: any) { error = e?.message || String(e); }
  }

  function progDefs(): any[] {
    if (!progFile) return [];
    if (!Array.isArray(progFile.data.definitions)) progFile.data.definitions = [];
    return progFile.data.definitions;
  }
  function touchProg() { markChanged(); progressionFiles = [...progressionFiles]; }
  function addProgressionDef() {
    if (!progFile || progFileKind === "ignored") return;
    // C# defaults: ProgressiveDefinition stepSize 5, maxSteps 10, formula linear; PityDefinition rules [].
    progDefs().push(progFileKind === "pity"
      ? { definitionId: "domain:new", rules: [] }
      : { definitionId: "domain:new", stepSize: 5, maxSteps: 10, formula: "linear", bonusesPerStep: {} });
    touchProg();
  }
  function removeProgressionDef(idx: number) { progDefs().splice(idx, 1); touchProg(); }
  function addBonus(def: any) {
    const key = prompt(t("miscconfigs.bonusKeyPrompt", lang));
    if (!key) return;
    if (!def.bonusesPerStep) def.bonusesPerStep = {};
    def.bonusesPerStep[key] = 1.0;
    touchProg();
  }
  function removeBonus(def: any, key: string) { delete def.bonusesPerStep[key]; touchProg(); }
  function addPityRule(def: any) {
    if (!Array.isArray(def.rules)) def.rules = [];
    const last = def.rules[def.rules.length - 1];
    def.rules.push({ qualityTierIndex: last ? (last.qualityTierIndex ?? 0) + 1 : 3, opensUntilGuarantee: 10 });
    touchProg();
  }

  // Challenges: config/challenges* = { definitions: ChallengeDefinition[] } (EncounterChallengeAttributeStore).
  const CHALLENGE_KEYS = ["deathless", "lowgear", "nofood", "nopotions", "speedkill", "solo", "perfectdodge", "noshield", "lowmaxhp", "underhp", "minimalhits", "enragebeat"];
  // Per-key parameters of ChallengeDefinition with their C# defaults.
  const CHALLENGE_PARAMS: { field: string; kind: "int" | "float" | "string" | "list" | "bool"; def: any; keys: string[] }[] = [
    { field: "maxArmorTier", kind: "int", def: 0, keys: ["lowgear"] },
    { field: "timeLimitMinutes", kind: "float", def: 0, keys: ["speedkill"] },
    { field: "abilityCode", kind: "string", def: "", keys: ["perfectdodge"] },
    { field: "potionPatterns", kind: "list", def: [], keys: ["nopotions"] },
    { field: "potionAttributeSuffixes", kind: "list", def: [], keys: ["nopotions"] },
    { field: "failOnPreexistingPotions", kind: "bool", def: true, keys: ["nopotions"] },
    { field: "soloDamageSharePercent", kind: "float", def: 100, keys: ["solo"] },
    { field: "maxHpThreshold", kind: "float", def: 0, keys: ["lowmaxhp"] },
    { field: "hpThreshold", kind: "float", def: 0, keys: ["underhp"] },
    { field: "maxHits", kind: "int", def: 0, keys: ["minimalhits"] },
  ];
  let showAllParams = $state(false);
  const challengeFile = $derived(challengeFiles[selectedChallenge]);
  function challengeDefs(): any[] {
    if (!challengeFile) return [];
    if (!Array.isArray(challengeFile.data.definitions)) challengeFile.data.definitions = [];
    return challengeFile.data.definitions;
  }
  function touchChallenges() { markChanged(); challengeFiles = [...challengeFiles]; }
  // Legacy aliases of the C# model: type = challengeKey, thresholdMinutes = timeLimitMinutes.
  const chKey = (d: any) => d.challengeKey ?? d.type ?? "";
  function setChField(d: any, field: string, value: any) {
    if (field === "challengeKey") delete d.type;
    if (field === "timeLimitMinutes") delete d.thresholdMinutes;
    d[field] = value;
    touchChallenges();
  }
  const chValue = (d: any, p: { field: string; def: any }) => p.field === "timeLimitMinutes" ? (d.timeLimitMinutes ?? d.thresholdMinutes ?? p.def) : (d[p.field] ?? p.def);
  function addChallengeDef() {
    if (!challengeFile) return;
    challengeDefs().push({ challengeKey: "deathless", displayNameKey: "", descriptionKey: "", reputationMultiplier: 1.0, bonusShards: 0 });
    touchChallenges();
  }
  function removeChallengeDef(idx: number) { challengeDefs().splice(idx, 1); touchChallenges(); }
  // Only the key list is refreshed: a full reload would drop unsaved edits.
  function createLangKey(k: string) {
    api.addLocalizationKey(modPath, k, "").then(() => {
      const next = { ...localizationData };
      for (const loc of Object.keys(next).length ? Object.keys(next) : [lang]) next[loc] = { ...(next[loc] ?? {}), [k]: next[loc]?.[k] ?? "" };
      localizationData = next;
    }).catch((e: any) => { error = e?.message || String(e); });
  }

  $effect(() => { if (modPath) load(); });
  $effect(() => onEditorSave(save));
  $effect(() => onEditorHistory((entry, dir) => {
    const data = snapshotFor(entry, dir, scopeKey());
    if (data == null) return;
    applySnapshot(data);
  }));
</script>

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100">{tab === "questland" ? t("sidebar.regions", lang) : tab === "challenges" ? t("progression.challenges", lang) : t("miscconfigs.progress", lang)}</h2>
    {#if tabs.length > 1}
      <div class="flex items-center gap-0.5 bg-zinc-900 border border-zinc-800 rounded-md p-0.5 ml-3">
        {#if tabs.includes("questland")}<button onclick={() => tab = "questland"} class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'questland' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><Map size={12} />QuestLand</button>{/if}
        <button onclick={() => tab = "progression"} class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'progression' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><TrendingUp size={12} />{t("miscconfigs.progress", lang)}</button>
        <button onclick={() => tab = "challenges"} class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'challenges' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><Swords size={12} />{t("progression.challenges", lang)}</button>
      </div>
    {/if}
    <div class="ml-auto flex items-center gap-2">
      <button onclick={load} disabled={loading} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if unsaved}<button onclick={save} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{t("common.save", lang)}</button>{/if}
    </div>
  </div>
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  <div class="flex-1 overflow-y-auto p-6">

    <!-- QUESTLAND -->
    {#if tab === "questland"}
      <div class="max-w-3xl space-y-4">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-semibold text-zinc-100 flex items-center gap-2"><Map size={18} class="text-emerald-400" />Quest Lands ({questlandConfigs.length})</h3>
          <button onclick={createNewQuestland} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {t("miscconfigs.newRegion", lang)}</button>
        </div>

        {#if questlandConfigs.length > 1}
          <div class="flex gap-1 flex-wrap">
            {#each questlandConfigs as ql, idx}
              <button onclick={() => selectedQuestland = idx} class="px-3 py-1.5 rounded-md text-xs font-medium transition-colors {selectedQuestland === idx ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200'}">
                {ql.path.split(/[\\/]/).pop()?.replace(".json", "") || `Region ${idx + 1}`}
              </button>
            {/each}
          </div>
        {/if}

        {#if questlandConfigs.length > 0}
          {@const ql = questlandConfigs[selectedQuestland]}
          {#if ql}
            <div class="border border-zinc-800 rounded-lg p-4 space-y-4">
              <div class="flex items-center justify-between">
                <span class="text-xs font-mono text-zinc-500">{ql.path.split(/[\\/]/).pop()}</span>
                <button onclick={() => deleteQuestland(selectedQuestland)} class="text-xs text-zinc-600 hover:text-red-400 flex items-center gap-1"><Trash2 size={12} />{t("miscconfigs.delete", lang)}</button>
              </div>

              <div>
                <span class="text-[10px] text-zinc-500 uppercase block mb-1">Allowed Quest Prefixes</span>
                <div class="flex flex-wrap gap-1.5">
                  {#each ql.data.allowedQuestPrefixes || [] as prefix, idx}
                    <div class="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded px-2 py-1">
                      <input type="text" value={prefix} onchange={(e) => { ql.data.allowedQuestPrefixes[idx] = (e.target as HTMLInputElement).value; markChanged(); }} class="w-24 text-xs font-mono bg-transparent border-none p-0 focus:ring-0" />
                      <button onclick={() => { ql.data.allowedQuestPrefixes.splice(idx, 1); markChanged(); questlandConfigs = [...questlandConfigs]; }} class="text-zinc-600 hover:text-red-400"><X size={10} /></button>
                    </div>
                  {/each}
                  <button onclick={() => { if (!ql.data.allowedQuestPrefixes) ql.data.allowedQuestPrefixes = []; ql.data.allowedQuestPrefixes.push("prefix"); markChanged(); questlandConfigs = [...questlandConfigs]; }} class="text-[10px] text-emerald-400 border border-dashed border-emerald-500/30 rounded px-2 py-1 hover:bg-emerald-500/10">+ add</button>
                </div>
              </div>

              <div><span class="text-[10px] text-zinc-500 uppercase block mb-1">Enter Actions</span>
                <div class="space-y-1.5 mb-2">
                  {#each parseActions(ql.data.enterAction || "") as action, aIdx}
                    <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5">
                      <select value={action.type} onchange={(e) => { const acts = parseActions(ql.data.enterAction || ""); acts[aIdx].type = (e.target as HTMLSelectElement).value; ql.data.enterAction = serializeActions(acts); markChanged(); questlandConfigs = [...questlandConfigs]; }} class="text-xs bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5 text-zinc-300 w-36">
                        <option value="discover">discover</option><option value="playsound">playsound</option><option value="addplayerattribute">addplayerattribute</option><option value="removeplayerattribute">removeplayerattribute</option><option value="setplayerattribute">setplayerattribute</option><option value="startquest">startquest</option><option value="completequest">completequest</option><option value="custom">custom</option>
                      </select>
                      <input type="text" value={action.args} onchange={(e) => { const acts = parseActions(ql.data.enterAction || ""); acts[aIdx].args = (e.target as HTMLInputElement).value; ql.data.enterAction = serializeActions(acts); markChanged(); questlandConfigs = [...questlandConfigs]; }} class="flex-1 text-xs font-mono" placeholder={getActionPlaceholder(action.type)} />
                      <button onclick={() => { const acts = parseActions(ql.data.enterAction || ""); acts.splice(aIdx, 1); ql.data.enterAction = serializeActions(acts); markChanged(); questlandConfigs = [...questlandConfigs]; }} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                    </div>
                  {/each}
                </div>
                <button onclick={() => { ql.data.enterAction = (ql.data.enterAction || "") + (ql.data.enterAction ? "; " : "") + "discover '{message}'"; markChanged(); questlandConfigs = [...questlandConfigs]; }} class="text-[10px] text-emerald-400 border border-dashed border-emerald-500/30 rounded px-2 py-1 hover:bg-emerald-500/10">+ add action</button>
              </div>

              <div><span class="text-[10px] text-zinc-500 uppercase block mb-1">Exit Actions</span>
                <div class="space-y-1.5 mb-2">
                  {#each parseActions(ql.data.exitAction || "") as action, aIdx}
                    <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5">
                      <select value={action.type} onchange={(e) => { const acts = parseActions(ql.data.exitAction || ""); acts[aIdx].type = (e.target as HTMLSelectElement).value; ql.data.exitAction = serializeActions(acts); markChanged(); questlandConfigs = [...questlandConfigs]; }} class="text-xs bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5 text-zinc-300 w-36">
                        <option value="discover">discover</option><option value="playsound">playsound</option><option value="addplayerattribute">addplayerattribute</option><option value="removeplayerattribute">removeplayerattribute</option><option value="setplayerattribute">setplayerattribute</option><option value="startquest">startquest</option><option value="completequest">completequest</option><option value="custom">custom</option>
                      </select>
                      <input type="text" value={action.args} onchange={(e) => { const acts = parseActions(ql.data.exitAction || ""); acts[aIdx].args = (e.target as HTMLInputElement).value; ql.data.exitAction = serializeActions(acts); markChanged(); questlandConfigs = [...questlandConfigs]; }} class="flex-1 text-xs font-mono" placeholder={getActionPlaceholder(action.type)} />
                      <button onclick={() => { const acts = parseActions(ql.data.exitAction || ""); acts.splice(aIdx, 1); ql.data.exitAction = serializeActions(acts); markChanged(); questlandConfigs = [...questlandConfigs]; }} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                    </div>
                  {/each}
                </div>
                <button onclick={() => { ql.data.exitAction = (ql.data.exitAction || "") + (ql.data.exitAction ? "; " : "") + "discover '{message}'"; markChanged(); questlandConfigs = [...questlandConfigs]; }} class="text-[10px] text-emerald-400 border border-dashed border-emerald-500/30 rounded px-2 py-1 hover:bg-emerald-500/10">+ add action</button>
              </div>

              <div><span class="text-[10px] text-zinc-500 uppercase block mb-1">Default Exit Message</span><input type="text" value={ql.data.defaultExitMessage || ""} onchange={(e) => { ql.data.defaultExitMessage = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs" placeholder="lang:key or text" /></div>

              <div>
                <div class="flex items-center justify-between mb-1.5">
                  <span class="text-[10px] text-zinc-500 uppercase">Enter Messages</span>
                  <button onclick={() => addQuestlandMessage(selectedQuestland, "")} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add zone</button>
                </div>
                <div class="space-y-1.5">
                  {#each Object.entries(ql.data.enterMessages || {}) as [zone, msg]}
                    <div class="flex items-center gap-2">
                      <input type="text" value={zone} onchange={(e) => { const newKey = (e.target as HTMLInputElement).value; const val = ql.data.enterMessages[zone]; delete ql.data.enterMessages[zone]; ql.data.enterMessages[newKey] = val; markChanged(); questlandConfigs = [...questlandConfigs]; }} class="w-32 text-xs font-mono" placeholder="zone-id" />
                      <span class="text-zinc-600 text-[10px]">=</span>
                      <input type="text" value={msg} onchange={(e) => { ql.data.enterMessages[zone] = (e.target as HTMLInputElement).value; markChanged(); }} class="flex-1 text-xs" placeholder="Enter message key" />
                      <button onclick={() => removeQuestlandMessage(selectedQuestland, zone)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                    </div>
                  {/each}
                </div>
              </div>
            </div>
          {/if}
        {:else}
          <p class="text-sm text-zinc-500">{t("miscconfigs.noQuestlandConfigsCreateYour", lang)}</p>
        {/if}
      </div>

    <!-- PROGRESSION -->
    {:else if tab === "progression"}
      <div class="max-w-4xl space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-base font-semibold text-zinc-100 flex items-center gap-2"><TrendingUp size={18} class="text-emerald-400" />{t("miscconfigs.progressionDefinitions", lang)}</h3>
          <div class="flex items-center gap-1.5">
            {#if progressionDir && !hasProgFile("progressive.json")}<button onclick={() => createConfigFile(progressionDir, "progressive.json", { definitions: [] }, "progression")} class="flex items-center gap-1 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-2.5 py-1 rounded text-xs font-mono"><Plus size={12} />progressive.json</button>{/if}
            {#if progressionDir && !hasProgFile("pity.json")}<button onclick={() => createConfigFile(progressionDir, "pity.json", { definitions: [] }, "progression")} class="flex items-center gap-1 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-2.5 py-1 rounded text-xs font-mono"><Plus size={12} />pity.json</button>{/if}
          </div>
        </div>
        <p class="text-[11px] text-zinc-500 leading-relaxed">{t("miscconfigs.progressionFileHint", lang)}</p>

        {#if progressionFiles.length > 0}
          <div class="flex gap-1 flex-wrap">
            {#each progressionFiles as pf, idx}
              <button onclick={() => selectedProgression = idx} title={pf.path} class="px-2.5 py-1 rounded-md text-xs font-mono transition-colors {selectedProgression === idx ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200'}">
                {fileName(pf.path)} <span class="text-[10px] opacity-70">· {t(`miscconfigs.progKind.${progKind(pf.path)}`, lang)}</span>
              </button>
            {/each}
          </div>
        {/if}

        {#if progFile}
          {#if progFileKind === "ignored"}
            <div class="flex items-start gap-2 bg-amber-500/10 border border-amber-500/30 rounded-md p-3 text-xs text-amber-300"><AlertCircle size={14} class="shrink-0 mt-0.5" /><span>{t("miscconfigs.progressionIgnored", lang)}</span></div>
          {:else}
            <div class="flex justify-end">
              <button onclick={addProgressionDef} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {t("common.add", lang)}</button>
            </div>
            {#each progDefs() as def, idx}
              <div class="border border-zinc-800 rounded-lg p-4 space-y-3">
                <div class="flex items-center justify-between">
                  <span class="font-mono text-sm text-emerald-400 font-semibold">{def.definitionId}</span>
                  <button onclick={() => removeProgressionDef(idx)} class="text-zinc-500 hover:text-red-400"><Trash2 size={13} /></button>
                </div>
                {#if progFileKind === "progressive"}
                  <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Definition ID</span><input type="text" value={def.definitionId ?? ""} onchange={(e) => { def.definitionId = (e.target as HTMLInputElement).value; touchProg(); }} class="w-full text-xs font-mono" /></div>
                    <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5" title={t("miscconfigs.stepSizeHint", lang)}>Step Size</span><input type="number" min="1" value={def.stepSize ?? 5} onchange={(e) => { def.stepSize = Math.max(1, parseInt((e.target as HTMLInputElement).value) || 5); touchProg(); }} class="w-full text-xs" /></div>
                    <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Max Steps</span><input type="number" min="1" value={def.maxSteps ?? 10} onchange={(e) => { def.maxSteps = Math.max(1, parseInt((e.target as HTMLInputElement).value) || 10); touchProg(); }} class="w-full text-xs" /></div>
                    <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Formula</span><select value={def.formula || "linear"} onchange={(e) => { def.formula = (e.target as HTMLSelectElement).value; touchProg(); }} class="w-full text-xs bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-300"><option value="linear">linear</option><option value="exponential">exponential</option><option value="logarithmic">logarithmic</option></select></div>
                  </div>
                  <div>
                    <div class="flex items-center justify-between mb-1"><span class="text-[10px] text-zinc-500 uppercase">Bonuses Per Step</span><button onclick={() => addBonus(def)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
                    <div class="flex flex-wrap gap-1.5">
                      {#each Object.entries(def.bonusesPerStep || {}) as [key, val]}
                        <div class="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded px-2 py-1">
                          <span class="text-[10px] text-zinc-400">{key}:</span>
                          <input type="number" step="0.1" value={val as number} onchange={(e) => { def.bonusesPerStep[key] = parseFloat((e.target as HTMLInputElement).value) || 0; touchProg(); }} class="w-12 text-xs text-center bg-transparent border-none p-0" />
                          <button onclick={() => removeBonus(def, key)} class="text-zinc-600 hover:text-red-400"><X size={10} /></button>
                        </div>
                      {/each}
                    </div>
                  </div>
                {:else}
                  <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Definition ID</span><input type="text" value={def.definitionId ?? ""} onchange={(e) => { def.definitionId = (e.target as HTMLInputElement).value; touchProg(); }} class="w-full text-xs font-mono" /></div>
                  <div>
                    <div class="flex items-center justify-between mb-1"><span class="text-[10px] text-zinc-500 uppercase" title={t("miscconfigs.pityRulesHint", lang)}>Rules</span><button onclick={() => addPityRule(def)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
                    <div class="space-y-1.5">
                      {#each def.rules || [] as rule, rIdx}
                        <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5">
                          <span class="text-[10px] text-zinc-500" title={t("miscconfigs.pityTierHint", lang)}>Tier</span>
                          <input type="number" min="0" value={rule.qualityTierIndex ?? 0} onchange={(e) => { rule.qualityTierIndex = parseInt((e.target as HTMLInputElement).value) || 0; touchProg(); }} class="w-14 text-xs" />
                          <span class="text-[10px] text-zinc-500" title={t("miscconfigs.pityOpensHint", lang)}>Opens</span>
                          <input type="number" min="0" value={rule.opensUntilGuarantee ?? 0} onchange={(e) => { rule.opensUntilGuarantee = parseInt((e.target as HTMLInputElement).value) || 0; touchProg(); }} class="w-16 text-xs" />
                          <div class="flex-1 min-w-0"><LangKeySelect value={rule.displayNameKey || ""} {lang} {localizationData} placeholder="displayNameKey" onchange={(v) => { if (v) rule.displayNameKey = v; else delete rule.displayNameKey; touchProg(); }} oncreatekey={createLangKey} /></div>
                          <button onclick={() => { def.rules.splice(rIdx, 1); touchProg(); }} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                        </div>
                      {/each}
                    </div>
                  </div>
                {/if}
              </div>
            {/each}
          {/if}
        {:else}
          <div class="text-sm text-zinc-500 italic">{t("miscconfigs.noProgressionFilesFound", lang)}</div>
        {/if}
      </div>

    <!-- CHALLENGES -->
    {:else if tab === "challenges"}
      <div class="max-w-4xl space-y-3">
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-base font-semibold text-zinc-100 flex items-center gap-2"><Swords size={18} class="text-emerald-400" />{t("progression.challenges", lang)}</h3>
          <div class="flex items-center gap-1.5">
            <label class="flex items-center gap-1.5 text-[11px] text-zinc-400"><BoolToggle value={showAllParams} onchange={(v) => showAllParams = v} />{t("miscconfigs.showAllParams", lang)}</label>
            {#if challengesDir && challengeFiles.length === 0}<button onclick={() => createConfigFile(challengesDir, "challenges.json", { definitions: [] }, "challenges")} class="flex items-center gap-1 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-2.5 py-1 rounded text-xs font-mono"><Plus size={12} />challenges.json</button>{/if}
            {#if challengeFile}<button onclick={addChallengeDef} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {t("common.add", lang)}</button>{/if}
          </div>
        </div>
        <p class="text-[11px] text-zinc-500 leading-relaxed">{t("miscconfigs.challengesHint", lang)}</p>

        {#if challengeFiles.length > 1}
          <div class="flex gap-1 flex-wrap">
            {#each challengeFiles as cf, idx}
              <button onclick={() => selectedChallenge = idx} title={cf.path} class="px-2.5 py-1 rounded-md text-xs font-mono transition-colors {selectedChallenge === idx ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200'}">{fileName(cf.path)}</button>
            {/each}
          </div>
        {/if}

        {#if challengeFile}
          <datalist id="challenge-keys">{#each CHALLENGE_KEYS as k}<option value={k}></option>{/each}</datalist>
          {#each challengeDefs() as def, idx}
            <div class="border border-zinc-800 rounded-lg p-4 space-y-3">
              <div class="flex items-center justify-between">
                <span class="font-mono text-sm text-emerald-400 font-semibold">{chKey(def) || "?"}</span>
                <button onclick={() => removeChallengeDef(idx)} class="text-zinc-500 hover:text-red-400"><Trash2 size={13} /></button>
              </div>
              <div class="grid grid-cols-1 lg:grid-cols-3 gap-3">
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Challenge Key</span><input type="text" list="challenge-keys" value={chKey(def)} onchange={(e) => setChField(def, "challengeKey", (e.target as HTMLInputElement).value.trim())} class="w-full text-xs font-mono" /></div>
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Display Name Key</span><LangKeySelect value={def.displayNameKey || ""} {lang} {localizationData} onchange={(v) => setChField(def, "displayNameKey", v)} oncreatekey={createLangKey} /></div>
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Description Key</span><LangKeySelect value={def.descriptionKey || ""} {lang} {localizationData} onchange={(v) => setChField(def, "descriptionKey", v)} oncreatekey={createLangKey} /></div>
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5" title={t("miscconfigs.repMultHint", lang)}>Reputation Multiplier</span><input type="number" step="0.1" value={def.reputationMultiplier ?? 1} onchange={(e) => setChField(def, "reputationMultiplier", parseFloat((e.target as HTMLInputElement).value) || 0)} class="w-full text-xs" /></div>
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5" title={t("miscconfigs.bonusShardsHint", lang)}>Bonus Shards</span><input type="number" min="0" value={def.bonusShards ?? 0} onchange={(e) => setChField(def, "bonusShards", parseInt((e.target as HTMLInputElement).value) || 0)} class="w-full text-xs" /></div>
              </div>
              {#if CHALLENGE_PARAMS.some((p) => showAllParams || p.keys.includes(chKey(def)) || def[p.field] !== undefined)}
                <div class="grid grid-cols-1 lg:grid-cols-3 gap-3 pt-2 border-t border-zinc-800/60">
                  {#each CHALLENGE_PARAMS.filter((p) => showAllParams || p.keys.includes(chKey(def)) || def[p.field] !== undefined || (p.field === "timeLimitMinutes" && def.thresholdMinutes !== undefined)) as p}
                    <div class={p.kind === "list" ? "lg:col-span-3" : ""}>
                      <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">{p.field} <span class="normal-case text-zinc-600">({p.keys.join(", ")})</span></span>
                      {#if p.kind === "bool"}
                        <BoolToggle value={chValue(def, p)} onchange={(v) => setChField(def, p.field, v)} />
                      {:else if p.kind === "list"}
                        <input type="text" value={(chValue(def, p) || []).join(", ")} onchange={(e) => { const v = (e.target as HTMLInputElement).value.split(",").map((x) => x.trim()).filter((x) => x); setChField(def, p.field, v); }} class="w-full text-xs font-mono" placeholder="a, b*, c" />
                      {:else if p.kind === "string"}
                        <input type="text" value={chValue(def, p)} onchange={(e) => setChField(def, p.field, (e.target as HTMLInputElement).value)} class="w-full text-xs font-mono" />
                      {:else}
                        <input type="number" step={p.kind === "float" ? "0.1" : "1"} value={chValue(def, p)} onchange={(e) => { const raw = (e.target as HTMLInputElement).value; setChField(def, p.field, p.kind === "int" ? (parseInt(raw) || 0) : (parseFloat(raw) || 0)); }} class="w-full text-xs" />
                      {/if}
                    </div>
                  {/each}
                </div>
              {/if}
            </div>
          {/each}
        {:else}
          <div class="text-sm text-zinc-500 italic">{t("progression.noChallengeFilesFound", lang)}</div>
        {/if}
      </div>

    {:else}
      <div class="text-sm text-zinc-500 italic">{t("miscconfigs.configNotFound", lang)}</div>
    {/if}
  </div>
</div>
