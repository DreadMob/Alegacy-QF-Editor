<script lang="ts">
  import { RefreshCw, Save, Plus, X, AlertCircle, Trash2, Hexagon, ChevronDown, ChevronRight, Sparkles, Zap, Flame, Shield } from "@lucide/svelte";
  import { saveJsonFile, api } from "../lib/fileService";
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

  const RARITIES = ["common", "rare", "legendary"];
  const RUNE_TYPES = ["core", "shard"];
  const ATTUNEMENTS = ["neutral", "void", "fire", "ice", "storm"];

  const STAT_KEYS = [
    "attackpower", "walkspeed", "protection", "critchance", "critdamage",
    "attackspeed", "healingeffectiveness", "hungerrate", "miningspeedmult",
    "jumpheightmul", "maxhealthflat", "knockbackmult", "maxoxygen",
    "rangedaccuracy", "rangedchargspeed", "temporaldrainmult", "falldamagemult"
  ];

  const PROC_TRIGGERS = ["onHit", "onDamaged", "onKill", "onHealthBelow"];
  const PROC_EFFECTS = ["repulse", "shield", "lifeDrain", "dash", "woundedMark"];

  const ABILITY_TYPES = ["dash", "lifeDrainNova", "shield", "repulse", "teleport", "voidzone", "voidbarrage", "randomteleport", "hook", "grab"];
  const AURA_TYPES = ["oxygenDrain", "repulsion", "intoxication", "despair", "damageShield"];
  const MODIFIER_TYPES = ["unlock", "lock", "enhance", "modify", "reduceCooldown", "addProc", "addAura"];
  const CAST_STYLES = ["sphere", "vortex", "ring", "pillar", "aura"];
  const ICON_TYPES = ["voidrift", "crown", "flame", "frost", "storm", "shadow", "nature", "arcane"];

  let currentFile = $derived(runeFiles[selectedFile]);
  let currentRunes = $derived(currentFile?.data?.runes || []);
  let currentRune = $derived(currentRunes[selectedRune] || null);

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
      const [runes, loc] = await Promise.all([
        api.loadRunes(modPath),
        api.loadLocalization(modPath).catch(() => []),
      ]);
      runeFiles = runes.map((r: any) => ({ path: r.path, data: r.data }));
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
      for (const f of runeFiles) await saveJsonFile(f.path, f.data, false);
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
      maxLevel: 10,
      baseXpPerLevel: 100,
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
    currentRune.activeAbilities.push({ id: "new-ability", nameLangKey: "", descriptionLangKey: "", abilityType: "dash", cooldownSeconds: 30, cost: 0, params: {}, paramsPerLevel: {} });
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

  async function createRunesFile() {
    if (!modPath) return;
    try {
      const defaultData = { runes: [] };
      const newPath = await api.createRunesFile(modPath, defaultData);
      runeFiles = [...runeFiles, { path: newPath, data: defaultData }];
      selectedFile = runeFiles.length - 1;
      unsaved = false;
    } catch (e: any) { error = e?.message || e; }
  }

  const attunementColors: Record<string, string> = {
    void: "text-purple-400",
    fire: "text-orange-400",
    ice: "text-amber-400",
    storm: "text-yellow-400",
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
    {#if runeFiles.length > 1}
      <div class="flex gap-1 ml-3">
        {#each runeFiles as f, i}
          <button onclick={() => selectedFile = i} class="px-2.5 py-1 rounded text-xs font-medium transition-colors {selectedFile === i ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{f.path.split(/[\\/]/).pop()}</button>
        {/each}
      </div>
    {/if}
    <div class="ml-auto flex items-center gap-2">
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
                <select value={currentRune.rarity || "common"} onchange={(e) => updateRuneField("rarity", (e.target as HTMLSelectElement).value)} class="w-full text-sm">
                  {#each RARITIES as r}<option value={r}>{r}</option>{/each}
                </select>
              </div>
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">Attunement</span>
                <select value={currentRune.attunement || "neutral"} onchange={(e) => updateRuneField("attunement", (e.target as HTMLSelectElement).value)} class="w-full text-sm">
                  {#each ATTUNEMENTS as a}<option value={a}>{a}</option>{/each}
                </select>
              </div>
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">Max Level</span>
                <input type="number" value={currentRune.maxLevel ?? 10} onchange={(e) => updateRuneField("maxLevel", parseInt((e.target as HTMLInputElement).value) || 10)} class="w-full text-sm" />
              </div>
              <div class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">Base XP/Level</span>
                <input type="number" value={currentRune.baseXpPerLevel ?? 100} onchange={(e) => updateRuneField("baseXpPerLevel", parseInt((e.target as HTMLInputElement).value) || 100)} class="w-full text-sm" />
              </div>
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
                <select value={currentRune.iconType || ""} onchange={(e) => updateRuneField("iconType", (e.target as HTMLSelectElement).value)} class="w-full text-sm">
                  <option value="">—</option>
                  {#each ICON_TYPES as it}<option value={it}>{it}</option>{/each}
                </select>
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
            </div>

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
                        <input type="number" value={currentRune.case.cost ?? 0} onchange={(e) => { currentRune.case.cost = parseInt((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" />
                      </div>
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[9px] text-zinc-500 uppercase">Open Duration (s)</span>
                        <input type="number" step="0.1" value={currentRune.case.openDurationSeconds ?? 2} onchange={(e) => { currentRune.case.openDurationSeconds = parseFloat((e.target as HTMLInputElement).value) || 2; markChanged(); }} class="w-full text-xs" />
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
                    <button onclick={() => { currentRune.case = { cost: 100, openDurationSeconds: 2, titleLangKey: "", rewardRuneIds: [] }; markChanged(); runeFiles = [...runeFiles]; }} class="text-xs text-emerald-400 hover:text-emerald-300">+ {t("runes.addCase", lang)}</button>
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
                        </select>
                        <select value={proc.effectType || ""} onchange={(e) => updateProc(idx, "effectType", (e.target as HTMLSelectElement).value)} class="text-xs font-mono bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-orange-400">
                          {#each PROC_EFFECTS as pe}<option value={pe}>{pe}</option>{/each}
                        </select>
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
                        <select value={ab.abilityType || ""} onchange={(e) => updateAbility(idx, "abilityType", (e.target as HTMLSelectElement).value)} class="text-xs font-mono bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-orange-400">
                          {#each ABILITY_TYPES as at}<option value={at}>{at}</option>{/each}
                        </select>
                        <button onclick={() => removeAbility(idx)} class="p-1 text-zinc-500 hover:text-red-400 rounded"><X size={12} /></button>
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
                          <input type="number" value={ab.unlockLevel ?? 0} onchange={(e) => updateAbility(idx, "unlockLevel", parseInt((e.target as HTMLInputElement).value) || 0)} class="w-full text-xs" />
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
                      <div class="flex items-center gap-4">
                        <BoolToggle value={ab.locked || false} onchange={(v) => updateAbility(idx, "locked", v)} label="Locked" description={t("runes.lockedByDefault", lang)} />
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
                        <select value={aura.auraType || ""} onchange={(e) => updateAura(idx, "auraType", (e.target as HTMLSelectElement).value)} class="text-xs font-mono bg-zinc-800 border border-zinc-700 rounded px-2 py-1 text-amber-400 flex-1">
                          {#each AURA_TYPES as at}<option value={at}>{at}</option>{/each}
                        </select>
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
                        </select>
                        <button onclick={() => removeModifier(idx)} class="p-1 text-zinc-500 hover:text-red-400 rounded"><X size={12} /></button>
                      </div>
                      {#if ["unlock", "lock", "enhance", "modify", "reduceCooldown"].includes(mod.type)}
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[9px] text-zinc-500 uppercase font-semibold">Target Ability</span>
                          <input type="text" value={mod.targetAbility || ""} onchange={(e) => updateModifier(idx, "targetAbility", (e.target as HTMLInputElement).value)} class="w-full text-xs font-mono bg-zinc-800 border border-zinc-700 rounded px-2 py-1" placeholder="ability id" />
                        </div>
                      {/if}
                      {#if ["enhance", "modify"].includes(mod.type)}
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
        <div class="text-xs text-zinc-600">{t("runes.createConfigRunesJsonTo", lang)}</div>
      </div>
      <button onclick={createRunesFile} class="flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-3 py-2 rounded-md text-xs font-medium transition-colors">
        <Plus size={14} /> {t("runes.createRunesJson", lang)}
      </button>
    </div>
  {/if}
</div>
<datalist id="ability-ids">
  {#each allRuneIds as rid}<option value={rid}></option>{/each}
</datalist>
