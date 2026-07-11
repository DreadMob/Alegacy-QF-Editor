<script lang="ts">
  import { RefreshCw, Save, Plus, Search, X, AlertCircle, Target, Trash2, Flame, Shield, Swords, Sliders } from "@lucide/svelte";
  import { loadBossHuntConfigs, saveJsonFile, api } from "../lib/fileService";
  import { t, type Lang } from "../lib/i18n";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import AutocompleteInput from "./AutocompleteInput.svelte";
  import ConfirmDialog from "./ConfirmDialog.svelte";
  import LangKeySelect from "./LangKeySelect.svelte";
  import BoolToggle from "./BoolToggle.svelte";
  import ChaosArenaEditor from "./ChaosArenaEditor.svelte";

  interface Props { modPath: string; lang: Lang; }
  let { modPath, lang }: Props = $props();

  let subTab = $state<"bosshunt" | "trials" | "challenges" | "modifiers" | "chaos">("bosshunt");

  // ─── BossHunt ────────────────────────────────────────────────────────────
  interface BossHuntConfig {
    bossKey: string; questId: string; relocateIntervalHours: number;
    respawnInGameHours: number; noRelocateAfterDamageMinutes: number;
    rotationDays: number; activationRange: number; playerLockRange: number;
  }

  let configs = $state<{ path: string; data: BossHuntConfig }[]>([]);
  let selected = $state<number>(-1);
  let bossCodes = $state<string[]>([]);
  let questIds = $state<string[]>([]);
  let showDeleteDialog = $state(false);

  let current = $derived.by(() => selected >= 0 && selected < configs.length ? configs[selected] : null);

  async function loadBossHunt() {
    if (!modPath) return;
    try {
      configs = await loadBossHuntConfigs(modPath);
      if (configs.length > 0 && selected < 0) selected = 0;
      if (configs.length === 0) error = lang === "ru" ? "Конфиги босс-ханта не найдены" : "No boss hunt configs found";
    } catch (e: any) { error = e?.message || e; }
    try {
      const [bosses, quests] = await Promise.all([api.loadBosses(modPath), api.loadQuests(modPath)]);
      bossCodes = bosses.map(b => b.data?.code).filter(Boolean);
      questIds = quests.map(q => q.data?.id).filter(Boolean);
    } catch {}
  }

  function update(field: string, value: string) {
    if (!current) return;
    const num = parseFloat(value);
    if (!isNaN(num)) (current.data as any)[field] = num;
    else (current.data as any)[field] = value;
    unsavedChanges.add(current.path); unsavedChanges = new Set(unsavedChanges);
    configs = [...configs];
  }

  async function createNew() {
    const newConfig: BossHuntConfig = {
      bossKey: "modid:bosshunt:new-boss", questId: "modid:bosshunt-new-boss",
      relocateIntervalHours: 168, respawnInGameHours: 24,
      noRelocateAfterDamageMinutes: 10, rotationDays: 365,
      activationRange: 160, playerLockRange: 0,
    };
    try {
      const newPath = await api.createBossHuntFile(modPath, `new-boss-${Date.now()}.json`, newConfig);
      configs = [...configs, { path: newPath, data: newConfig }];
      unsavedChanges.add(newPath); unsavedChanges = new Set(unsavedChanges);
      selected = configs.length - 1;
    } catch (e: any) { error = e?.message || String(e); }
  }

  async function deleteCurrent() {
    if (!current) return;
    try {
      await api.deleteJsonFile(current.path);
      showDeleteDialog = false;
      await loadBossHunt();
      if (selected >= configs.length) selected = Math.max(0, configs.length - 1);
    } catch (e: any) { error = e?.message || String(e); showDeleteDialog = false; }
  }

  // ─── Hollow Trials ───────────────────────────────────────────────────────
  interface Challenge { type: string; thresholdMinutes?: number; abilityCode?: string; maxArmorTier?: number; }
  interface Tier { questId: string; maxHealth: number; damageMult: number; speedMult: number; enrageTimerSeconds: number; challenges: Challenge[]; }
  interface TrialConfig { trialKey: string; entityCode: string; respawnInGameHours: number; activationRange: number; softResetIdleHours: number; tiers: Record<string, Tier>; }

  let trials = $state<{ path: string; data: TrialConfig }[]>([]);
  let selectedTrial = $state<number>(-1);
  let selectedTier = $state<string>("1");

  let currentTrial = $derived.by(() => selectedTrial >= 0 && selectedTrial < trials.length ? trials[selectedTrial] : null);
  let currentTier = $derived.by(() => currentTrial?.data.tiers[selectedTier] || null);

  const CHALLENGE_TYPES = ["speedkill", "deathless", "nofood", "nopotions", "lowgear", "noshield", "perfectdodge", "lowmaxhp", "underhp", "minimalhits", "enragebeat"];

  async function loadTrials() {
    if (!modPath) return;
    try {
      const result = await api.loadHollowTrials(modPath);
      trials = result;
      if (trials.length > 0 && selectedTrial < 0) selectedTrial = 0;
    } catch (e: any) { error = e?.message || e; }
  }

  function markTrialChanged() { if (!currentTrial) return; unsavedChanges.add(currentTrial.path); unsavedChanges = new Set(unsavedChanges); trials = [...trials]; }

  function updateMeta(field: string, value: string) {
    if (!currentTrial) return;
    const num = parseFloat(value);
    if (!isNaN(num) && ["respawnInGameHours","activationRange","softResetIdleHours"].includes(field)) (currentTrial.data as any)[field] = num;
    else (currentTrial.data as any)[field] = value;
    markTrialChanged();
  }

  function updateTier(field: string, value: string) {
    if (!currentTier) return;
    const num = parseFloat(value);
    if (!isNaN(num)) (currentTier as any)[field] = num;
    else (currentTier as any)[field] = value;
    markTrialChanged();
  }

  function addChallenge(type: string) {
    if (!currentTier || !type) return;
    const ch: Challenge = { type };
    if (type === "speedkill") ch.thresholdMinutes = 3;
    if (type === "lowgear") ch.maxArmorTier = 3;
    if (type === "perfectdodge") ch.abilityCode = "bossability";
    currentTier.challenges.push(ch);
    markTrialChanged();
  }

  function removeChallenge(idx: number) { if (!currentTier) return; currentTier.challenges.splice(idx, 1); markTrialChanged(); }

  // ─── Standalone Challenges ──────────────────────────────────────────────
  let challengeFiles = $state<{ path: string; data: any }[]>([]);
  let selectedChallengeFile = $state(0);
  let localizationData = $state<Record<string, Record<string, string>>>({});

  const CHALLENGE_DEF_TYPES = ["speedkill", "deathless", "nofood", "nopotions", "lowgear", "noshield", "perfectdodge", "lowmaxhp", "underhp", "minimalhits", "enragebeat"];

  function currentChallengeFile() { return challengeFiles[selectedChallengeFile]; }

  function addChallengeDef() {
    const cf = currentChallengeFile();
    if (!cf) return;
    if (!cf.data.definitions) cf.data.definitions = [];
    cf.data.definitions.push({ challengeKey: "speedkill", displayNameKey: "", descriptionKey: "", bonusShards: 0, reputationMultiplier: 1.0 });
    unsavedChanges.add(cf.path); unsavedChanges = new Set(unsavedChanges); challengeFiles = [...challengeFiles];
  }

  function removeChallengeDef(idx: number) {
    const cf = currentChallengeFile();
    if (!cf) return;
    cf.data.definitions.splice(idx, 1);
    unsavedChanges.add(cf.path); unsavedChanges = new Set(unsavedChanges); challengeFiles = [...challengeFiles];
  }

  function updateChallengeField(idx: number, field: string, value: any) {
    const cf = currentChallengeFile();
    if (!cf) return;
    cf.data.definitions[idx][field] = value;
    unsavedChanges.add(cf.path); unsavedChanges = new Set(unsavedChanges); challengeFiles = [...challengeFiles];
  }

  async function loadChallenges() {
    if (!modPath) return;
    try {
      const [challenges, loc] = await Promise.all([
        api.loadChallenges(modPath).catch(() => []),
        api.loadLocalization(modPath).catch(() => []),
      ]);
      challengeFiles = challenges.map((r: any) => ({ path: r.path, data: r.data }));
      if (challengeFiles.length > 0 && selectedChallengeFile >= challengeFiles.length) selectedChallengeFile = 0;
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
    } catch (e: any) { error = e?.message || e; }
  }

  // ─── Modifiers ──────────────────────────────────────────────────────────
  let modifierFiles = $state<{ path: string; data: any }[]>([]);

  async function loadModifiers() {
    if (!modPath) return;
    try {
      const mods = await api.loadModifiers(modPath).catch(() => []);
      modifierFiles = mods.map((r: any) => ({ path: r.path, data: r.data }));
    } catch (e: any) { error = e?.message || e; }
  }

  function addModifier() {
    if (modifierFiles.length === 0) modifierFiles.push({ path: "", data: { modifiers: [] } });
    modifierFiles[0].data.modifiers.push({ key: "new-modifier", nameKey: "", weight: 1, multipliers: {} });
    unsavedChanges.add(modifierFiles[0]?.path || "modifiers"); unsavedChanges = new Set(unsavedChanges); modifierFiles = [...modifierFiles];
  }
  function removeModifier(idx: number) { if (modifierFiles.length === 0) return; modifierFiles[0].data.modifiers.splice(idx, 1); unsavedChanges.add(modifierFiles[0]?.path || "modifiers"); unsavedChanges = new Set(unsavedChanges); modifierFiles = [...modifierFiles]; }
  function addModMult(mIdx: number) {
    const key = prompt("Multiplier key?");
    if (!key) return;
    modifierFiles[0].data.modifiers[mIdx].multipliers[key] = 1.0;
    unsavedChanges.add(modifierFiles[0]?.path || "modifiers"); unsavedChanges = new Set(unsavedChanges); modifierFiles = [...modifierFiles];
  }
  function removeModMult(mIdx: number, key: string) {
    delete modifierFiles[0].data.modifiers[mIdx].multipliers[key];
    unsavedChanges.add(modifierFiles[0]?.path || "modifiers"); unsavedChanges = new Set(unsavedChanges); modifierFiles = [...modifierFiles];
  }
  function addModFlag(mIdx: number) {
    const key = prompt("Flag key?");
    if (!key) return;
    if (!modifierFiles[0].data.modifiers[mIdx].flags) modifierFiles[0].data.modifiers[mIdx].flags = {};
    modifierFiles[0].data.modifiers[mIdx].flags[key] = true;
    unsavedChanges.add(modifierFiles[0]?.path || "modifiers"); unsavedChanges = new Set(unsavedChanges); modifierFiles = [...modifierFiles];
  }
  function removeModFlag(mIdx: number, key: string) {
    if (modifierFiles[0].data.modifiers[mIdx].flags) delete modifierFiles[0].data.modifiers[mIdx].flags[key];
    unsavedChanges.add(modifierFiles[0]?.path || "modifiers"); unsavedChanges = new Set(unsavedChanges); modifierFiles = [...modifierFiles];
  }
  function markModifierChanged() {
    if (modifierFiles[0]?.path) unsavedChanges.add(modifierFiles[0].path);
    unsavedChanges = new Set(unsavedChanges); modifierFiles = [...modifierFiles];
  }

  // ─── Shared ───────────────────────────────────────────────────────────────
  let loading = $state(false);
  let error = $state("");
  let unsavedChanges = $state<Set<string>>(new Set());
  let saveStatus = $state("");

  async function load() {
    if (!modPath) return;
    loading = true; error = "";
    await Promise.all([loadBossHunt(), loadTrials(), loadChallenges(), loadModifiers()]);
    loading = false;
  }

  async function save() {
    saveStatus = "...";
    try {
      for (const path of unsavedChanges) {
        const bh = configs.find(c => c.path === path);
        if (bh) { await saveJsonFile(bh.path, bh.data); continue; }
        const tr = trials.find(t => t.path === path);
        if (tr) { await saveJsonFile(tr.path, tr.data); continue; }
        const cf = challengeFiles.find(c => c.path === path);
        if (cf) { await saveJsonFile(cf.path, cf.data); continue; }
        const mf = modifierFiles.find(m => m.path === path);
        if (mf) { await saveJsonFile(mf.path, mf.data); continue; }
      }
      unsavedChanges = new Set();
      saveStatus = t("bosses.saved", lang); setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  $effect(() => { if (modPath) load(); });
  $effect(() => onEditorSave(save));
</script>

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100">AL Extra</h2>
    <div class="flex items-center gap-0.5 bg-zinc-900 border border-zinc-800 rounded-md p-0.5 ml-3">
      <button onclick={() => subTab = "bosshunt"} class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors {subTab === 'bosshunt' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><Target size={12} />{t("nav.bosshunt", lang)}</button>
      <button onclick={() => subTab = "trials"} class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors {subTab === 'trials' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><Flame size={12} />{t("nav.trials", lang)}</button>
      <button onclick={() => subTab = "challenges"} class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors {subTab === 'challenges' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><Swords size={12} />{lang === "ru" ? "Челленджи" : "Challenges"}</button>
      <button onclick={() => subTab = "modifiers"} class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors {subTab === 'modifiers' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><Sliders size={12} />{lang === "ru" ? "Модификаторы" : "Modifiers"}</button>
      <button onclick={() => subTab = "chaos"} class="flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-medium transition-colors {subTab === 'chaos' ? 'bg-orange-500/20 text-orange-400' : 'text-zinc-500 hover:text-zinc-300'}"><Swords size={12} />Chaos Arena</button>
    </div>
    <div class="ml-auto flex items-center gap-2">
      {#if subTab === "bosshunt"}
        <button onclick={createNew} class="flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Plus size={13} />{t("common.add", lang)}</button>
        <button onclick={() => showDeleteDialog = true} disabled={!current} class="flex items-center gap-1.5 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><Trash2 size={13} /></button>
      {/if}
      <button onclick={load} disabled={loading} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if unsavedChanges.size > 0}
        <button onclick={save} class="flex items-center gap-1.5 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{t("quests.save", lang)}</button>
      {/if}
    </div>
  </div>
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  {#if loading}
    <div class="flex-1 flex items-center justify-center text-zinc-500 text-sm"><RefreshCw size={16} class="animate-spin mr-2" /></div>
  {:else if subTab === "bosshunt"}
    {#if configs.length > 0}
      <div class="flex-1 flex overflow-hidden">
        <div class="w-64 border-r border-zinc-800 bg-zinc-950 flex flex-col overflow-y-auto p-2 space-y-0.5">
          {#each configs as cfg, idx}
            <button onclick={() => selected = idx} class="w-full text-left px-3 py-2 rounded-md text-xs transition-colors {selected === idx ? 'bg-blue-500/10 text-blue-400 border border-blue-500/30' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'} {unsavedChanges.has(cfg.path) ? '!border-emerald-500/40' : ''}">
              <div class="font-mono text-[11px] truncate">{cfg.data.bossKey.split(":").pop()}</div>
            </button>
          {/each}
        </div>
        <div class="flex-1 overflow-y-auto p-6">
          {#if current}
            <div class="max-w-2xl space-y-4">
              <div class="flex items-center gap-3 mb-4"><Target size={20} class="text-zinc-400" /><h3 class="text-lg font-semibold text-zinc-100 font-mono">{current.data.bossKey}</h3></div>
              <div class="grid grid-cols-2 gap-4">
                <div><span class="text-[10px] text-zinc-500 uppercase">Boss Key</span><AutocompleteInput value={current.data.bossKey} suggestions={bossCodes} placeholder="modid:bosshunt:key" onchange={(v) => update("bossKey", v)} className="text-sm font-mono mt-0.5" /></div>
                <div><span class="text-[10px] text-zinc-500 uppercase">Quest ID</span><AutocompleteInput value={current.data.questId} suggestions={questIds} placeholder="modid:quest-id" onchange={(v) => update("questId", v)} className="text-sm font-mono mt-0.5" /></div>
                {#each [["relocateIntervalHours","Relocate Interval (h)"],["respawnInGameHours","Respawn (game h)"],["noRelocateAfterDamageMinutes","No Relocate After Dmg (min)"],["rotationDays","Rotation Days"],["activationRange","Activation Range"],["playerLockRange","Player Lock Range"]] as [field, label]}
                  <div><span class="text-[10px] text-zinc-500 uppercase">{label}</span><input type="number" value={(current.data as any)[field]} onchange={(e) => update(field, (e.target as HTMLInputElement).value)} class="w-full text-sm mt-0.5" /></div>
                {/each}
              </div>
              <div class="text-[10px] text-zinc-600 font-mono border-t border-zinc-800 pt-3 mt-6">{current.path}</div>
            </div>
          {/if}
        </div>
      </div>
    {/if}
  {:else if subTab === "trials"}
    {#if trials.length > 0}
      <div class="flex-1 flex overflow-hidden">
        <div class="w-56 border-r border-zinc-800 bg-zinc-950 flex flex-col overflow-y-auto p-2 space-y-0.5">
          {#each trials as trial, idx}
            <button onclick={() => { selectedTrial = idx; selectedTier = "1"; }} class="w-full flex items-center gap-2 px-3 py-2 rounded-md text-xs transition-colors {selectedTrial === idx ? 'bg-blue-500/10 text-blue-400 border border-blue-500/30' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'} {unsavedChanges.has(trial.path) ? '!border-emerald-500/40' : ''}">
              <Flame size={13} class="shrink-0 text-orange-400" />
              <span class="truncate font-mono text-[11px]">{trial.data.entityCode.split(":").pop()}</span>
            </button>
          {/each}
        </div>

        <div class="flex-1 overflow-y-auto p-6">
          {#if currentTrial}
            <div class="max-w-3xl space-y-5">
              <div class="flex items-center gap-3"><Flame size={20} class="text-orange-400" /><h3 class="text-lg font-semibold text-zinc-100 font-mono">{currentTrial.data.trialKey}</h3></div>

              <div class="grid grid-cols-2 gap-4">
                <div><span class="text-[10px] text-zinc-500 uppercase">Trial Key</span><input type="text" value={currentTrial.data.trialKey} onchange={(e) => updateMeta("trialKey", (e.target as HTMLInputElement).value)} class="w-full text-sm font-mono mt-0.5" /></div>
                <div><span class="text-[10px] text-zinc-500 uppercase">Entity Code</span><input type="text" value={currentTrial.data.entityCode} onchange={(e) => updateMeta("entityCode", (e.target as HTMLInputElement).value)} class="w-full text-sm font-mono mt-0.5" /></div>
                <div><span class="text-[10px] text-zinc-500 uppercase">Respawn (game h)</span><input type="number" value={currentTrial.data.respawnInGameHours} onchange={(e) => updateMeta("respawnInGameHours", (e.target as HTMLInputElement).value)} class="w-full text-sm mt-0.5" /></div>
                <div><span class="text-[10px] text-zinc-500 uppercase">Activation Range</span><input type="number" value={currentTrial.data.activationRange} onchange={(e) => updateMeta("activationRange", (e.target as HTMLInputElement).value)} class="w-full text-sm mt-0.5" /></div>
              </div>

              <div class="flex items-center gap-2">
                {#each Object.keys(currentTrial.data.tiers).sort() as tier}
                  <button onclick={() => selectedTier = tier} class="px-4 py-2 rounded-md text-xs font-semibold transition-colors {selectedTier === tier ? 'bg-orange-500/20 text-orange-400 border border-orange-500/30' : 'bg-zinc-900 text-zinc-400 border border-zinc-800 hover:text-zinc-200'}">
                    Tier {tier}
                  </button>
                {/each}
              </div>

              {#if currentTier}
                <div class="border border-zinc-800 rounded-lg p-4 space-y-4">
                  <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
                    <div><span class="text-[10px] text-zinc-500 uppercase">Max Health</span><input type="number" value={currentTier.maxHealth} onchange={(e) => updateTier("maxHealth", (e.target as HTMLInputElement).value)} class="w-full text-sm mt-0.5" /></div>
                    <div><span class="text-[10px] text-zinc-500 uppercase">Damage Mult</span><input type="number" step="0.1" value={currentTier.damageMult} onchange={(e) => updateTier("damageMult", (e.target as HTMLInputElement).value)} class="w-full text-sm mt-0.5" /></div>
                    <div><span class="text-[10px] text-zinc-500 uppercase">Speed Mult</span><input type="number" step="0.05" value={currentTier.speedMult} onchange={(e) => updateTier("speedMult", (e.target as HTMLInputElement).value)} class="w-full text-sm mt-0.5" /></div>
                    <div><span class="text-[10px] text-zinc-500 uppercase">Enrage Timer (s)</span><input type="number" value={currentTier.enrageTimerSeconds} onchange={(e) => updateTier("enrageTimerSeconds", (e.target as HTMLInputElement).value)} class="w-full text-sm mt-0.5" /></div>
                    <div><span class="text-[10px] text-zinc-500 uppercase">Quest ID</span><input type="text" value={currentTier.questId} onchange={(e) => updateTier("questId", (e.target as HTMLInputElement).value)} class="w-full text-sm font-mono mt-0.5" /></div>
                  </div>

                  <div class="bg-zinc-900 rounded-md p-3">
                    <div class="text-[10px] text-zinc-500 uppercase mb-2">Difficulty</div>
                    <div class="space-y-1.5">
                      <div class="flex items-center gap-2"><span class="text-[10px] text-zinc-400 w-16">HP</span><div class="flex-1 h-2 bg-zinc-800 rounded"><div class="h-full bg-red-500/60 rounded" style="width: {Math.min(100, currentTier.maxHealth / 20)}%"></div></div><span class="text-[10px] text-zinc-500 w-12 text-right">{currentTier.maxHealth}</span></div>
                      <div class="flex items-center gap-2"><span class="text-[10px] text-zinc-400 w-16">Damage</span><div class="flex-1 h-2 bg-zinc-800 rounded"><div class="h-full bg-orange-500/60 rounded" style="width: {Math.min(100, currentTier.damageMult * 50)}%"></div></div><span class="text-[10px] text-zinc-500 w-12 text-right">×{currentTier.damageMult}</span></div>
                      <div class="flex items-center gap-2"><span class="text-[10px] text-zinc-400 w-16">Speed</span><div class="flex-1 h-2 bg-zinc-800 rounded"><div class="h-full bg-blue-500/60 rounded" style="width: {Math.min(100, currentTier.speedMult * 50)}%"></div></div><span class="text-[10px] text-zinc-500 w-12 text-right">×{currentTier.speedMult}</span></div>
                    </div>
                  </div>

                  <div>
                    <div class="flex items-center justify-between mb-2">
                      <h4 class="text-sm font-semibold text-zinc-100 flex items-center gap-2"><Shield size={14} class="text-amber-400" />Challenges ({currentTier.challenges.length})</h4>
                      <select onchange={(e) => { const v = (e.target as HTMLSelectElement).value; if (v) { addChallenge(v); (e.target as HTMLSelectElement).value = ""; } }} class="bg-zinc-800 border border-zinc-700 text-zinc-300 text-xs rounded px-2 py-1">
                        <option value="">+ Add...</option>
                        {#each CHALLENGE_TYPES as ct}<option value={ct}>{ct}</option>{/each}
                      </select>
                    </div>
                    <div class="space-y-1.5">
                      {#each currentTier.challenges as ch, idx}
                        <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-3 py-2">
                          <span class="text-xs font-mono text-amber-400 font-semibold">{ch.type}</span>
                          {#if ch.thresholdMinutes !== undefined}<span class="text-[10px] text-zinc-500">{ch.thresholdMinutes}min</span>{/if}
                          {#if ch.abilityCode}<span class="text-[10px] text-zinc-500 font-mono">{ch.abilityCode}</span>{/if}
                          {#if ch.maxArmorTier !== undefined}<span class="text-[10px] text-zinc-500">tier≤{ch.maxArmorTier}</span>{/if}
                          <button onclick={() => removeChallenge(idx)} class="ml-auto p-1 text-zinc-500 hover:text-red-400 rounded"><X size={12} /></button>
                        </div>
                      {/each}
                    </div>
                  </div>
                </div>
              {/if}
            </div>
          {/if}
        </div>
      </div>
    {/if}
  {:else if subTab === "challenges"}
    <div class="flex-1 overflow-y-auto p-6">
      <div class="max-w-4xl space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-semibold text-zinc-100 flex items-center gap-2"><Swords size={18} class="text-amber-400" />{lang === "ru" ? "Челленджи" : "Challenges"}</h3>
          <button onclick={addChallengeDef} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {lang === "ru" ? "Добавить" : "Add"}</button>
        </div>
        {#if challengeFiles.length > 1}
          <div class="flex gap-1 mb-2">
            {#each challengeFiles as cf, ci}
              <button onclick={() => selectedChallengeFile = ci} class="px-2.5 py-1 rounded text-xs font-medium transition-colors {selectedChallengeFile === ci ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'} {unsavedChanges.has(cf.path) ? '!border !border-emerald-500/40' : ''}">{cf.path.split(/[\\/]/).pop()}</button>
            {/each}
          </div>
        {/if}
        {#if currentChallengeFile() && currentChallengeFile().data}
          {@const ccf = currentChallengeFile()}
          {#each ccf.data.definitions || [] as ch, idx}
            <div class="border border-zinc-800 rounded-lg p-4 space-y-3 bg-zinc-950/50">
              <div class="flex items-center justify-between">
                <select value={ch.challengeKey || ""} onchange={(e) => updateChallengeField(idx, "challengeKey", (e.target as HTMLSelectElement).value)} class="text-sm font-mono bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-blue-400 font-semibold">
                  {#each CHALLENGE_DEF_TYPES as ct}<option value={ct}>{ct}</option>{/each}
                  {#if ch.challengeKey && !CHALLENGE_DEF_TYPES.includes(ch.challengeKey)}<option value={ch.challengeKey}>{ch.challengeKey}</option>{/if}
                </select>
                <button onclick={() => removeChallengeDef(idx)} class="p-1 text-zinc-500 hover:text-red-400 hover:bg-red-500/10 rounded"><Trash2 size={12} /></button>
              </div>
              <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">Display Name Key</span>
                  <LangKeySelect value={ch.displayNameKey || ""} {lang} {localizationData} onchange={(v) => updateChallengeField(idx, "displayNameKey", v)} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                </div>
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">Description Key</span>
                  <LangKeySelect value={ch.descriptionKey || ""} {lang} {localizationData} onchange={(v) => updateChallengeField(idx, "descriptionKey", v)} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                </div>
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">Bonus Shards</span>
                  <input type="number" value={ch.bonusShards || 0} onchange={(e) => updateChallengeField(idx, "bonusShards", parseInt((e.target as HTMLInputElement).value) || 0)} class="w-full text-xs" />
                </div>
              </div>
              <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-zinc-800/50">
                {#if (ch.challengeKey === "lowgear")}
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Max Armor Tier</span>
                    <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "1=кожа, 2=кольчуга, 3=плита, 4=чёрная стража" : "1=leather, 2=chain, 3=plate, 4=blackguard"}</span>
                    <input type="number" value={ch.maxArmorTier || 0} onchange={(e) => updateChallengeField(idx, "maxArmorTier", parseInt((e.target as HTMLInputElement).value) || 0)} class="w-full text-xs" />
                  </div>
                {/if}
                {#if (ch.challengeKey === "speedkill")}
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Time Limit (min)</span>
                    <input type="number" step="0.5" value={ch.timeLimitMinutes || 0} onchange={(e) => updateChallengeField(idx, "timeLimitMinutes", parseFloat((e.target as HTMLInputElement).value) || 0)} class="w-full text-xs" />
                  </div>
                {/if}
                {#if (ch.challengeKey === "perfectdodge")}
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Ability Code</span>
                    <input type="text" value={ch.abilityCode || ""} onchange={(e) => updateChallengeField(idx, "abilityCode", (e.target as HTMLInputElement).value)} class="w-full text-xs font-mono" placeholder="bossability-code" />
                  </div>
                {/if}
                {#if (ch.challengeKey === "nopotions")}
                  <div class="flex flex-col gap-0.5 col-span-2">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Potion Patterns</span>
                    <span class="text-[9px] text-zinc-600 mb-0.5">{lang === "ru" ? "Шаблоны кодов предметов-зелий (через запятую)" : "Potion item code patterns (comma-separated)"}</span>
                    <input type="text" value={(ch.potionPatterns || []).join(", ")} onchange={(e) => updateChallengeField(idx, "potionPatterns", (e.target as HTMLInputElement).value.split(",").map((s: string) => s.trim()).filter(Boolean))} class="w-full text-xs font-mono" placeholder="game:portion-health, game:portion-*" />
                  </div>
                  <div class="flex flex-col gap-0.5 col-span-2">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Potion Attribute Suffixes</span>
                    <input type="text" value={(ch.potionAttributeSuffixes || []).join(", ")} onchange={(e) => updateChallengeField(idx, "potionAttributeSuffixes", (e.target as HTMLInputElement).value.split(",").map((s: string) => s.trim()).filter(Boolean))} class="w-full text-xs font-mono" placeholder="healstamina, healthregen" />
                  </div>
                  <div class="col-span-2 lg:col-span-4">
                    <BoolToggle value={ch.failOnPreexistingPotions ?? true} onchange={(v) => updateChallengeField(idx, "failOnPreexistingPotions", v)} label={lang === "ru" ? "Фейл при активных зельях на старте" : "Fail on pre-existing potions"} description={lang === "ru" ? "Если true — фейл даже если зелье было выпито до боя" : "If true, fail even if potion was consumed before fight"} />
                  </div>
                {/if}
                {#if (ch.challengeKey === "lowmaxhp")}
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Max HP Threshold</span>
                    <input type="number" step="1" value={ch.maxHpThreshold || 0} onchange={(e) => updateChallengeField(idx, "maxHpThreshold", parseFloat((e.target as HTMLInputElement).value) || 0)} class="w-full text-xs" />
                  </div>
                {/if}
                {#if (ch.challengeKey === "underhp")}
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">HP Threshold</span>
                    <input type="number" step="1" value={ch.hpThreshold || 0} onchange={(e) => updateChallengeField(idx, "hpThreshold", parseFloat((e.target as HTMLInputElement).value) || 0)} class="w-full text-xs" />
                  </div>
                {/if}
                {#if (ch.challengeKey === "minimalhits")}
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Max Hits</span>
                    <input type="number" value={ch.maxHits || 0} onchange={(e) => updateChallengeField(idx, "maxHits", parseInt((e.target as HTMLInputElement).value) || 0)} class="w-full text-xs" />
                  </div>
                {/if}
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">Reputation Multiplier</span>
                  <input type="number" step="0.1" value={ch.reputationMultiplier ?? 1.0} onchange={(e) => updateChallengeField(idx, "reputationMultiplier", parseFloat((e.target as HTMLInputElement).value) || 1.0)} class="w-full text-xs" />
                </div>
              </div>
            </div>
          {/each}
          {#if (ccf.data.definitions || []).length === 0}
            <div class="text-sm text-zinc-600 italic py-4 text-center">{lang === "ru" ? "Нет челленджей — нажмите «Добавить»" : "No challenges — click \"Add\""}</div>
          {/if}
        {:else}
          <div class="text-sm text-zinc-600 italic py-4 text-center">{lang === "ru" ? "Файлы челленджей не найдены" : "No challenge files found"}</div>
        {/if}
      </div>
    </div>
  {:else if subTab === "modifiers"}
    <div class="flex-1 overflow-y-auto p-6">
      {#if modifierFiles.length > 0}
        <div class="max-w-4xl space-y-3">
          <div class="flex items-center justify-between">
            <h3 class="text-base font-semibold text-zinc-100 flex items-center gap-2"><Sliders size={18} class="text-purple-400" />{lang === "ru" ? "Модификаторы" : "Modifiers"}</h3>
            <button onclick={addModifier} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {lang === "ru" ? "Добавить" : "Add"}</button>
          </div>
          {#each modifierFiles[0].data.modifiers || [] as mod, idx}
            <div class="border border-zinc-800 rounded-lg p-4 space-y-3">
              <div class="flex items-center justify-between">
                <span class="font-mono text-sm text-purple-400 font-semibold">{mod.key}</span>
                <button onclick={() => removeModifier(idx)} class="text-zinc-500 hover:text-red-400"><Trash2 size={13} /></button>
              </div>
              <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Key</span><input type="text" value={mod.key} onchange={(e) => { mod.key = (e.target as HTMLInputElement).value; markModifierChanged(); }} class="w-full text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200" /></div>
                <div class="flex flex-col gap-0.5"><span class="text-[10px] text-zinc-500 uppercase font-semibold">Name Key</span><LangKeySelect value={mod.nameKey || ""} {lang} {localizationData} onchange={(v) => { mod.nameKey = v; markModifierChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} /></div>
                <div><span class="text-[10px] text-zinc-500 uppercase block mb-0.5">Weight</span><input type="number" value={mod.weight || 1} onchange={(e) => { mod.weight = parseInt((e.target as HTMLInputElement).value) || 1; markModifierChanged(); }} class="w-full text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-200" /></div>
              </div>
              <div>
                <div class="flex items-center justify-between mb-1"><span class="text-[10px] text-zinc-500 uppercase">Multipliers</span><button onclick={() => addModMult(idx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
                <div class="flex flex-wrap gap-1.5">
                  {#each Object.entries(mod.multipliers || {}) as [key, val]}
                    <div class="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded px-2 py-1">
                      <span class="text-[10px] text-zinc-400">{key}:</span>
                      <input type="number" step="0.1" value={val as number} onchange={(e) => { mod.multipliers[key] = parseFloat((e.target as HTMLInputElement).value) || 0; markModifierChanged(); }} class="w-12 text-xs text-center bg-transparent border-none p-0" />
                      <button onclick={() => removeModMult(idx, key)} class="text-zinc-600 hover:text-red-400"><X size={10} /></button>
                    </div>
                  {/each}
                </div>
              </div>
              <div>
                <div class="flex items-center justify-between mb-1"><span class="text-[10px] text-zinc-500 uppercase">Flags</span><button onclick={() => addModFlag(idx)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
                <div class="flex flex-wrap gap-1.5">
                  {#each Object.entries(mod.flags || {}) as [key, val]}
                    <div class="flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded px-2 py-1">
                      <span class="text-[10px] text-zinc-400">{key}:</span>
                      <BoolToggle value={val as boolean} onchange={(v) => { mod.flags[key] = v; markModifierChanged(); }} />
                      <button onclick={() => removeModFlag(idx, key)} class="text-zinc-600 hover:text-red-400"><X size={10} /></button>
                    </div>
                  {/each}
                </div>
              </div>
            </div>
          {/each}
        </div>
      {:else}
        <div class="text-sm text-zinc-500 italic">{lang === "ru" ? "Файлы модификаторов не найдены" : "No modifier files found"}</div>
      {/if}
    </div>
  {:else if subTab === "chaos"}
    <ChaosArenaEditor {lang} />
  {/if}
  <ConfirmDialog
    open={showDeleteDialog}
    title={lang === "ru" ? "Удалить BossHunt" : "Delete BossHunt"}
    message={lang === "ru" ? `Удалить конфиг "${current?.data.bossKey}"?` : `Delete config "${current?.data.bossKey}"?`}
    {lang}
    onconfirm={deleteCurrent}
    oncancel={() => showDeleteDialog = false}
  />
</div>
