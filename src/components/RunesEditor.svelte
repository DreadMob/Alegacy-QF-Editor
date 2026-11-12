<script lang="ts">
  import { RefreshCw, Save, Plus, X, AlertCircle, Trash2, Hexagon, ChevronDown, ChevronRight, Sparkles, Zap, Flame, Shield } from "@lucide/svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { saveJsonFile, api, parseJsonText } from "../lib/fileService";
  import { recordChange, seedSnapshot, markSaved, snapshotFor, onEditorHistory } from "../lib/dirtyStore";
  import { t, type Lang } from "../lib/i18n";
  import { resolveDisplayName } from "../lib/displayNames";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import LangKeySelect from "./LangKeySelect.svelte";
  import BoolToggle from "./BoolToggle.svelte";
  import AutocompleteInput from "./AutocompleteInput.svelte";

  interface Props { modPath: string; lang: Lang; }
  let { modPath, lang }: Props = $props();

  let runeFiles = $state<{ path: string; data: any }[]>([]);
  let selectedFile = $state(0);
  let selectedRune = $state(0);
  let expandedRune = $state<Set<number>>(new Set([0]));
  let expandedSection = $state<Set<string>>(new Set());

  let loading = $state(false);
  let error = $state("");
  let unsaved = $state(false);
  let saveStatus = $state("");
  let localizationData = $state<Record<string, Record<string, string>>>({});
  let coreRuneIds = $state<string[]>([]);
  let allRuneIds = $state<string[]>([]);
  let abilityDefIds = $state<string[]>([]);
  let encounterIds = $state<string[]>([]);
  /** JSON text of each file as loaded/saved, so Save writes only files that changed. */
  let savedText = $state<Record<string, string>>({});
  let newFileName = $state("");
  let jsonErrors = $state<Set<string>>(new Set());

  // Value lists mirror the framework (RuneDef.cs and the code that reads each field).
  // Open lists (any string works in game) are edited as free text with these suggestions.
  const RARITIES = ["common", "rare", "epic", "legendary"]; // display only
  const RUNE_TYPES = ["core", "shard"];
  // GetAttunementColor + wiki: any other value gets a neutral colour
  const ATTUNEMENTS = ["neutral", "void", "moon", "bone", "sand", "fire", "ember", "ice", "frost", "storm", "nature", "verdant"];

  const STAT_KEYS = [
    "attackpower", "walkspeed", "protection", "critchance", "critdamage",
    "attackspeed", "healingeffectiveness", "hungerrate", "miningspeedmult",
    "jumpheightmul", "maxhealthflat", "knockbackmult", "maxoxygen",
    "rangedaccuracy", "rangedchargspeed", "temporaldrainmult", "falldamagemult"
  ];

  const PROC_TRIGGERS = ["onHit", "onDamaged", "onKill", "onHealthBelow"];
  // RuneProcPatches.MapRuneEffectType; other names go straight to the ability effect registry
  const PROC_EFFECTS = ["repulse", "shield", "lifeDrain", "woundedMark", "dash", "voidZone", "voidBarrage", "teleport", "knockback", "shardSwarm", "sandWave"];

  // RuneAbilityMapper.MapEffectType + pack handlers; ignored when defId is set
  const ABILITY_TYPES = ["hook", "grab", "dash", "sandwave", "shardswarm", "sandanchor", "voidzone", "voidbarrage", "randomteleport", "lifedrainnova", "moonleap", "smallmoon", "fallingstar", "trackboss", "tracktrial", "trackencounter", "trackduatgate", "trackmoon"];
  // RuneAbilitySystem.Auras (compared case-insensitively)
  const AURA_TYPES = ["repulsion", "oxygenDrain", "despair", "voidGrasp", "decay"];
  const MODIFIER_TYPES = ["unlock", "lock", "enhance", "modify", "reduceCooldown", "addProc", "addAura"];
  const CAST_STYLES = ["sphere", "vortex", "ring", "pillar", "aura"];
  // IconKey("vsquest:rune-core-<iconType>") in Gui/Icons/RuneCores
  const ICON_TYPES = ["voidrift", "crown", "wardenshield", "sandstorm", "sandswarm", "ankh", "fendisc"];

  let currentFile = $derived(runeFiles[selectedFile]);
  let currentRunes = $derived(currentFile?.data?.runes || []);
  let currentRune = $derived(currentRunes[selectedRune] || null);
  /** Ability ids an aspect's modifiers can target: its compatible core's, else every core's. */
  let coreAbilityIds = $derived.by(() => {
    const all = runeFiles.flatMap((f) => (f.data?.runes || []) as any[]);
    const core = currentRune?.compatibleCore ? all.find((r) => r?.id === currentRune.compatibleCore) : null;
    const src = core ? [core] : all.filter((r) => r?.type === "core");
    return [...new Set(src.flatMap((r) => (r.activeAbilities || []).map((a: any) => a?.id)).filter(Boolean))] as string[];
  });

  function toggleRune(idx: number) {
    if (expandedRune.has(idx)) expandedRune.delete(idx);
    else expandedRune.add(idx);
    expandedRune = new Set(expandedRune);
  }

  function toggleSection(key: string) {
    if (expandedSection.has(key)) expandedSection.delete(key);
    else expandedSection.add(key);
    expandedSection = new Set(expandedSection);
  }

  const scopeKey = () => `${modPath}::runes`;
  const snapshot = () => ({ runeFiles });

  function markChanged() {
    unsaved = true;
    runeFiles = [...runeFiles];
    recordChange(scopeKey(), "config", "runes", snapshot());
  }

  async function load() {
    if (!modPath) return;
    loading = true; error = "";
    try {
      const [runes, loc, configs, encounters] = await Promise.all([
        api.loadRunes(modPath),
        api.loadLocalization(modPath).catch(() => []),
        api.loadFrameworkConfigs(modPath).catch(() => []),
        api.loadEncounters(modPath).catch(() => []),
      ]);
      runeFiles = runes.map((r: any) => ({ path: r.path, data: r.data }));
      savedText = Object.fromEntries(runeFiles.map((f) => [f.path, JSON.stringify(f.data)]));
      // defId → config/abilities/*.json `{ abilities: [{ id }] }` (AbilitySystem)
      abilityDefIds = [...new Set(configs
        .filter((c) => c.relative_path.startsWith("abilities/"))
        .flatMap((c) => (Array.isArray(c.data?.abilities) ? c.data.abilities : []).map((a: any) => a?.id))
        .filter((id: any): id is string => typeof id === "string" && id.length > 0))].sort();
      encounterIds = [...new Set(encounters.map((e: any) => e.data?.encounterId).filter((id: any) => typeof id === "string" && id))].sort() as string[];
      coreRuneIds = runeFiles.flatMap((f: any) => (f.data?.runes || []).filter((r: any) => r.type === "core").map((r: any) => r.id)).filter((id: string) => id);
      allRuneIds = runeFiles.flatMap((f: any) => (f.data?.runes || []).map((r: any) => r.id)).filter((id: string) => id);
      if (runeFiles.length > 0 && selectedFile >= runeFiles.length) selectedFile = 0;
      if (runeFiles.length === 0) error = t("runes.noRuneFilesFoundConfig", lang);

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

  async function save() {
    saveStatus = "...";
    try {
      // Each rune stays in its own file; untouched files are not rewritten (the writer keeps unknown keys/layout).
      for (const f of runeFiles) {
        const text = JSON.stringify(f.data);
        if (savedText[f.path] === text) continue;
        await saveJsonFile(f.path, f.data, false);
        savedText[f.path] = text;
      }
      markSaved(scopeKey(), snapshot());
      unsaved = false; saveStatus = t("common.saved", lang);
      setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  // ── Rune helpers ────────────────────────────────────────────────────────
  function addRune() {
    if (!currentFile) return;
    if (!currentFile.data.runes) currentFile.data.runes = [];
    currentFile.data.runes.push({
      id: "new-rune",
      nameLangKey: "",
      descriptionLangKey: "",
      rarity: "common",
      type: "shard",
      attunement: "neutral",
      maxLevel: 5,
      effects: [],
      procs: [],
      activeAbilities: [],
      auras: [],
      modifiers: [],
    });
    selectedRune = currentFile.data.runes.length - 1;
    expandedRune = new Set([...expandedRune, selectedRune]);
    markChanged();
  }

  function removeRune(idx: number) {
    if (!currentFile) return;
    currentFile.data.runes.splice(idx, 1);
    if (selectedRune >= currentFile.data.runes.length) selectedRune = Math.max(0, currentFile.data.runes.length - 1);
    markChanged();
  }

  function updateRuneField(field: string, value: any) {
    if (!currentRune) return;
    currentRune[field] = value;
    markChanged();
  }

  // ── Effects helpers ─────────────────────────────────────────────────────
  function addEffect() {
    if (!currentRune) return;
    if (!currentRune.effects) currentRune.effects = [];
    currentRune.effects.push({ stat: "attackpower", baseValue: 1, valuePerLevel: 0.5 });
    markChanged();
  }
  function removeEffect(idx: number) { if (!currentRune) return; currentRune.effects.splice(idx, 1); markChanged(); }
  function updateEffect(idx: number, field: string, value: any) { if (!currentRune) return; currentRune.effects[idx][field] = field === "stat" ? value : parseFloat(value); markChanged(); }

  // ── Procs helpers ───────────────────────────────────────────────────────
  function addProc() {
    if (!currentRune) return;
    if (!currentRune.procs) currentRune.procs = [];
    currentRune.procs.push({ trigger: "onHit", baseChance: 0.1, chancePerLevel: 0.02, cooldownSeconds: 5, effectType: "shield", params: {} });
    markChanged();
  }
  function removeProc(idx: number) { if (!currentRune) return; currentRune.procs.splice(idx, 1); markChanged(); }
  function updateProc(idx: number, field: string, value: any) {
    if (!currentRune) return;
    const isFloat = ["baseChance", "chancePerLevel"].includes(field);
    const isInt = field === "cooldownSeconds";
    currentRune.procs[idx][field] = isFloat ? parseFloat(value) : isInt ? parseInt(value) : value;
    markChanged();
  }

  // ── Active Abilities helpers ────────────────────────────────────────────
  function addAbility() {
    if (!currentRune) return;
    if (!currentRune.activeAbilities) currentRune.activeAbilities = [];
    currentRune.activeAbilities.push({ id: "new-ability", nameLangKey: "", descriptionLangKey: "", defId: "", cooldownSeconds: 30, cost: 0, params: {}, paramsPerLevel: {} });
    markChanged();
  }
  function removeAbility(idx: number) { if (!currentRune) return; currentRune.activeAbilities.splice(idx, 1); markChanged(); }
  function updateAbility(idx: number, field: string, value: any) {
    if (!currentRune) return;
    const isFloat = field === "cost";
    const isInt = field === "cooldownSeconds";
    currentRune.activeAbilities[idx][field] = isFloat ? parseFloat(value) : isInt ? parseInt(value) : value;
    markChanged();
  }

  // ── Auras helpers ───────────────────────────────────────────────────────
  function addAura() {
    if (!currentRune) return;
    if (!currentRune.auras) currentRune.auras = [];
    currentRune.auras.push({ auraType: "repulsion", radius: 5, radiusPerLevel: 0.5, tickIntervalMs: 1000, params: {}, paramsPerLevel: {} });
    markChanged();
  }
  function removeAura(idx: number) { if (!currentRune) return; currentRune.auras.splice(idx, 1); markChanged(); }
  function updateAura(idx: number, field: string, value: any) {
    if (!currentRune) return;
    const isFloat = ["radius", "radiusPerLevel"].includes(field);
    const isInt = field === "tickIntervalMs";
    currentRune.auras[idx][field] = isFloat ? parseFloat(value) : isInt ? parseInt(value) : value;
    markChanged();
  }

  // ── Modifiers helpers ──────────────────────────────────────────────────
  function addModifier() {
    if (!currentRune) return;
    if (!currentRune.modifiers) currentRune.modifiers = [];
    currentRune.modifiers.push({ type: "unlock", targetAbility: "", paramMods: {}, paramModsPerLevel: {} });
    markChanged();
  }
  function removeModifier(idx: number) { if (!currentRune) return; currentRune.modifiers.splice(idx, 1); markChanged(); }
  function updateModifier(idx: number, field: string, value: any) {
    if (!currentRune) return;
    currentRune.modifiers[idx][field] = value;
    markChanged();
  }

  // ── Params helpers (shared for procs, abilities, auras, modifiers) ──────
  function addParam(target: any, key: string = "params") {
    if (!target) return;
    if (!target[key]) target[key] = {};
    const k = `param${Object.keys(target[key]).length + 1}`;
    target[key][k] = 0;
    markChanged();
  }
  function removeParam(target: any, paramKey: string, key: string = "params") {
    if (!target?.[key]) return;
    delete target[key][paramKey];
    markChanged();
  }
  function updateParamKey(target: any, oldKey: string, newKey: string, key: string = "params") {
    if (!target?.[key]) return;
    const val = target[key][oldKey];
    delete target[key][oldKey];
    target[key][newKey] = val;
    markChanged();
  }
  function updateParamValue(target: any, paramKey: string, value: any, key: string = "params") {
    if (!target?.[key]) return;
    target[key][paramKey] = parseFloat(value);
    markChanged();
  }

  /** Optional object/array field edited as JSON text (effects, sounds, procDef, auraDef, bossCurrency). */
  function jsonFieldText(value: any): string {
    return value === undefined || value === null ? "" : JSON.stringify(value, null, 2);
  }
  function setJsonField(target: any, key: string, text: string, errKey: string) {
    if (!target) return;
    const next = new Set(jsonErrors);
    if (text.trim() === "") { delete target[key]; next.delete(errKey); jsonErrors = next; markChanged(); return; }
    try { target[key] = parseJsonText(text); next.delete(errKey); markChanged(); }
    catch { next.add(errKey); }
    jsonErrors = next;
  }
  /** Optional string field: an empty value removes the key instead of writing "". */
  function setOptional(target: any, key: string, value: string) {
    if (!target) return;
    if (value.trim() === "") delete target[key]; else target[key] = value;
    markChanged();
  }

  /** Where the file sits relative to its config folder, e.g. "runes/bone-crown.json" or "runes.json (legacy)". */
  function fileLabel(path: string): string {
    const norm = path.replace(/\\/g, "/");
    const m = norm.match(/\/assets\/([^/]+)\/config\/(.+)$/);
    const rel = m ? m[2] : norm.split("/").pop() || norm;
    return rel === "runes.json" ? `runes.json (${t("runes.legacy", lang)})` : rel.replace(/^runes\//, "");
  }

  async function createRunesFile() {
    if (!modPath) return;
    try {
      const defaultData = { runes: [] };
      const name = newFileName.trim() || "runes";
      const newPath = await invoke<string>("create_runes_file", { modPath, data: defaultData, name });
      runeFiles = [...runeFiles, { path: newPath, data: defaultData }];
      savedText = { ...savedText, [newPath]: JSON.stringify(defaultData) };
      selectedFile = runeFiles.length - 1;
      selectedRune = 0;
      newFileName = "";
      error = "";
    } catch (e: any) { error = e?.message || e; }
  }

  const attunementColors: Record<string, string> = {
    void: "text-purple-400",
    fire: "text-orange-400",
    ice: "text-amber-400",
    storm: "text-yellow-400",
    bone: "text-zinc-100",
    sand: "text-orange-300",
    moon: "text-sky-300",
    neutral: "text-zinc-400",
  };

  $effect(() => { if (modPath) load(); });
  $effect(() => onEditorSave(save));
  $effect(() => onEditorHistory((entry, dir) => {
    const data = snapshotFor(entry, dir, scopeKey());
    if (data == null) return;
    runeFiles = (data as any).runeFiles; unsaved = true;
  }));
</script>

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100 flex items-center gap-2"><Hexagon size={16} class="text-purple-400" />{t("runes.runeEditor", lang)}</h2>
    {#if runeFiles.length > 0}
      <div class="flex flex-wrap gap-1 ml-3 min-w-0">
        {#each runeFiles as f, i}
          <button onclick={() => { if (selectedFile !== i) { selectedFile = i; selectedRune = 0; } }} title={f.path} class="px-2.5 py-1 rounded text-xs font-medium font-mono transition-colors {selectedFile === i ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{fileLabel(f.path)} <span class="text-[10px] text-zinc-500">({f.data?.runes?.length || 0})</span></button>
        {/each}
      </div>
    {/if}
    <div class="ml-auto flex items-center gap-2">
      {#if runeFiles.length > 0}
        <input type="text" bind:value={newFileName} placeholder={t("runes.newFileName", lang)} title={t("runes.newFileHint", lang)} onkeydown={(e) => { if (e.key === "Enter") createRunesFile(); }} class="w-36 text-xs font-mono bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5" />
        <button onclick={createRunesFile} title={t("runes.newFileHint", lang)} class="flex items-center gap-1 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-emerald-400 px-2 py-1.5 rounded-md text-xs font-medium transition-colors"><Plus size={13} />{t("runes.newFile", lang)}</button>
      {/if}
      <button onclick={load} disabled={loading} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if unsaved}<button onclick={save} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{t("common.save", lang)}</button>{/if}
    </div>
  </div>
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  {#if loading}
    <div class="flex-1 flex items-center justify-center text-zinc-500 text-sm"><RefreshCw size={16} class="animate-spin mr-2" /></div>
  {:else if currentFile}
    <div class="flex-1 flex overflow-hidden">
      <!-- Sidebar: rune list -->
      <div class="w-56 border-r border-zinc-800 bg-zinc-950 flex flex-col overflow-y-auto p-2 space-y-0.5">
        {#each currentRunes as rune, idx}
          <button onclick={() => { selectedRune = idx; if (!expandedRune.has(idx)) { expandedRune = new Set([...expandedRune, idx]); } }} class="w-full text-left px-3 py-2 rounded-md text-xs transition-colors {selectedRune === idx ? 'bg-purple-500/10 text-purple-400 border border-purple-500/30' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'}">
            <div class="flex items-center gap-1.5">
              <Hexagon size={12} class="shrink-0 {attunementColors[rune.attunement] || 'text-zinc-500'}" />
              <div class="flex-1 min-w-0">
                <span class="truncate block text-zinc-200">{resolveDisplayName("rune", rune.id, localizationData, lang) || rune.id}</span>
                <span class="font-mono text-[9px] text-zinc-600 truncate block">{rune.id}</span>
              </div>
              <span class="text-[9px] text-zinc-600 uppercase">{rune.type}</span>
            </div>
          </button>
        {/each}
        <button onclick={addRune} class="w-full flex items-center gap-1.5 px-3 py-2 rounded-md text-xs text-emerald-400 hover:bg-emerald-500/10 transition-colors mt-1"><Plus size={12} /> {t("runes.addRune", lang)}</button>
      </div>

      <!-- Main: rune editor -->
      <div class="flex-1 overflow-y-auto p-6">
        {#if currentRune}
          <div class="max-w-3xl space-y-4">
            <!-- Header -->
            <div class="flex items-center gap-3">
              <Hexagon size={20} class={attunementColors[currentRune.attunement] || "text-zinc-400"} />
              <h3 class="text-lg font-semibold text-zinc-100">{resolveDisplayName("rune", currentRune.id, localizationData, lang) || currentRune.id}</h3>
              <span class="text-[10px] font-mono text-zinc-500">{currentRune.id}</span>
              <span class="text-[10px] font-mono text-zinc-600 bg-zinc-900 border border-zinc-800 rounded px-1.5 py-0.5" title={currentFile.path}>{fileLabel(currentFile.path)}</span>
              <button onclick={() => removeRune(selectedRune)} class="ml-auto p-1.5 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded"><Trash2 size={14} /></button>
            </div>

            <!-- Basic fields -->
            <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">ID</span>
                <input type="text" value={currentRune.id || ""} onchange={(e) => updateRuneField("id", (e.target as HTMLInputElement).value)} class="w-full text-sm font-mono" placeholder="modid:rune-name" />
              </div>
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">Type</span>
                <select value={currentRune.type || "shard"} onchange={(e) => updateRuneField("type", (e.target as HTMLSelectElement).value)} class="w-full text-sm">
                  {#each RUNE_TYPES as rt}<option value={rt}>{rt}</option>{/each}
                </select>
              </div>
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">Rarity</span>
                <AutocompleteInput value={currentRune.rarity || ""} suggestions={RARITIES} placeholder="common" className="w-full text-sm font-mono" onchange={(v) => setOptional(currentRune, "rarity", v)} />
              </div>
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">Attunement</span>
                <AutocompleteInput value={currentRune.attunement || ""} suggestions={ATTUNEMENTS} placeholder="neutral" className="w-full text-sm font-mono" onchange={(v) => setOptional(currentRune, "attunement", v)} />
              </div>
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">Max Level</span>
                <input type="number" value={currentRune.maxLevel ?? 5} onchange={(e) => updateRuneField("maxLevel", parseInt((e.target as HTMLInputElement).value) || 5)} class="w-full text-sm" />
              </div>
              {#if currentRune.baseXpPerLevel !== undefined}
                <!-- Not a RuneDef field: the game ignores it. Shown only so existing data is not hidden. -->
                <div class="flex flex-col gap-0.5" title={t("runes.unusedField", lang)}>
                  <span class="text-[10px] text-zinc-600 uppercase font-semibold line-through">Base XP/Level</span>
                  <div class="flex gap-1">
                    <input type="number" value={currentRune.baseXpPerLevel} onchange={(e) => updateRuneField("baseXpPerLevel", parseInt((e.target as HTMLInputElement).value) || 0)} class="w-full text-sm opacity-60" />
                    <button onclick={() => { delete currentRune.baseXpPerLevel; markChanged(); }} class="p-1 text-zinc-500 hover:text-red-400" title={t("runes.unusedField", lang)}><X size={12} /></button>
                  </div>
                </div>
              {/if}
            </div>

            <!-- Lang keys -->
            <div class="grid grid-cols-2 gap-3">
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">Name Lang Key</span>
                <LangKeySelect value={currentRune.nameLangKey || ""} {lang} {localizationData} onchange={(v) => updateRuneField("nameLangKey", v)} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
              </div>
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">Description Lang Key</span>
                <LangKeySelect value={currentRune.descriptionLangKey || ""} {lang} {localizationData} onchange={(v) => updateRuneField("descriptionLangKey", v)} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
              </div>
            </div>

            <!-- Advanced fields -->
            <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">Compatible Core</span>
                <AutocompleteInput value={currentRune.compatibleCore || ""} suggestions={coreRuneIds} placeholder="modid:core-id" className="w-full text-sm font-mono" onchange={(v) => updateRuneField("compatibleCore", v)} />
              </div>
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">Core Level Bonus</span>
                <input type="number" value={currentRune.coreLevelBonus ?? 0} onchange={(e) => updateRuneField("coreLevelBonus", parseInt((e.target as HTMLInputElement).value) || 0)} class="w-full text-sm" />
              </div>
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">Particle Color</span>
                <div class="flex gap-2">
                  <input type="color" value={currentRune.particleColor ? (() => { const p = currentRune.particleColor.split(",").map(Number); if (p.length >= 3) return `#${p[0].toString(16).padStart(2,"0")}${p[1].toString(16).padStart(2,"0")}${p[2].toString(16).padStart(2,"0")}`; return "#ffffff"; })() : "#ffffff"} onchange={(e) => { const h = (e.target as HTMLInputElement).value.replace("#",""); const r = parseInt(h.substring(0,2),16); const g = parseInt(h.substring(2,4),16); const b = parseInt(h.substring(4,6),16); updateRuneField("particleColor", `${r},${g},${b},255`); }} class="w-10 h-8 rounded border border-zinc-700 bg-zinc-950 cursor-pointer" />
                  <input type="text" value={currentRune.particleColor || ""} onchange={(e) => updateRuneField("particleColor", (e.target as HTMLInputElement).value)} class="flex-1 text-sm font-mono" placeholder="r,g,b,a" />
                </div>
              </div>
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">Cast Style</span>
                <select value={currentRune.castStyle || ""} onchange={(e) => updateRuneField("castStyle", (e.target as HTMLSelectElement).value)} class="w-full text-sm">
                  <option value="">—</option>
                  {#each CAST_STYLES as cs}<option value={cs}>{cs}</option>{/each}
                </select>
              </div>
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">Icon Type</span>
                <AutocompleteInput value={currentRune.iconType || ""} suggestions={ICON_TYPES} placeholder="—" className="w-full text-sm font-mono" onchange={(v) => setOptional(currentRune, "iconType", v)} />
              </div>
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">Icon Asset</span>
                <input type="text" value={currentRune.iconAsset || ""} onchange={(e) => setOptional(currentRune, "iconAsset", (e.target as HTMLInputElement).value)} class="w-full text-sm font-mono" placeholder="modid:textures/gui/runes/x.png" title={t("runes.iconAssetHint", lang)} />
              </div>
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">Fixed Aspect Slots</span>
                <input type="number" value={currentRune.fixedAspectSlots ?? ""} onchange={(e) => { const v = (e.target as HTMLInputElement).value; if (v) updateRuneField("fixedAspectSlots", parseInt(v)); else { delete currentRune.fixedAspectSlots; markChanged(); } }} class="w-full text-sm" placeholder="—" />
              </div>
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">Fixed Ability Slots</span>
                <input type="number" value={currentRune.fixedAbilitySlots ?? ""} onchange={(e) => { const v = (e.target as HTMLInputElement).value; if (v) updateRuneField("fixedAbilitySlots", parseInt(v)); else { delete currentRune.fixedAbilitySlots; markChanged(); } }} class="w-full text-sm" placeholder="—" />
              </div>
              <div class="flex items-end pb-1">
                <BoolToggle value={currentRune.noEquipCooldown || false} onchange={(v) => updateRuneField("noEquipCooldown", v)} label="No Equip Cooldown" description={t("runes.skipEquipCooldown", lang)} />
              </div>
              <div class="flex items-end pb-1">
                <BoolToggle value={currentRune.abilitiesFromAspects || false} onchange={(v) => { if (v) currentRune.abilitiesFromAspects = true; else delete currentRune.abilitiesFromAspects; markChanged(); }} label="Abilities From Aspects" description={t("runes.abilitiesFromAspects", lang)} />
              </div>
            </div>

            {#if currentRune.type === "core" || currentRune.bossCurrency}
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">Boss Currency <span class="normal-case font-normal text-zinc-600">— {t("runes.bossCurrencyHint", lang)}</span></span>
                <textarea value={jsonFieldText(currentRune.bossCurrency)} onchange={(e) => setJsonField(currentRune, "bossCurrency", (e.target as HTMLTextAreaElement).value, "bossCurrency")} rows={Math.min(10, Math.max(2, jsonFieldText(currentRune.bossCurrency).split("\n").length))} placeholder={'{ "albase:trial:*": { "amount": 12, "tierAmounts": { "1": 12 }, "fallback": false } }'} class="w-full text-[10px] font-mono bg-zinc-800 border rounded px-1.5 py-0.5 {jsonErrors.has("bossCurrency") ? 'border-red-500/70' : 'border-zinc-700'}"></textarea>
              </div>
            {/if}

            <!-- Case section -->
            <div class="border border-zinc-800 rounded-lg overflow-hidden">
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <!-- svelte-ignore a11y_click_events_have_key_events -->
              <div onclick={() => toggleSection("case")} class="w-full flex items-center gap-2 px-4 py-2.5 bg-zinc-900/50 hover:bg-zinc-900 transition-colors cursor-pointer">
                {#if expandedSection.has("case")}<ChevronDown size={14} class="text-zinc-500" />{:else}<ChevronRight size={14} class="text-zinc-500" />{/if}
                <span class="text-sm font-semibold text-zinc-200">{t("runes.caseOpening", lang)}</span>
                {#if currentRune.case}<span class="text-[10px] text-emerald-400 ml-auto">●</span>{:else}<span class="text-[10px] text-zinc-600 ml-auto">{t("achievements.none", lang)}</span>{/if}
              </div>
              {#if expandedSection.has("case")}
                <div class="p-3 space-y-2">
                  {#if currentRune.case}
                    <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase">Cost</span>
                        <input type="number" value={currentRune.case.cost ?? 1} onchange={(e) => { const v = parseInt((e.target as HTMLInputElement).value); currentRune.case.cost = Number.isFinite(v) ? v : 1; markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase">Open Duration (s)</span>
                        <input type="number" step="0.1" value={currentRune.case.openDurationSeconds ?? 5} onchange={(e) => { const v = parseFloat((e.target as HTMLInputElement).value); currentRune.case.openDurationSeconds = Number.isFinite(v) ? v : 5; markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase">Title Lang Key</span>
                        <LangKeySelect value={currentRune.case.titleLangKey || ""} {lang} {localizationData} onchange={(v) => { currentRune.case.titleLangKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                      </div>
                    </div>
                    <div class="border-t border-zinc-800 pt-2">
                      <div class="flex items-center justify-between mb-1">
                        <span class="text-[9px] text-zinc-500 uppercase font-semibold">Reward Rune IDs</span>
                        <button onclick={() => { if (!currentRune.case.rewardRuneIds) currentRune.case.rewardRuneIds = []; currentRune.case.rewardRuneIds.push(""); markChanged(); }} class="text-emerald-400 hover:text-emerald-300"><Plus size={10} /></button>
                      </div>
                      {#each currentRune.case.rewardRuneIds || [] as rid, rIdx}
                        <div class="flex items-center gap-1.5 mb-1">
                          <AutocompleteInput value={rid} suggestions={allRuneIds} placeholder="modid:rune-id" className="flex-1 text-[10px] font-mono bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5" onchange={(v) => { currentRune.case.rewardRuneIds[rIdx] = v; markChanged(); }} />
                          <button onclick={() => { currentRune.case.rewardRuneIds.splice(rIdx, 1); markChanged(); }} class="p-0.5 text-zinc-500 hover:text-red-400"><X size={10} /></button>
                        </div>
                      {/each}
                    </div>
                    <button onclick={() => { delete currentRune.case; markChanged(); runeFiles = [...runeFiles]; }} class="text-[10px] text-red-400 hover:text-red-300">{t("runes.removeCase", lang)}</button>
                  {:else}
                    <button onclick={() => { currentRune.case = { cost: 1, openDurationSeconds: 5, rewardRuneIds: [] }; markChanged(); runeFiles = [...runeFiles]; }} class="text-xs text-emerald-400 hover:text-emerald-300">+ {t("runes.addCase", lang)}</button>
                  {/if}
                </div>
              {/if}
            </div>

            <!-- Effects section -->
            <div class="border border-zinc-800 rounded-lg overflow-hidden">
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <!-- svelte-ignore a11y_click_events_have_key_events -->
              <div onclick={() => toggleSection("effects")} class="w-full flex items-center gap-2 px-4 py-2.5 bg-zinc-900/50 hover:bg-zinc-900 transition-colors cursor-pointer">
                {#if expandedSection.has("effects")}<ChevronDown size={14} class="text-zinc-500" />{:else}<ChevronRight size={14} class="text-zinc-500" />{/if}
                <Sparkles size={14} class="text-amber-400" />
                <span class="text-sm font-semibold text-zinc-200">{t("runes.statEffects", lang)}</span>
                <span class="text-[10px] text-zinc-500 ml-auto">({currentRune.effects?.length || 0})</span>
                <button onclick={(e) => { e.stopPropagation(); addEffect(); }} class="ml-2 flex items-center gap-0.5 text-emerald-400 hover:text-emerald-300 text-xs"><Plus size={12} /></button>
              </div>
              {#if expandedSection.has("effects")}
                <div class="p-3 space-y-2">
                  {#each currentRune.effects || [] as eff, idx}
                    <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-3 py-2">
                      <select value={eff.stat || ""} onchange={(e) => updateEffect(idx, "stat", (e.target as HTMLSelectElement).value)} class="text-xs font-mono bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-amber-400 flex-1">
                        {#each STAT_KEYS as sk}<option value={sk}>{sk}</option>{/each}
                        {#if eff.stat && !STAT_KEYS.includes(eff.stat)}<option value={eff.stat}>{eff.stat}</option>{/if}
                      </select>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500">Base</span>
                        <input type="number" step="0.1" value={eff.baseValue ?? 0} onchange={(e) => updateEffect(idx, "baseValue", (e.target as HTMLInputElement).value)} class="w-20 text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500">/Level</span>
                        <input type="number" step="0.1" value={eff.valuePerLevel ?? 0} onchange={(e) => updateEffect(idx, "valuePerLevel", (e.target as HTMLInputElement).value)} class="w-20 text-xs" />
                      </div>
                      <button onclick={() => removeEffect(idx)} class="p-1 text-zinc-500 hover:text-red-400 rounded"><X size={12} /></button>
                    </div>
                  {/each}
                  {#if (currentRune.effects || []).length === 0}
                    <div class="text-xs text-zinc-600 italic py-2 text-center">{t("item.noEffects", lang)}</div>
                  {/if}
                </div>
              {/if}
            </div>

            <!-- Procs section -->
            <div class="border border-zinc-800 rounded-lg overflow-hidden">
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <!-- svelte-ignore a11y_click_events_have_key_events -->
              <div onclick={() => toggleSection("procs")} class="w-full flex items-center gap-2 px-4 py-2.5 bg-zinc-900/50 hover:bg-zinc-900 transition-colors cursor-pointer">
                {#if expandedSection.has("procs")}<ChevronDown size={14} class="text-zinc-500" />{:else}<ChevronRight size={14} class="text-zinc-500" />{/if}
                <Zap size={14} class="text-yellow-400" />
                <span class="text-sm font-semibold text-zinc-200">{t("runes.procs", lang)}</span>
                <span class="text-[10px] text-zinc-500 ml-auto">({currentRune.procs?.length || 0})</span>
                <button onclick={(e) => { e.stopPropagation(); addProc(); }} class="ml-2 flex items-center gap-0.5 text-emerald-400 hover:text-emerald-300 text-xs"><Plus size={12} /></button>
              </div>
              {#if expandedSection.has("procs")}
                <div class="p-3 space-y-2">
                  {#each currentRune.procs || [] as proc, idx}
                    <div class="bg-zinc-900 border border-zinc-800 rounded p-3 space-y-2">
                      <div class="flex items-center gap-2">
                        <select value={proc.trigger || ""} onchange={(e) => updateProc(idx, "trigger", (e.target as HTMLSelectElement).value)} class="text-xs font-mono bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-amber-400">
                          {#each PROC_TRIGGERS as pt}<option value={pt}>{pt}</option>{/each}
                          {#if proc.trigger && !PROC_TRIGGERS.includes(proc.trigger)}<option value={proc.trigger}>{proc.trigger}</option>{/if}
                        </select>
                        <div class="w-44"><AutocompleteInput value={proc.effectType || ""} suggestions={PROC_EFFECTS} placeholder="effectType" className="text-xs font-mono bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-orange-400" onchange={(v) => updateProc(idx, "effectType", v)} /></div>
                        <button onclick={() => removeProc(idx)} class="ml-auto p-1 text-zinc-500 hover:text-red-400 rounded"><X size={12} /></button>
                      </div>
                      <div class="grid grid-cols-3 gap-2">
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500">Base Chance</span>
                          <input type="number" step="0.01" value={proc.baseChance ?? 0.1} onchange={(e) => updateProc(idx, "baseChance", (e.target as HTMLInputElement).value)} class="w-full text-xs" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500">Chance/Level</span>
                          <input type="number" step="0.01" value={proc.chancePerLevel ?? 0.02} onchange={(e) => updateProc(idx, "chancePerLevel", (e.target as HTMLInputElement).value)} class="w-full text-xs" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500">Cooldown (s)</span>
                          <input type="number" value={proc.cooldownSeconds ?? 5} onchange={(e) => updateProc(idx, "cooldownSeconds", (e.target as HTMLInputElement).value)} class="w-full text-xs" />
                        </div>
                      </div>
                      <!-- Params -->
                      <div class="border-t border-zinc-800 pt-2">
                        <div class="flex items-center gap-2 mb-1">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Params</span>
                          <button onclick={() => addParam(proc, "params")} class="text-emerald-400 hover:text-emerald-300"><Plus size={10} /></button>
                        </div>
                        {#each Object.entries(proc.params || {}) as [pk, pv]}
                          <div class="flex items-center gap-1.5 mb-1">
                            <input type="text" value={pk} onchange={(e) => updateParamKey(proc, pk, (e.target as HTMLInputElement).value, "params")} class="w-28 text-[10px] font-mono bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5" />
                            <input type="number" step="0.1" value={pv as number} onchange={(e) => updateParamValue(proc, pk, (e.target as HTMLInputElement).value, "params")} class="w-20 text-[10px]" />
                            <button onclick={() => removeParam(proc, pk, "params")} class="p-0.5 text-zinc-500 hover:text-red-400"><X size={10} /></button>
                          </div>
                        {/each}
                      </div>
                    </div>
                  {/each}
                  {#if (currentRune.procs || []).length === 0}
                    <div class="text-xs text-zinc-600 italic py-2 text-center">{t("runes.noProcs", lang)}</div>
                  {/if}
                </div>
              {/if}
            </div>

            <!-- Active Abilities section -->
            <div class="border border-zinc-800 rounded-lg overflow-hidden">
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <!-- svelte-ignore a11y_click_events_have_key_events -->
              <div onclick={() => toggleSection("abilities")} class="w-full flex items-center gap-2 px-4 py-2.5 bg-zinc-900/50 hover:bg-zinc-900 transition-colors cursor-pointer">
                {#if expandedSection.has("abilities")}<ChevronDown size={14} class="text-zinc-500" />{:else}<ChevronRight size={14} class="text-zinc-500" />{/if}
                <Flame size={14} class="text-orange-400" />
                <span class="text-sm font-semibold text-zinc-200">{t("runes.activeAbilities", lang)}</span>
                <span class="text-[10px] text-zinc-500 ml-auto">({currentRune.activeAbilities?.length || 0})</span>
                <button onclick={(e) => { e.stopPropagation(); addAbility(); }} class="ml-2 flex items-center gap-0.5 text-emerald-400 hover:text-emerald-300 text-xs"><Plus size={12} /></button>
              </div>
              {#if expandedSection.has("abilities")}
                <div class="p-3 space-y-2">
                  {#each currentRune.activeAbilities || [] as ab, idx}
                    <div class="bg-zinc-900 border border-zinc-800 rounded p-3 space-y-2">
                      <div class="flex items-center gap-2">
                        <input type="text" value={ab.id || ""} onchange={(e) => updateAbility(idx, "id", (e.target as HTMLInputElement).value)} class="text-xs font-mono bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-amber-400 flex-1" placeholder="ability-id" list="ability-ids" />
                        <button onclick={() => removeAbility(idx)} class="p-1 text-zinc-500 hover:text-red-400 rounded"><X size={12} /></button>
                      </div>
                      <div class="grid grid-cols-2 gap-2">
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500" title={t("runes.defIdHint", lang)}>Def ID <span class="text-zinc-600">(config/abilities)</span></span>
                          <AutocompleteInput value={ab.defId || ""} suggestions={abilityDefIds} placeholder="ability def id" className="w-full text-xs font-mono bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-emerald-400" onchange={(v) => setOptional(ab, "defId", v)} />
                        </div>
                        <div class="flex flex-col gap-0.5 {ab.defId ? 'opacity-50' : ''}">
                          <span class="text-[9px] text-zinc-500" title={t("runes.abilityTypeHint", lang)}>Ability Type{#if ab.defId} <span class="text-zinc-600">({t("runes.ignoredWithDefId", lang)})</span>{/if}</span>
                          <AutocompleteInput value={ab.abilityType || ""} suggestions={ABILITY_TYPES} placeholder="abilityType" className="w-full text-xs font-mono bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-orange-400" onchange={(v) => setOptional(ab, "abilityType", v)} />
                        </div>
                      </div>
                      <div class="grid grid-cols-2 gap-2">
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500">Name Lang Key</span>
                          <LangKeySelect value={ab.nameLangKey || ""} {lang} {localizationData} onchange={(v) => updateAbility(idx, "nameLangKey", v)} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500">Description Lang Key</span>
                          <LangKeySelect value={ab.descriptionLangKey || ""} {lang} {localizationData} onchange={(v) => updateAbility(idx, "descriptionLangKey", v)} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                        </div>
                      </div>
                      <div class="grid grid-cols-2 gap-2">
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500">Cooldown (s)</span>
                          <input type="number" value={ab.cooldownSeconds ?? 30} onchange={(e) => updateAbility(idx, "cooldownSeconds", (e.target as HTMLInputElement).value)} class="w-full text-xs" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500">Cost</span>
                          <input type="number" step="0.1" value={ab.cost ?? 0} onchange={(e) => updateAbility(idx, "cost", (e.target as HTMLInputElement).value)} class="w-full text-xs" />
                        </div>
                      </div>
                      <div class="grid grid-cols-3 gap-2">
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500">Unlock Level</span>
                          <input type="number" value={ab.unlockLevel ?? 1} onchange={(e) => updateAbility(idx, "unlockLevel", parseInt((e.target as HTMLInputElement).value) || 1)} class="w-full text-xs" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500">Cooldown/Level</span>
                          <input type="number" step="0.1" value={ab.cooldownPerLevel ?? 0} onchange={(e) => updateAbility(idx, "cooldownPerLevel", parseFloat((e.target as HTMLInputElement).value) || 0)} class="w-full text-xs" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500">Cast Time (s)</span>
                          <input type="number" step="0.1" value={ab.castTimeSec ?? 0} onchange={(e) => updateAbility(idx, "castTimeSec", parseFloat((e.target as HTMLInputElement).value) || 0)} class="w-full text-xs" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500">Cast Time/Level</span>
                          <input type="number" step="0.1" value={ab.castTimePerLevel ?? 0} onchange={(e) => updateAbility(idx, "castTimePerLevel", parseFloat((e.target as HTMLInputElement).value) || 0)} class="w-full text-xs" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500">Particle Color</span>
                          <div class="flex gap-1">
                            <input type="color" value={ab.particleColor ? (() => { const p = ab.particleColor.split(",").map(Number); if (p.length >= 3) return `#${p[0].toString(16).padStart(2,"0")}${p[1].toString(16).padStart(2,"0")}${p[2].toString(16).padStart(2,"0")}`; return "#ffffff"; })() : "#ffffff"} onchange={(e) => { const h = (e.target as HTMLInputElement).value.replace("#",""); const r = parseInt(h.substring(0,2),16); const g = parseInt(h.substring(2,4),16); const b = parseInt(h.substring(4,6),16); updateAbility(idx, "particleColor", `${r},${g},${b},255`); }} class="w-8 h-7 rounded border border-zinc-700 bg-zinc-950 cursor-pointer" />
                            <input type="text" value={ab.particleColor || ""} onchange={(e) => updateAbility(idx, "particleColor", (e.target as HTMLInputElement).value)} class="flex-1 text-xs font-mono" placeholder="r,g,b,a" />
                          </div>
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500">Cast Style</span>
                          <select value={ab.castStyle || ""} onchange={(e) => updateAbility(idx, "castStyle", (e.target as HTMLSelectElement).value)} class="w-full text-xs">
                            <option value="">—</option>
                            {#each CAST_STYLES as cs}<option value={cs}>{cs}</option>{/each}
                          </select>
                        </div>
                      </div>
                      <div class="grid grid-cols-2 gap-2">
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500">Cast Sound</span>
                          <input type="text" value={ab.castSound || ""} onchange={(e) => setOptional(ab, "castSound", (e.target as HTMLInputElement).value)} class="w-full text-xs font-mono" placeholder="modid:sounds/..." />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500">Icon Asset</span>
                          <input type="text" value={ab.iconAsset || ""} onchange={(e) => setOptional(ab, "iconAsset", (e.target as HTMLInputElement).value)} class="w-full text-xs font-mono" placeholder="modid:textures/gui/runes/x.png" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500" title={t("runes.encounterHint", lang)}>Encounter ID</span>
                          <AutocompleteInput value={ab.encounterId || ""} suggestions={encounterIds} placeholder="—" className="w-full text-xs font-mono" onchange={(v) => setOptional(ab, "encounterId", v)} />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500" title={t("runes.encounterHint", lang)}>Encounter IDs <span class="text-zinc-600">(a, b, c)</span></span>
                          <input type="text" value={(ab.encounterIds || []).join(", ")} onchange={(e) => { const list = (e.target as HTMLInputElement).value.split(",").map((x) => x.trim()).filter(Boolean); if (list.length) ab.encounterIds = list; else delete ab.encounterIds; markChanged(); }} class="w-full text-xs font-mono" placeholder="—" />
                        </div>
                      </div>
                      <div class="flex items-center gap-4">
                        <BoolToggle value={ab.locked || false} onchange={(v) => updateAbility(idx, "locked", v)} label="Locked" description={t("runes.lockedByDefault", lang)} />
                      </div>
                      <div class="grid grid-cols-2 gap-2 border-t border-zinc-800 pt-2">
                        <div class="flex flex-col gap-0.5 {ab.defId ? 'opacity-50' : ''}">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold" title={t("runes.inlineEffectsHint", lang)}>Effects (JSON){#if ab.defId} <span class="normal-case font-normal text-zinc-600">({t("runes.ignoredWithDefId", lang)})</span>{/if}</span>
                          <textarea value={jsonFieldText(ab.effects)} onchange={(e) => setJsonField(ab, "effects", (e.target as HTMLTextAreaElement).value, `ab-effects-${idx}`)} rows={Math.min(10, Math.max(2, jsonFieldText(ab.effects).split("\n").length))} placeholder={'[{ "type": "Dash", "args": { "dashMs": 400 } }]'} class="w-full text-[10px] font-mono bg-zinc-800 border rounded px-1.5 py-0.5 {jsonErrors.has(`ab-effects-${idx}`) ? 'border-red-500/70' : 'border-zinc-700'}"></textarea>
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold" title={t("runes.soundsHint", lang)}>Sounds (JSON)</span>
                          <textarea value={jsonFieldText(ab.sounds)} onchange={(e) => setJsonField(ab, "sounds", (e.target as HTMLTextAreaElement).value, `ab-sounds-${idx}`)} rows={Math.min(10, Math.max(2, jsonFieldText(ab.sounds).split("\n").length))} placeholder={'{ "sound": "modid:sounds/...", "hitSound": "..." }'} class="w-full text-[10px] font-mono bg-zinc-800 border rounded px-1.5 py-0.5 {jsonErrors.has(`ab-sounds-${idx}`) ? 'border-red-500/70' : 'border-zinc-700'}"></textarea>
                        </div>
                      </div>
                      <!-- Params -->
                      <div class="border-t border-zinc-800 pt-2">
                        <div class="flex items-center gap-2 mb-1">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Params</span>
                          <button onclick={() => addParam(ab, "params")} class="text-emerald-400 hover:text-emerald-300"><Plus size={10} /></button>
                        </div>
                        {#each Object.entries(ab.params || {}) as [pk, pv]}
                          <div class="flex items-center gap-1.5 mb-1">
                            <input type="text" value={pk} onchange={(e) => updateParamKey(ab, pk, (e.target as HTMLInputElement).value, "params")} class="w-28 text-[10px] font-mono bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5" />
                            <input type="number" step="0.1" value={pv as number} onchange={(e) => updateParamValue(ab, pk, (e.target as HTMLInputElement).value, "params")} class="w-20 text-[10px]" />
                            <button onclick={() => removeParam(ab, pk, "params")} class="p-0.5 text-zinc-500 hover:text-red-400"><X size={10} /></button>
                          </div>
                        {/each}
                      </div>
                      <!-- ParamsPerLevel -->
                      <div class="border-t border-zinc-800 pt-2">
                        <div class="flex items-center gap-2 mb-1">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Params Per Level</span>
                          <button onclick={() => addParam(ab, "paramsPerLevel")} class="text-emerald-400 hover:text-emerald-300"><Plus size={10} /></button>
                        </div>
                        {#each Object.entries(ab.paramsPerLevel || {}) as [pk, pv]}
                          <div class="flex items-center gap-1.5 mb-1">
                            <input type="text" value={pk} onchange={(e) => updateParamKey(ab, pk, (e.target as HTMLInputElement).value, "paramsPerLevel")} class="w-28 text-[10px] font-mono bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5" />
                            <input type="number" step="0.1" value={pv as number} onchange={(e) => updateParamValue(ab, pk, (e.target as HTMLInputElement).value, "paramsPerLevel")} class="w-20 text-[10px]" />
                            <button onclick={() => removeParam(ab, pk, "paramsPerLevel")} class="p-0.5 text-zinc-500 hover:text-red-400"><X size={10} /></button>
                          </div>
                        {/each}
                      </div>
                    </div>
                  {/each}
                  {#if (currentRune.activeAbilities || []).length === 0}
                    <div class="text-xs text-zinc-600 italic py-2 text-center">{t("runes.noActiveAbilities", lang)}</div>
                  {/if}
                </div>
              {/if}
            </div>

            <!-- Auras section -->
            <div class="border border-zinc-800 rounded-lg overflow-hidden">
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <!-- svelte-ignore a11y_click_events_have_key_events -->
              <div onclick={() => toggleSection("auras")} class="w-full flex items-center gap-2 px-4 py-2.5 bg-zinc-900/50 hover:bg-zinc-900 transition-colors cursor-pointer">
                {#if expandedSection.has("auras")}<ChevronDown size={14} class="text-zinc-500" />{:else}<ChevronRight size={14} class="text-zinc-500" />{/if}
                <Shield size={14} class="text-amber-400" />
                <span class="text-sm font-semibold text-zinc-200">{t("runes.auras", lang)}</span>
                <span class="text-[10px] text-zinc-500 ml-auto">({currentRune.auras?.length || 0})</span>
                <button onclick={(e) => { e.stopPropagation(); addAura(); }} class="ml-2 flex items-center gap-0.5 text-emerald-400 hover:text-emerald-300 text-xs"><Plus size={12} /></button>
              </div>
              {#if expandedSection.has("auras")}
                <div class="p-3 space-y-2">
                  {#each currentRune.auras || [] as aura, idx}
                    <div class="bg-zinc-900 border border-zinc-800 rounded p-3 space-y-2">
                      <div class="flex items-center gap-2">
                        <div class="flex-1"><AutocompleteInput value={aura.auraType || ""} suggestions={AURA_TYPES} placeholder="auraType" className="text-xs font-mono bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-amber-400" onchange={(v) => updateAura(idx, "auraType", v)} /></div>
                        <button onclick={() => removeAura(idx)} class="p-1 text-zinc-500 hover:text-red-400 rounded"><X size={12} /></button>
                      </div>
                      <div class="grid grid-cols-3 gap-2">
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500">Radius</span>
                          <input type="number" step="0.5" value={aura.radius ?? 5} onchange={(e) => updateAura(idx, "radius", (e.target as HTMLInputElement).value)} class="w-full text-xs" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500">Radius/Level</span>
                          <input type="number" step="0.1" value={aura.radiusPerLevel ?? 0.5} onchange={(e) => updateAura(idx, "radiusPerLevel", (e.target as HTMLInputElement).value)} class="w-full text-xs" />
                        </div>
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500">Tick (ms)</span>
                          <input type="number" value={aura.tickIntervalMs ?? 1000} onchange={(e) => updateAura(idx, "tickIntervalMs", (e.target as HTMLInputElement).value)} class="w-full text-xs" />
                        </div>
                      </div>
                      <!-- Params -->
                      <div class="border-t border-zinc-800 pt-2">
                        <div class="flex items-center gap-2 mb-1">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Params</span>
                          <button onclick={() => addParam(aura, "params")} class="text-emerald-400 hover:text-emerald-300"><Plus size={10} /></button>
                        </div>
                        {#each Object.entries(aura.params || {}) as [pk, pv]}
                          <div class="flex items-center gap-1.5 mb-1">
                            <input type="text" value={pk} onchange={(e) => updateParamKey(aura, pk, (e.target as HTMLInputElement).value, "params")} class="w-28 text-[10px] font-mono bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5" />
                            <input type="number" step="0.1" value={pv as number} onchange={(e) => updateParamValue(aura, pk, (e.target as HTMLInputElement).value, "params")} class="w-20 text-[10px]" />
                            <button onclick={() => removeParam(aura, pk, "params")} class="p-0.5 text-zinc-500 hover:text-red-400"><X size={10} /></button>
                          </div>
                        {/each}
                      </div>
                      <!-- ParamsPerLevel -->
                      <div class="border-t border-zinc-800 pt-2">
                        <div class="flex items-center gap-2 mb-1">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Params Per Level</span>
                          <button onclick={() => addParam(aura, "paramsPerLevel")} class="text-emerald-400 hover:text-emerald-300"><Plus size={10} /></button>
                        </div>
                        {#each Object.entries(aura.paramsPerLevel || {}) as [pk, pv]}
                          <div class="flex items-center gap-1.5 mb-1">
                            <input type="text" value={pk} onchange={(e) => updateParamKey(aura, pk, (e.target as HTMLInputElement).value, "paramsPerLevel")} class="w-28 text-[10px] font-mono bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5" />
                            <input type="number" step="0.1" value={pv as number} onchange={(e) => updateParamValue(aura, pk, (e.target as HTMLInputElement).value, "paramsPerLevel")} class="w-20 text-[10px]" />
                            <button onclick={() => removeParam(aura, pk, "paramsPerLevel")} class="p-0.5 text-zinc-500 hover:text-red-400"><X size={10} /></button>
                          </div>
                        {/each}
                      </div>
                    </div>
                  {/each}
                  {#if (currentRune.auras || []).length === 0}
                    <div class="text-xs text-zinc-600 italic py-2 text-center">{t("runes.noAuras", lang)}</div>
                  {/if}
                </div>
              {/if}
            </div>

            <!-- Modifiers section -->
            <div class="border border-zinc-800 rounded-lg overflow-hidden">
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <!-- svelte-ignore a11y_click_events_have_key_events -->
              <div onclick={() => toggleSection("modifiers")} class="w-full flex items-center gap-2 px-4 py-2.5 bg-zinc-900/50 hover:bg-zinc-900 transition-colors cursor-pointer">
                {#if expandedSection.has("modifiers")}<ChevronDown size={14} class="text-zinc-500" />{:else}<ChevronRight size={14} class="text-zinc-500" />{/if}
                <Sparkles size={14} class="text-amber-400" />
                <span class="text-sm font-semibold text-zinc-200">{t("runes.shardModifiers", lang)}</span>
                <span class="text-[10px] text-zinc-500 ml-auto">({currentRune.modifiers?.length || 0})</span>
                <button onclick={(e) => { e.stopPropagation(); addModifier(); }} class="ml-2 flex items-center gap-0.5 text-emerald-400 hover:text-emerald-300 text-xs"><Plus size={12} /></button>
              </div>
              {#if expandedSection.has("modifiers")}
                <div class="p-3 space-y-2">
                  {#each currentRune.modifiers || [] as mod, idx}
                    <div class="bg-zinc-900 border border-zinc-800 rounded p-3 space-y-2">
                      <div class="flex items-center gap-2">
                        <select value={mod.type || ""} onchange={(e) => updateModifier(idx, "type", (e.target as HTMLSelectElement).value)} class="text-xs font-mono bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-amber-400 flex-1">
                          {#each MODIFIER_TYPES as mt}<option value={mt}>{mt}</option>{/each}
                          {#if mod.type && !MODIFIER_TYPES.includes(mod.type)}<option value={mod.type}>{mod.type}</option>{/if}
                        </select>
                        <button onclick={() => removeModifier(idx)} class="p-1 text-zinc-500 hover:text-red-400 rounded"><X size={12} /></button>
                      </div>
                      {#if ["unlock", "lock", "enhance", "modify", "reducecooldown"].includes((mod.type || "").toLowerCase())}
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Target Ability</span>
                          <AutocompleteInput value={mod.targetAbility || ""} suggestions={coreAbilityIds} placeholder="ability id" className="w-full text-xs font-mono bg-zinc-800 border border-zinc-700 rounded px-2 py-1" onchange={(v) => updateModifier(idx, "targetAbility", v)} />
                        </div>
                      {/if}
                      {#if (mod.type || "").toLowerCase() === "addproc" || mod.procDef}
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Proc Def (JSON)</span>
                          <textarea value={jsonFieldText(mod.procDef)} onchange={(e) => setJsonField(mod, "procDef", (e.target as HTMLTextAreaElement).value, `mod-proc-${idx}`)} rows={Math.min(10, Math.max(3, jsonFieldText(mod.procDef).split("\n").length))} placeholder={'{ "trigger": "onKill", "baseChance": 0.25, "cooldownSeconds": 5, "effectType": "voidZone", "params": {} }'} class="w-full text-[10px] font-mono bg-zinc-800 border rounded px-1.5 py-0.5 {jsonErrors.has(`mod-proc-${idx}`) ? 'border-red-500/70' : 'border-zinc-700'}"></textarea>
                        </div>
                      {/if}
                      {#if (mod.type || "").toLowerCase() === "addaura" || mod.auraDef}
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Aura Def (JSON)</span>
                          <textarea value={jsonFieldText(mod.auraDef)} onchange={(e) => setJsonField(mod, "auraDef", (e.target as HTMLTextAreaElement).value, `mod-aura-${idx}`)} rows={Math.min(10, Math.max(3, jsonFieldText(mod.auraDef).split("\n").length))} placeholder={'{ "auraType": "repulsion", "radius": 5, "radiusPerLevel": 0.5, "tickIntervalMs": 1000, "params": {} }'} class="w-full text-[10px] font-mono bg-zinc-800 border rounded px-1.5 py-0.5 {jsonErrors.has(`mod-aura-${idx}`) ? 'border-red-500/70' : 'border-zinc-700'}"></textarea>
                        </div>
                      {/if}
                      {#if ["enhance", "modify", "reducecooldown"].includes((mod.type || "").toLowerCase())}
                        <div class="border-t border-zinc-800 pt-2">
                          <div class="flex items-center gap-2 mb-1">
                            <span class="text-[9px] text-zinc-500 uppercase font-semibold">Param Mods</span>
                            <button onclick={() => addParam(mod, "paramMods")} class="text-emerald-400 hover:text-emerald-300"><Plus size={10} /></button>
                          </div>
                          {#each Object.entries(mod.paramMods || {}) as [pk, pv]}
                            <div class="flex items-center gap-1.5 mb-1">
                              <input type="text" value={pk} onchange={(e) => updateParamKey(mod, pk, (e.target as HTMLInputElement).value, "paramMods")} class="w-28 text-[10px] font-mono bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5" />
                              <input type="number" step="0.1" value={pv as number} onchange={(e) => updateParamValue(mod, pk, (e.target as HTMLInputElement).value, "paramMods")} class="w-20 text-[10px]" />
                              <button onclick={() => removeParam(mod, pk, "paramMods")} class="p-0.5 text-zinc-500 hover:text-red-400"><X size={10} /></button>
                            </div>
                          {/each}
                        </div>
                        <div class="border-t border-zinc-800 pt-2">
                          <div class="flex items-center gap-2 mb-1">
                            <span class="text-[9px] text-zinc-500 uppercase font-semibold">Param Mods Per Level</span>
                            <button onclick={() => addParam(mod, "paramModsPerLevel")} class="text-emerald-400 hover:text-emerald-300"><Plus size={10} /></button>
                          </div>
                          {#each Object.entries(mod.paramModsPerLevel || {}) as [pk, pv]}
                            <div class="flex items-center gap-1.5 mb-1">
                              <input type="text" value={pk} onchange={(e) => updateParamKey(mod, pk, (e.target as HTMLInputElement).value, "paramModsPerLevel")} class="w-28 text-[10px] font-mono bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5" />
                              <input type="number" step="0.1" value={pv as number} onchange={(e) => updateParamValue(mod, pk, (e.target as HTMLInputElement).value, "paramModsPerLevel")} class="w-20 text-[10px]" />
                              <button onclick={() => removeParam(mod, pk, "paramModsPerLevel")} class="p-0.5 text-zinc-500 hover:text-red-400"><X size={10} /></button>
                            </div>
                          {/each}
                        </div>
                      {/if}
                    </div>
                  {/each}
                  {#if (currentRune.modifiers || []).length === 0}
                    <div class="text-xs text-zinc-600 italic py-2 text-center">{t("runes.noModifiers", lang)}</div>
                  {/if}
                </div>
              {/if}
            </div>

            <div class="text-[10px] text-zinc-600 font-mono border-t border-zinc-800 pt-3 mt-6">{currentFile.path}</div>
          </div>
        {:else}
          <div class="flex-1 flex items-center justify-center text-sm text-zinc-500 italic">{t("runes.selectARuneOrCreate", lang)}</div>
        {/if}
      </div>
    </div>
  {:else}
    <div class="flex-1 flex flex-col items-center justify-center gap-4 text-sm text-zinc-500">
      <Hexagon size={32} class="text-zinc-700" />
      <div class="text-center">
        <div class="text-zinc-400 font-medium mb-1">{t("runes.noRuneFilesFound", lang)}</div>
        <div class="text-xs text-zinc-600">{t("runes.createConfigRunesTo", lang)}</div>
      </div>
      <button onclick={createRunesFile} class="flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-3 py-2 rounded-md text-xs font-medium transition-colors">
        <Plus size={14} /> {t("runes.createRunesFile", lang)}
      </button>
    </div>
  {/if}
</div>
<datalist id="ability-ids">
  {#each allRuneIds as rid}<option value={rid}></option>{/each}
</datalist>
