<script lang="ts">
  import { untrack } from "svelte";
  import { RefreshCw, Save, AlertCircle, Plus, X, Trash2, Map, ChevronDown, ChevronRight } from "@lucide/svelte";
  import { api, saveJsonFile } from "../lib/fileService";
  import { retainDrafts, saveDrafts } from "../lib/editorDrafts";
  import { recordChange, seedSnapshot, markSaved, snapshotFor, onEditorHistory } from "../lib/dirtyStore";
  import { t, type Lang } from "../lib/i18n";
  import { resolveDisplayName, displayOrId } from "../lib/displayNames";
  import type { AlegacyEncounter } from "../lib/generated/encounterSchema";
  // Editor-local: generated schema type + open index for forward-compat fields
  type EncounterData = AlegacyEncounter & { [key: string]: any };
  import { onEditorSave } from "../lib/useSaveShortcut";
  import BoolToggle from "./BoolToggle.svelte";
  import LangKeyInput from "./LangKeyInput.svelte";
  import AutocompleteInput from "./AutocompleteInput.svelte";
  import HudPreview from "./HudPreview.svelte";
  import type { HudTheme } from "../lib/encounterHud";
  import HudEditor from "./HudEditor.svelte";

  const MODE_SYMBOLS = ["", "gate", "scarab", "skull", "crown", "sword", "shield", "flame", "ice", "shadow", "lightning", "venom"];
  // Event a boss kill fires for achievements (default bosskill); encounter completion always fires "encounter".
  const ACHIEVEMENT_EVENT_TYPES = ["", "bosskill", "trialkill", "bosskillgroup", "bossaura"];
  const DIFFICULTY_SYMBOLS = ["", "I", "II", "III", "IV", "V", "★", "☆", "☠", "⚔", "🛡", "🔥", "❄", "💀"];

  let entityCodes = $state<string[]>([]);
  let questIds = $state<string[]>([]);
  let assetCodes = $state<string[]>([]);
  let localizationData = $state<Record<string, Record<string, string>>>({});
  // config/gui/hud-themes.json and config/mobdisplaynames.json of this pack, for the HUD preview
  let packHudThemes = $state<Record<string, HudTheme>>({});
  let mobDisplayNames = $state<Record<string, string>>({});

  function getEncounterDisplayName(enc: { data: EncounterData }) {
    const id = enc.data.encounterId || "";
    if (enc.data.nameKey) {
      const resolved = resolveDisplayName("generic", enc.data.nameKey, localizationData, lang);
      if (resolved) return resolved;
    }
    return resolveDisplayName("encounter", id, localizationData, lang) || id || "unknown";
  }

  async function loadAuxData() {
    if (!modPath) return;
    try {
      const [bosses, quests, langFiles, allCodes, guiConfigs, mobNames] = await Promise.all([
        api.loadBosses(modPath).catch(() => []),
        api.loadQuests(modPath).catch(() => []),
        api.loadLocalization(modPath).catch(() => []),
        api.listAssetCodes(modPath).catch(() => []),
        api.loadGuiConfigs(modPath).catch(() => []),
        api.loadMobDisplayNames(modPath).catch(() => null),
      ]);
      const themesFile = guiConfigs.find((c) => /[\\/]hud-themes\.json$/i.test(c.path));
      packHudThemes = themesFile?.data && typeof themesFile.data === "object" ? themesFile.data : {};
      mobDisplayNames = mobNames?.data && typeof mobNames.data === "object" ? mobNames.data : {};
      assetCodes = [...new Set(allCodes)].sort();
      // Boss entity codes are still useful as a curated top-of-list hint
      const bossEntities = [...new Set(bosses.map((b: any) => b.data?.entityCode).filter((c: any): c is string => typeof c === "string" && c.length > 0))];
      entityCodes = [...new Set([...bossEntities, ...assetCodes])].sort();
      questIds = quests.map((q: any) => q.data?.id).filter((id: any): id is string => typeof id === "string" && id.length > 0).sort();
      const langObj: Record<string, Record<string, string>> = {};
      for (const lf of langFiles) {
        if (!langObj[lf.locale]) langObj[lf.locale] = {};
        Object.assign(langObj[lf.locale], lf.data);
      }
      localizationData = langObj;
    } catch (e: any) {
      error = `Failed to load encounter reference data: ${e?.message || e}`;
    }
  }

  interface Props { modPath: string; lang: Lang; initialFilter?: string; }
  let { modPath, lang, initialFilter = "" }: Props = $props();

  let encounters = $state<{ path: string; data: EncounterData }[]>([]);
  let selected = $state(-1);
  let loading = $state(false);
  let error = $state("");
  let unsavedPaths = $state<Set<string>>(new Set());
  let expandedSections = $state<Set<string>>(new Set(["basic"]));
  let showNewDialog = $state(false);
  let newEncounterId = $state("");
  let newTemplate = $state<"blank" | "ambient" | "wave">("ambient");

  let current = $derived(selected >= 0 ? encounters[selected] : null);

  function markChanged() {
    if (current) {
      unsavedPaths.add(current.path);
      unsavedPaths = new Set(unsavedPaths);
      recordChange(current.path, "encounter", current.data?.encounterId ?? "", current.data);
      encounters = [...encounters];
    }
  }

  // The arena respawn anchor is read from mode.arenaAnchor; flat mode.arenaEnabled/keepInventory were never read.
  function setArenaAnchor(field: "enabled" | "keepInventory", v: boolean) {
    const mode = current?.data?.mode;
    if (!mode) return;
    const anchor = (mode.arenaAnchor ??= {});
    if (anchor.enabled === undefined && mode.arenaEnabled !== undefined) anchor.enabled = mode.arenaEnabled;
    if (anchor.keepInventory === undefined && mode.keepInventory !== undefined) anchor.keepInventory = mode.keepInventory;
    delete mode.arenaEnabled; delete mode.keepInventory;
    anchor[field] = v;
    markChanged();
  }

  function resolveLocKey(key: string): string {
    if (!key) return "";
    const bareKey = key.includes(":") ? key.substring(key.indexOf(":") + 1) : key;
    const locale = lang;
    const locMap = localizationData[locale];
    if (locMap) {
      if (locMap[key]) return locMap[key];
      if (locMap[bareKey]) return locMap[bareKey];
    }
    for (const loc of Object.values(localizationData)) {
      if (loc[key]) return loc[key];
      if (loc[bareKey]) return loc[bareKey];
    }
    return "";
  }

  function toggleSection(key: string) {
    if (expandedSections.has(key)) expandedSections.delete(key);
    else expandedSections.add(key);
    expandedSections = new Set(expandedSections);
  }

  let loadId = 0;
  async function loadEncounters(selectPath = current?.path) {
    if (!modPath) return;
    const request = ++loadId;
    loading = true;
    error = "";
    try {
      const loaded = await api.loadEncounters(modPath);
      if (request !== loadId) return;
      // Rotating-boss settings live in "mode" (EncounterDefinition.mode); older editor builds wrote "ambient",
      // which the framework never read. Move it over — the file changes on the next save.
      for (const e of loaded) {
        const d = e.data as any;
        if (d?.ambient && typeof d.ambient === "object" && !(d.mode && typeof d.mode === "object")) { d.mode = d.ambient; delete d.ambient; }
      }
      encounters = retainDrafts(loaded, encounters, unsavedPaths);
      for (const e of encounters) if (!unsavedPaths.has(e.path)) seedSnapshot(e.path, e.data);
      const requested = encounters.findIndex(e => selectPath
        ? e.path === selectPath
        : initialFilter && (e.data?.encounterId === initialFilter || e.path.endsWith("/" + initialFilter + ".json")));
      selected = requested >= 0 ? requested : encounters.length > 0 ? 0 : -1;
    } catch (e: any) {
      if (request === loadId) error = String(e);
    } finally {
      if (request === loadId) loading = false;
    }
  }

  // Re-apply navigation target when it changes while already on this view.
  $effect(() => {
    const filter = initialFilter;
    if (!filter) return;
    const idx = untrack(() => encounters.findIndex(e =>
      e.data?.encounterId === filter || e.path.endsWith("/" + filter + ".json")));
    if (idx >= 0) selected = idx;
  });

  async function save() {
    if (unsavedPaths.size === 0) return;
    try {
      await saveDrafts(unsavedPaths, path => encounters.find(e => e.path === path), saveJsonFile, (path, data) => {
        markSaved(path, data);
        unsavedPaths.delete(path);
        unsavedPaths = new Set(unsavedPaths);
      });
    } catch (e: any) {
      error = String(e);
    }
  }

  async function createNewEncounter() {
    if (!newEncounterId.trim() || !modPath) return;
    const rawId = newEncounterId.trim();
    const template: any = {
      encounterId: newEncounterId.trim(),
      nameKey: "",
      activationBlock: "",
    };
    if (newTemplate === "ambient") {
      template.mode = { rotationDays: 7, activationRange: 160, respawnInGameHours: 24, bosses: [], spawnMode: "proximity" };
    } else if (newTemplate === "wave") {
      template.difficulties = { "normal": { difficultyId: "normal", nameKey: "", waves: [{ mobs: [] }] } };
    }
    try {
      const filePath = await api.createEncounterFile(modPath, rawId, template);
      showNewDialog = false;
      newEncounterId = "";
      await loadEncounters(filePath);
    } catch (e: any) {
      error = String(e);
    }
  }

  $effect(() => onEditorSave(save, unsavedPaths.size > 0));
  $effect(() => onEditorHistory((entry, dir) => {
    const idx = encounters.findIndex(e => e.path === entry.filePath);
    if (idx < 0) return;
    const data = snapshotFor(entry, dir, encounters[idx].path);
    if (data == null) return;
    encounters[idx] = { ...encounters[idx], data: data as EncounterData };
    unsavedPaths.add(entry.filePath); unsavedPaths = new Set(unsavedPaths);
    encounters = [...encounters];
  }));
  $effect(() => {
    if (modPath) untrack(() => { void loadEncounters(); void loadAuxData(); });
    return () => { loadId++; };
  });

  const HOOK_FIELDS = ["onStart", "onWaveStart", "onComplete", "onFail"] as const;
  function hookLines(v: string[] | string | undefined): string { return Array.isArray(v) ? v.join("\n") : (v || ""); }
  function setHook(hook: (typeof HOOK_FIELDS)[number], text: string) {
    if (!current) return;
    const lines = text.split("\n").map((l) => l.trim()).filter((l) => l);
    const hooks = (current.data.questHooks ??= {});
    if (lines.length) hooks[hook] = lines; else delete hooks[hook];
    if (Object.keys(hooks).length === 0) delete current.data.questHooks;
    markChanged();
  }

  function updateField(key: string, value: any) {
    if (!current) return;
    current.data[key] = value;
    markChanged();
  }

  function addBoss() {
    if (!current?.data?.mode) return;
    if (!current.data.mode.bosses) current.data.mode.bosses = [];
    current.data.mode.bosses.push({ bossKey: "new-boss", entityCode: "", questId: "" });
    markChanged();
  }

  function removeBoss(idx: number) {
    if (!current?.data?.mode?.bosses) return;
    current.data.mode.bosses.splice(idx, 1);
    markChanged();
  }

  function updateBossField(idx: number, key: string, value: any) {
    if (!current?.data?.mode?.bosses?.[idx]) return;
    current.data.mode.bosses[idx][key] = value;
    markChanged();
  }

  function addDifficulty() {
    if (!current?.data) return;
    if (!current.data.difficulties) current.data.difficulties = {};
    const id = "new-difficulty";
    current.data.difficulties[id] = { difficultyId: id, nameKey: "", waves: [] };
    markChanged();
  }

  function removeDifficulty(id: string) {
    if (!current?.data?.difficulties) return;
    delete current.data.difficulties[id];
    markChanged();
  }

  function addWave(diffId: string) {
    if (!current?.data?.difficulties?.[diffId]) return;
    if (!current.data.difficulties[diffId].waves) current.data.difficulties[diffId].waves = [];
    current.data.difficulties[diffId].waves.push({ mobs: [] });
    markChanged();
  }

  function removeWave(diffId: string, idx: number) {
    if (!current?.data?.difficulties?.[diffId]?.waves) return;
    current.data.difficulties[diffId].waves.splice(idx, 1);
    markChanged();
  }

  function addWaveMob(diffId: string, waveIdx: number) {
    if (!current?.data?.difficulties?.[diffId]?.waves?.[waveIdx]) return;
    if (!current.data.difficulties[diffId].waves[waveIdx].mobs) current.data.difficulties[diffId].waves[waveIdx].mobs = [];
    current.data.difficulties[diffId].waves[waveIdx].mobs.push({ entityCode: "", count: 1 });
    markChanged();
  }

  function removeWaveMob(diffId: string, waveIdx: number, mobIdx: number) {
    if (!current?.data?.difficulties?.[diffId]?.waves?.[waveIdx]?.mobs) return;
    current.data.difficulties[diffId].waves[waveIdx].mobs.splice(mobIdx, 1);
    markChanged();
  }
</script>

<div class="h-full flex flex-col">
  <!-- Header -->
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100 flex items-center gap-2">
      <Map size={16} class="text-amber-400" />
      {t("encounter.encounters", lang)}
    </h2>
    <button onclick={() => loadEncounters()} class="text-zinc-500 hover:text-zinc-300" title={t("encounter.refresh", lang)}>
      <RefreshCw size={14} class={loading ? "animate-spin" : ""} />
    </button>
    <div class="flex-1"></div>
    <button onclick={() => showNewDialog = true} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded text-xs font-medium">
      <Plus size={12} /> {t("encounter.new", lang)}
    </button>
    {#if unsavedPaths.size > 0}
      <button onclick={save} class="flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-3 py-1.5 rounded text-xs font-medium">
        <Save size={12} /> {t("common.save", lang)} ({unsavedPaths.size})
      </button>
    {/if}
  </div>

  {#if error}
    <div class="px-6 py-2 bg-red-500/10 border-b border-red-500/20 text-red-400 text-xs flex items-center gap-2">
      <AlertCircle size={12} /> {error}
    </div>
  {/if}

  {#if loading}
    <div class="flex-1 flex items-center justify-center text-zinc-500 text-sm">
      <RefreshCw size={20} class="animate-spin" />
    </div>
  {:else if encounters.length === 0}
    <div class="flex-1 flex flex-col items-center justify-center gap-3 text-zinc-500">
      <Map size={32} class="text-zinc-700" />
      <div class="text-center">
        <div class="text-zinc-400 font-medium mb-1">{t("encounter.noEncounterFilesFound", lang)}</div>
        <div class="text-xs text-zinc-600">{t("encounter.createConfigEncountersJsonTo", lang)}</div>
      </div>
    </div>
  {:else if current}
    <div class="flex-1 flex overflow-hidden">
      <!-- File list -->
      <div class="w-48 border-r border-zinc-800 bg-zinc-950/50 overflow-y-auto shrink-0">
        {#each encounters as enc, idx}
          <button
            onclick={() => selected = idx}
            class="w-full text-left px-3 py-2 text-xs border-b border-zinc-800/50 transition-colors {selected === idx ? 'bg-amber-500/10 text-amber-400 border-l-2 border-l-amber-500' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'}"
          >
            <div class="truncate text-zinc-200">{getEncounterDisplayName(enc)}</div>
            <div class="font-mono text-[9px] text-zinc-600 truncate">{enc.data.encounterId || 'unknown'}</div>
            {#if unsavedPaths.has(enc.path)}
              <span class="text-[8px] text-amber-400">● unsaved</span>
            {/if}
          </button>
        {/each}
      </div>

      <!-- Editor -->
      <div class="flex-1 overflow-y-auto p-6 space-y-4">
        <!-- Basic Fields -->
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg overflow-hidden">
          <button onclick={() => toggleSection("basic")} class="w-full flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800/50">
            {#if expandedSections.has("basic")}<ChevronDown size={12} />{:else}<ChevronRight size={12} />{/if}
            {t("encounter.basicFields", lang)}
          </button>
          {#if expandedSections.has("basic")}
            <div class="px-4 pb-4 space-y-3">
              <div class="grid grid-cols-2 gap-3">
                <div>
                  <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Encounter ID</span>
                  <input type="text" value={current.data.encounterId || ""} onchange={(e) => updateField("encounterId", (e.target as HTMLInputElement).value)} class="w-full text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" placeholder="albase:encounter:ossuary" />
                </div>
                <div>
                  <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Activation Block</span>
                  <AutocompleteInput value={current.data.activationBlock || ""} suggestions={assetCodes} placeholder="albase:ossuaryaltar" className="w-full text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" onchange={(v) => updateField("activationBlock", v)} />
                </div>
                <div>
                  <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Name Lang Key</span>
                  <LangKeyInput value={current.data.nameKey || ""} {lang} {localizationData} placeholder="albase:encounter-ossuary-name" className="w-full text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" onchange={(v) => updateField("nameKey", v)} oncreatekey={(k) => api.addLocalizationKey(modPath, k, "").then(() => loadAuxData())} />
                </div>
                <div>
                  <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Desc Lang Key</span>
                  <LangKeyInput value={current.data.descKey || ""} {lang} {localizationData} placeholder="albase:encounter-ossuary-desc" className="w-full text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" onchange={(v) => updateField("descKey", v)} oncreatekey={(k) => api.addLocalizationKey(modPath, k, "").then(() => loadAuxData())} />
                </div>
                <div>
                  <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Activation Range</span>
                  <input type="number" value={current.data.activationRange ?? 8} onchange={(e) => updateField("activationRange", parseFloat((e.target as HTMLInputElement).value) || 8)} class="w-full text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" />
                </div>
                <div>
                  <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Zone radius</span>
                  <input type="number" value={current.data.zoneRadius ?? 40} onchange={(e) => updateField("zoneRadius", parseFloat((e.target as HTMLInputElement).value) || 40)} class="w-full text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" />
                </div>
                <div>
                  <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Max concurrent players</span>
                  <input type="number" value={current.data.maxConcurrentPlayers ?? 4} onchange={(e) => updateField("maxConcurrentPlayers", parseInt((e.target as HTMLInputElement).value) || 4)} class="w-full text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" />
                </div>
                <div>
                  <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Cooldown (minutes)</span>
                  <input type="number" value={current.data.cooldownMinutes ?? 10} step="0.5" onchange={(e) => updateField("cooldownMinutes", parseFloat((e.target as HTMLInputElement).value) || 10)} class="w-full text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" />
                </div>
                <div>
                  <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Preparation (seconds)</span>
                  <input type="number" value={current.data.preparationSeconds ?? 0} step="0.5" onchange={(e) => updateField("preparationSeconds", parseFloat((e.target as HTMLInputElement).value) || 0)} class="w-full text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" />
                </div>
                <div>
                  <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Mode symbol</span>
                  <select value={current.data.modeSymbol || ""} onchange={(e) => updateField("modeSymbol", (e.target as HTMLSelectElement).value)} class="w-full text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200">
                    {#each MODE_SYMBOLS as sym}<option value={sym}>{sym || "—"}</option>{/each}
                  </select>
                </div>
                <div>
                  <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Localization prefix</span>
                  <input type="text" value={current.data.localizationPrefix || ""} onchange={(e) => updateField("localizationPrefix", (e.target as HTMLInputElement).value)} class="w-full text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" />
                </div>
                <div>
                  <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Achievement event type</span>
                  <select value={current.data.achievementEventType || ""} onchange={(e) => updateField("achievementEventType", (e.target as HTMLSelectElement).value)} class="w-full text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200">
                    {#each ACHIEVEMENT_EVENT_TYPES as evt}<option value={evt}>{evt || "—"}</option>{/each}
                  </select>
                </div>
              </div>
              <!-- Encounter HUD Preview: the same panel the game draws from this encounter's "hud" block -->
              <div class="bg-zinc-950 border border-zinc-800 rounded-lg p-2">
                <div class="text-[10px] text-zinc-500 uppercase font-semibold mb-1">{t("encounter.hudPreview", lang)}</div>
                <HudPreview
                  hud={current.data.hud as any}
                  encounter={current.data as any}
                  packThemes={packHudThemes}
                  mobNames={mobDisplayNames}
                  {localizationData}
                  {lang}
                />
              </div>
            </div>
          {/if}
        </div>

        <!-- Ambient Config -->
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg overflow-hidden">
          <button onclick={() => toggleSection("ambient")} class="w-full flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800/50">
            {#if expandedSections.has("ambient")}<ChevronDown size={12} />{:else}<ChevronRight size={12} />{/if}
            {t("encounter.ambientMode", lang)}
            {#if current.data.mode}
              <span class="text-[9px] text-emerald-400 ml-auto">enabled</span>
            {:else}
              <span class="text-[9px] text-zinc-600 ml-auto">{t("encounter.hudFallback", lang)}</span>
            {/if}
          </button>
          {#if expandedSections.has("ambient")}
            <div class="px-4 pb-4 space-y-3">
              {#if !current.data.mode}
                <button onclick={() => { current.data.mode = { rotationDays: 7, activationRange: 160, respawnInGameHours: 24, bosses: [], spawnMode: "proximity" }; markChanged(); }} class="text-xs text-amber-400 hover:text-amber-300 flex items-center gap-1">
                  <Plus size={10} /> {t("encounter.addAmbientConfig", lang)}
                </button>
              {:else}
                <div class="grid grid-cols-2 md:grid-cols-3 gap-3">
                  <div>
                    <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Rotation days</span>
                    <input type="number" value={current.data.mode.rotationDays ?? 7} step="0.5" onchange={(e) => { current.data.mode.rotationDays = parseFloat((e.target as HTMLInputElement).value) || 7; markChanged(); }} class="w-full text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" />
                  </div>
                  <div>
                    <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Activation range</span>
                    <input type="number" value={current.data.mode.activationRange ?? 160} onchange={(e) => { current.data.mode.activationRange = parseFloat((e.target as HTMLInputElement).value) || 160; markChanged(); }} class="w-full text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" />
                  </div>
                  <div>
                    <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Respawn (game hours)</span>
                    <input type="number" value={current.data.mode.respawnInGameHours ?? 24} step="0.5" onchange={(e) => { current.data.mode.respawnInGameHours = parseFloat((e.target as HTMLInputElement).value) || 24; markChanged(); }} class="w-full text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" />
                  </div>
                  <div>
                    <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Spawn mode</span>
                    <select value={current.data.mode.spawnMode || "proximity"} onchange={(e) => { current.data.mode.spawnMode = (e.target as HTMLSelectElement).value; markChanged(); }} class="w-full text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200">
                      <option value="proximity">proximity</option>
                      <option value="summon">summon</option>
                    </select>
                  </div>
                  <div>
                    <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Active boss count</span>
                    <input type="number" value={current.data.mode.activeBossCount ?? 1} onchange={(e) => { current.data.mode.activeBossCount = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" />
                  </div>
                  <div>
                    <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Soft reset idle (hours)</span>
                    <input type="number" value={current.data.mode.softResetIdleHours ?? 1} step="0.25" onchange={(e) => { current.data.mode.softResetIdleHours = parseFloat((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" />
                  </div>
                  <div>
                    <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Relocate interval (hours)</span>
                    <input type="number" value={current.data.mode.relocateIntervalHours ?? 0} step="0.5" onchange={(e) => { current.data.mode.relocateIntervalHours = parseFloat((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" />
                  </div>
                  <div>
                    <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Rolled challenge count</span>
                    <input type="number" value={current.data.mode.rolledChallengeCount ?? 3} onchange={(e) => { current.data.mode.rolledChallengeCount = parseInt((e.target as HTMLInputElement).value) || 3; markChanged(); }} class="w-full text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" />
                  </div>
                  <div>
                    <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Death effect enabled</span>
                    <BoolToggle value={current.data.mode.deathEffectEnabled ?? false} onchange={(v) => { current.data.mode.deathEffectEnabled = v; markChanged(); }} label="" description="" />
                  </div>
                </div>

                <!-- Arena -->
                <div class="flex gap-4 pt-2 border-t border-zinc-800">
                  <BoolToggle value={current.data.mode.arenaAnchor?.enabled ?? current.data.mode.arenaEnabled ?? false} onchange={(v) => { setArenaAnchor("enabled", v); }} label="Arena enabled" description={t("encounter.arena", lang)} />
                  <BoolToggle value={current.data.mode.arenaAnchor?.keepInventory ?? current.data.mode.keepInventory ?? false} onchange={(v) => { setArenaAnchor("keepInventory", v); }} label="Keep inventory" description={t("encounter.keepInventory", lang)} />
                </div>

                <!-- Bosses -->
                <div class="pt-2 border-t border-zinc-800">
                  <div class="flex items-center gap-2 mb-2">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Bosses ({current.data.mode.bosses?.length || 0})</span>
                    <button onclick={addBoss} class="text-emerald-400 hover:text-emerald-300"><Plus size={10} /></button>
                  </div>
                  {#each current.data.mode.bosses || [] as boss, bIdx}
                    <div class="bg-zinc-950 border border-zinc-800 rounded-md p-2 mb-2 space-y-2">
                      <div class="flex items-center gap-2">
                        <span class="text-[10px] text-zinc-400 font-mono">#{bIdx + 1}</span>
                        <button onclick={() => removeBoss(bIdx)} class="ml-auto text-red-400/50 hover:text-red-400"><Trash2 size={10} /></button>
                      </div>
                      <div class="grid grid-cols-3 gap-2">
                        <div>
                          <span class="text-[9px] text-zinc-500 uppercase block mb-0.5">Boss Key</span>
                          <input type="text" value={boss.bossKey || ""} onchange={(e) => updateBossField(bIdx, "bossKey", (e.target as HTMLInputElement).value)} class="w-full text-[10px] font-mono bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-200" />
                        </div>
                        <div>
                          <span class="text-[9px] text-zinc-500 uppercase block mb-0.5">Entity Code</span>
                          <AutocompleteInput value={boss.entityCode || ""} suggestions={entityCodes} placeholder="entity code" className="w-full text-[10px] font-mono bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-200" onchange={(v) => updateBossField(bIdx, "entityCode", v)} />
                        </div>
                        <div>
                          <span class="text-[9px] text-zinc-500 uppercase block mb-0.5">Quest ID</span>
                          <AutocompleteInput value={boss.questId || ""} suggestions={questIds} placeholder="quest id" className="w-full text-[10px] font-mono bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-200" onchange={(v) => updateBossField(bIdx, "questId", v)} />
                        </div>
                      </div>
                      <div class="grid grid-cols-2 gap-2">
                        <div>
                          <span class="text-[9px] text-zinc-500 uppercase block mb-0.5">Respawn hours override</span>
                          <input type="number" value={boss.respawnInGameHours ?? 0} step="0.5" onchange={(e) => updateBossField(bIdx, "respawnInGameHours", parseFloat((e.target as HTMLInputElement).value) || 0)} class="w-full text-[10px] bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-200" placeholder="0 = shared" />
                        </div>
                        <div>
                          <span class="text-[9px] text-zinc-500 uppercase block mb-0.5">Activation range override</span>
                          <input type="number" value={boss.activationRange ?? 0} onchange={(e) => updateBossField(bIdx, "activationRange", parseFloat((e.target as HTMLInputElement).value) || 0)} class="w-full text-[10px] bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-200" placeholder="0 = shared" />
                        </div>
                      </div>
                    </div>
                  {/each}
                </div>
              {/if}
            </div>
          {/if}
        </div>

        <!-- Difficulties -->
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg overflow-hidden">
          <button onclick={() => toggleSection("difficulties")} class="w-full flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800/50">
            {#if expandedSections.has("difficulties")}<ChevronDown size={12} />{:else}<ChevronRight size={12} />{/if}
            {t("encounter.difficulties", lang)}
            <span class="text-[9px] text-zinc-600 ml-auto">{Object.keys(current.data.difficulties || {}).length}</span>
          </button>
          {#if expandedSections.has("difficulties")}
            <div class="px-4 pb-4 space-y-3">
              {#if !current.data.difficulties || Object.keys(current.data.difficulties).length === 0}
                <button onclick={addDifficulty} class="text-xs text-amber-400 hover:text-amber-300 flex items-center gap-1">
                  <Plus size={10} /> {t("encounter.addDifficulty", lang)}
                </button>
              {:else}
                {#each Object.entries(current.data.difficulties) as [diffId, diff] (diffId)}
                  {@const d = diff as any}
                  <div class="bg-zinc-950 border border-zinc-800 rounded-md p-3 space-y-2">
                    <div class="flex items-center gap-2">
                      <span class="text-xs font-mono text-zinc-300">{diffId}</span>
                      <button onclick={() => removeDifficulty(diffId)} class="ml-auto text-red-400/50 hover:text-red-400"><Trash2 size={10} /></button>
                    </div>
                    <div class="grid grid-cols-2 md:grid-cols-4 gap-2">
                      <div>
                        <span class="text-[9px] text-zinc-500 uppercase block mb-0.5">Name key</span>
                        <LangKeyInput value={d.nameKey || ""} {lang} {localizationData} placeholder="difficulty name key" className="w-full text-[10px] font-mono bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-200" onchange={(v) => { d.nameKey = v; markChanged(); }} oncreatekey={(k) => api.addLocalizationKey(modPath, k, "").then(() => loadAuxData())} />
                      </div>
                      <div>
                        <span class="text-[9px] text-zinc-500 uppercase block mb-0.5">Symbol</span>
                        <select value={d.symbol || ""} onchange={(e) => { d.symbol = (e.target as HTMLSelectElement).value; markChanged(); }} class="w-full text-[10px] bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-200">
                          {#each DIFFICULTY_SYMBOLS as sym}<option value={sym}>{sym || "—"}</option>{/each}
                        </select>
                      </div>
                      <div>
                        <span class="text-[9px] text-zinc-500 uppercase block mb-0.5">Time limit (min)</span>
                        <input type="number" value={d.timeLimitMinutes ?? 0} step="0.5" onchange={(e) => { d.timeLimitMinutes = parseFloat((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-[10px] bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-200" />
                      </div>
                      <div>
                        <span class="text-[9px] text-zinc-500 uppercase block mb-0.5">Health mult</span>
                        <input type="number" value={d.healthMult ?? 1} step="0.1" onchange={(e) => { d.healthMult = parseFloat((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-[10px] bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-200" />
                      </div>
                      <div>
                        <span class="text-[9px] text-zinc-500 uppercase block mb-0.5">Damage mult</span>
                        <input type="number" value={d.damageMult ?? 1} step="0.1" onchange={(e) => { d.damageMult = parseFloat((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-full text-[10px] bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-200" />
                      </div>
                      <div>
                        <span class="text-[9px] text-zinc-500 uppercase block mb-0.5">Damage tier bonus</span>
                        <input type="number" value={d.damageTierBonus ?? 0} onchange={(e) => { d.damageTierBonus = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-[10px] bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-zinc-200" />
                      </div>
                    </div>
                    <!-- Waves -->
                    <div class="pt-2 border-t border-zinc-800">
                      <div class="flex items-center gap-2 mb-1">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Waves ({d.waves?.length || 0})</span>
                        <button onclick={() => addWave(diffId)} class="text-emerald-400 hover:text-emerald-300"><Plus size={9} /></button>
                      </div>
                      {#each d.waves || [] as wave, wIdx}
                        <div class="bg-zinc-900 border border-zinc-800 rounded p-2 mb-1">
                          <div class="flex items-center gap-2 mb-1">
                            <span class="text-[9px] text-zinc-400">Wave {wIdx + 1}</span>
                            <button onclick={() => removeWave(diffId, wIdx)} class="ml-auto text-red-400/50 hover:text-red-400"><X size={8} /></button>
                          </div>
                          <div class="space-y-1">
                            {#each wave.mobs || [] as mob, mIdx}
                              <div class="flex items-center gap-1">
                                <AutocompleteInput value={mob.entityCode || ""} suggestions={entityCodes} placeholder="entity code" className="flex-1 text-[10px] font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-0.5 text-zinc-200" onchange={(v) => { mob.entityCode = v; markChanged(); }} />
                                <input type="number" value={mob.count ?? 1} onchange={(e) => { mob.count = parseInt((e.target as HTMLInputElement).value) || 1; markChanged(); }} class="w-12 text-[10px] bg-zinc-950 border border-zinc-800 rounded px-1 py-0.5 text-zinc-200" />
                                <button onclick={() => removeWaveMob(diffId, wIdx, mIdx)} class="text-zinc-600 hover:text-red-400"><X size={8} /></button>
                              </div>
                            {/each}
                            <button onclick={() => addWaveMob(diffId, wIdx)} class="text-[9px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1"><Plus size={8} /> mob</button>
                          </div>
                        </div>
                      {/each}
                    </div>
                  </div>
                {/each}
                <button onclick={addDifficulty} class="text-xs text-amber-400 hover:text-amber-300 flex items-center gap-1">
                  <Plus size={10} /> {t("encounter.addDifficulty", lang)}
                </button>
              {/if}
            </div>
          {/if}
        </div>

        <!-- HUD Layout Editor -->
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg overflow-hidden">
          <button onclick={() => toggleSection("hud-editor")} class="w-full flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800/50">
            {#if expandedSections.has("hud-editor")}<ChevronDown size={12} />{:else}<ChevronRight size={12} />{/if}
            {t("encounter.hudLayoutEditor", lang)}
            {#if current.data.hud}
              <span class="text-[9px] text-emerald-400 ml-auto">{(current.data.hud as any)?.elements?.length || 0} {t("encounter.els", lang)}</span>
            {:else}
              <span class="text-[9px] text-zinc-600 ml-auto">disabled</span>
            {/if}
          </button>
          {#if expandedSections.has("hud-editor")}
            <div class="px-4 pb-4 space-y-3">
              {#if !current.data.hud}
                <button onclick={() => { current.data.hud = { enabled: true, elements: [] }; markChanged(); }} class="text-xs text-amber-400 hover:text-amber-300 flex items-center gap-1">
                  <Plus size={10} /> {t("encounter.addHudConfig", lang)}
                </button>
              {:else}
                <HudEditor
                  hud={current.data.hud}
                  encounter={current.data as any}
                  packThemes={packHudThemes}
                  mobNames={mobDisplayNames}
                  encounterId={current.data.encounterId || ""}
                  locPrefix={current.data.localizationPrefix || ""}
                  {localizationData}
                  {lang}
                  onChanged={markChanged}
                />
              {/if}
            </div>
          {/if}
        </div>

        <!-- Quest Hooks -->
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg overflow-hidden">
          <button onclick={() => toggleSection("hooks")} class="w-full flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800/50">
            {#if expandedSections.has("hooks")}<ChevronDown size={12} />{:else}<ChevronRight size={12} />{/if}
            {t("encounter.questHooksRewards", lang)}
          </button>
          {#if expandedSections.has("hooks")}
            <div class="px-4 pb-4 space-y-3">
              <!-- Each hook is a list of action strings; a bare quest id is force-COMPLETED (old form), even in onFail. -->
              <div class="text-[10px] text-zinc-500">{t("encounter.hooksHint", lang)}</div>
              <div class="grid grid-cols-2 gap-3">
                {#each HOOK_FIELDS as hook}
                  <div>
                    <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">{hook}</span>
                    <textarea rows="3" value={hookLines(current.data.questHooks?.[hook])} onchange={(e) => setHook(hook, (e.target as HTMLTextAreaElement).value)} placeholder="completequest albase:some-quest" class="w-full text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200"></textarea>
                  </div>
                {/each}
              </div>
              <!-- Failure conditions -->
              <div class="pt-2 border-t border-zinc-800 flex gap-4">
                <BoolToggle value={current.data.failureConditions?.allPlayersDead ?? true} onchange={(v) => { if (!current.data.failureConditions) current.data.failureConditions = {}; current.data.failureConditions.allPlayersDead = v; markChanged(); }} label="Fail on all dead" description="" />
                <BoolToggle value={current.data.failureConditions?.timeLimit ?? true} onchange={(v) => { if (!current.data.failureConditions) current.data.failureConditions = {}; current.data.failureConditions.timeLimit = v; markChanged(); }} label="Fail on time" description="" />
              </div>
            </div>
          {/if}
        </div>

        <!-- Raw JSON -->
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg overflow-hidden">
          <button onclick={() => toggleSection("raw")} class="w-full flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-800/50">
            {#if expandedSections.has("raw")}<ChevronDown size={12} />{:else}<ChevronRight size={12} />{/if}
            {t("encounter.rawJson", lang)}
          </button>
          {#if expandedSections.has("raw")}
            <div class="px-4 pb-4">
              <textarea
                class="w-full text-[10px] font-mono min-h-[200px] resize-y bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-zinc-300"
                value={JSON.stringify(current.data, null, 2)}
                onchange={(e) => {
                  try {
                    const parsed = JSON.parse((e.target as HTMLTextAreaElement).value);
                    current.data = parsed;
                    markChanged();
                  } catch {}
                }}
              ></textarea>
            </div>
          {/if}
        </div>
      </div>
    </div>
  {/if}

  {#if showNewDialog}
    <div class="fixed inset-0 bg-black/60 flex items-center justify-center z-50" role="button" tabindex="-1" onclick={() => showNewDialog = false} onkeydown={(e) => { if (e.key === 'Escape') showNewDialog = false; }}>
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <!-- svelte-ignore a11y_click_events_have_key_events -->
      <div class="bg-zinc-900 border border-zinc-700 rounded-lg p-5 w-96 space-y-3" role="dialog" tabindex="-1" onclick={(e) => e.stopPropagation()}>
        <div class="text-sm font-semibold text-zinc-200">{t("encounter.newEncounter", lang)}</div>
        <div>
          <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Encounter ID</span>
          <input type="text" bind:value={newEncounterId} class="w-full text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200" placeholder="albase:encounter:my-boss" onkeydown={(e) => { if (e.key === 'Enter') createNewEncounter(); }} />
        </div>
        <div>
          <span class="text-[10px] text-zinc-500 uppercase block mb-0.5">{t("encounter.template", lang)}</span>
          <select bind:value={newTemplate} class="w-full text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-200">
            <option value="ambient">{t("encounter.ambientRoamingBoss", lang)}</option>
            <option value="wave">{t("encounter.waveBasedFixedDifficulties", lang)}</option>
            <option value="blank">{t("common.blank", lang)}</option>
          </select>
        </div>
        <div class="flex justify-end gap-2 pt-2">
          <button onclick={() => showNewDialog = false} class="text-xs text-zinc-400 hover:text-zinc-200 px-3 py-1.5">{t("encounter.cancel", lang)}</button>
          <button onclick={createNewEncounter} class="text-xs bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 px-3 py-1.5 rounded font-medium">{t("encounter.create", lang)}</button>
        </div>
      </div>
    </div>
  {/if}
</div>
