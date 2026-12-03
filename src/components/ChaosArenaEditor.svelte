<script lang="ts">
  // [EXPERIMENTAL] framework module. Two kinds of data:
  //  - the ChaosArena section of the framework's shipped default alegacy-vsquest-config.json
  //    (ChaosArenaCoreConfig, src/ChaosArena/System/ChaosArenaSystem.Types.cs);
  //  - per-pack arenas config/chaosarena/*.json (ChaosArenaQuestPackConfig), linked to anchor blocks by arenaKey.
  import { RefreshCw, Save, AlertCircle, Swords, FolderOpen, Info, Plus, Trash2, X } from "@lucide/svelte";
  import { invoke } from "@tauri-apps/api/core";
  import { api, saveJsonFile } from "../lib/fileService";
  import { t, type Lang } from "../lib/i18n";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import { recordChange, seedSnapshot, markSaved, snapshotFor, onEditorHistory } from "../lib/dirtyStore";
  import { open } from "@tauri-apps/plugin-dialog";
  import BoolToggle from "./BoolToggle.svelte";
  import AutocompleteInput from "./AutocompleteInput.svelte";
  import ItemPicker from "./ItemPicker.svelte";
  import ConfirmDialog from "./ConfirmDialog.svelte";

  /** modPath = the active quest pack (for its config/chaosarena/*.json); optional. */
  interface Props { lang: Lang; modPath?: string; }
  let { lang, modPath = "" }: Props = $props();

  interface ConfigSet { files: { path: string; data: any }[]; new_file_dir: string | null }

  let frameworkPath = $state<string>(localStorage.getItem("alegacy-framework-path") || "");
  let configPath = $state("");
  let configData = $state<any>(null);
  let entityCodes = $state<string[]>([]);
  let loading = $state(false);
  let error = $state("");
  let coreUnsaved = $state(false);
  let saveStatus = $state("");
  let migratedNote = $state(false);

  let packFiles = $state<{ path: string; data: any }[]>([]);
  let packDir = $state<string | null>(null);
  let packUnsaved = $state<Set<string>>(new Set());
  let newArenaName = $state("");
  let pendingDeletePack = $state<string | null>(null);

  let unsaved = $derived(coreUnsaved || packUnsaved.size > 0);
  let chaos = $derived.by(() => configData?.ChaosArena ?? null);

  // enum names (Newtonsoft also accepts the index)
  const MATCH_MODES = ["FreeForAll", "TeamDeathmatch", "Rounds", "KingOfTheHill", "Survival"];
  const HAZARDS = ["Shockwave", "LightningStrike", "PoisonZone", "GravityPull", "ArenaShift", "SpeedBoost", "MeteorBarrage", "FloorIsLava", "Blackout", "MobWave", "ItemDrop", "Freeze", "Teleport", "MirrorDamage"];
  /** ArenaBotConfig defaults (src/Systems/ArenaBots/ArenaBotSystem.cs) */
  const BOT_DEFAULTS = { EntityCode: "game:drifter", Count: 3, RespawnDelayMs: 10000 };
  /** keys an older editor wrote; the framework never read them */
  const OLD_BOT_KEYS: Record<string, keyof typeof BOT_DEFAULTS> = { BotEntityCode: "EntityCode", BotCount: "Count", BotRespawnDelayMs: "RespawnDelayMs" };

  type NumField = { key: string; label: string; def: number; int?: boolean; step?: string; hint?: string };
  // Every ChaosArenaCoreConfig number with its C# default.
  const GENERAL_FIELDS: NumField[] = [
    { key: "HazardIntervalMs", label: "chaosarena.hazardIntervalMs", def: 8000, int: true, hint: "chaosarena.hazardIntervalHint" },
    { key: "ArenaDefaultRadius", label: "chaosarena.arenaRadius", def: 20, step: "0.5" },
    { key: "DefaultRounds", label: "chaosarena.defaultRounds", def: 3, int: true },
    { key: "MinPlayersToStart", label: "chaosarena.minPlayers", def: 2, int: true, hint: "chaosarena.minPlayersHint" },
    { key: "CountdownSeconds", label: "chaosarena.countdownSec", def: 10, int: true },
    { key: "MirrorDamageFraction", label: "chaosarena.mirrorDamageFraction", def: 0.5, step: "0.05", hint: "chaosarena.mirrorDamageHint" },
  ];
  const RESPAWN_FIELDS: NumField[] = [
    { key: "RespawnDelayMs", label: "chaosarena.respawnDelayMs", def: 0, int: true, hint: "chaosarena.respawnDelayHint" },
    { key: "MaxRespawns", label: "chaosarena.maxRespawns", def: -1, int: true, hint: "chaosarena.maxRespawnsHint" },
  ];
  const SCORING_FIELDS: NumField[] = [
    { key: "PointsPerKill", label: "chaosarena.perKill", def: 10, int: true },
    { key: "PointsPerRoundWin", label: "chaosarena.perRoundWin", def: 50, int: true },
    { key: "PointsPerMatchWin", label: "chaosarena.perMatchWin", def: 100, int: true },
    { key: "KothPointsPerSecond", label: "chaosarena.kothSec", def: 1, int: true },
    { key: "KothPointsToWin", label: "chaosarena.kothToWin", def: 60, int: true },
    { key: "TeamKillsToWin", label: "chaosarena.teamKillsToWin", def: 20, int: true, hint: "chaosarena.teamKillsHint" },
  ];

  /** Number input value: empty or invalid gives the C# default, 0 and negatives stay. Never NaN. */
  function num(e: Event, fallback: number, int = false): number {
    const raw = (e.target as HTMLInputElement).value.trim();
    if (raw === "") return fallback;
    const n = Number(raw);
    if (!Number.isFinite(n)) return fallback;
    return int ? Math.trunc(n) : n;
  }
  const enumName = (list: string[], v: any, def: string) => typeof v === "number" ? (list[v] ?? def) : (v ?? def);

  async function selectFolder() {
    const result = await open({ directory: true, title: t("chaosarena.selectFrameworkFolder", lang) });
    if (result) {
      frameworkPath = result as string;
      localStorage.setItem("alegacy-framework-path", frameworkPath);
      await load();
    }
  }

  /** Moves the old flat Bot* keys into BotConfig (only fields BotConfig does not set yet). */
  function migrateBotKeys(c: any): boolean {
    const present = Object.keys(OLD_BOT_KEYS).filter((k) => k in c);
    if (!present.length) return false;
    const bc: any = c.BotConfig && typeof c.BotConfig === "object" ? c.BotConfig : { ...BOT_DEFAULTS };
    for (const k of present) {
      const field = OLD_BOT_KEYS[k];
      const v = c[k];
      if (!(field in bc) || c.BotConfig == null) {
        if (field === "EntityCode") { if (typeof v === "string" && v.trim()) bc[field] = v; }
        else if (typeof v === "number" && Number.isFinite(v)) bc[field] = Math.trunc(v);
      }
      delete c[k];
    }
    c.BotConfig = bc;
    return true;
  }

  async function load() {
    error = ""; migratedNote = false;
    loading = true;
    try {
      if (frameworkPath) {
        const result = await api.loadCoreConfig(frameworkPath);
        if (result) {
          configPath = result.path;
          configData = result.data;
          seedSnapshot(result.path, result.data);
          coreUnsaved = false;
          if (!configData.ChaosArena || typeof configData.ChaosArena !== "object") configData.ChaosArena = {};
          if (migrateBotKeys(configData.ChaosArena)) { migratedNote = true; markChanged(); }
        } else {
          error = t("chaosarena.alegacyVsquestConfigJsonNot", lang);
        }
        try {
          const bosses = await api.loadBosses(frameworkPath);
          entityCodes = bosses.map((b: any) => b.data?.entityCode || b.data?.code).filter((c: string) => c);
        } catch { entityCodes = []; }
      }
      await loadPack();
    } catch (e: any) { error = e?.message || e; }
    loading = false;
  }

  async function loadPack() {
    packFiles = []; packDir = null; packUnsaved = new Set();
    if (!modPath) return;
    const set = await invoke<ConfigSet>("load_config_set", { modPath, name: "chaosarena" });
    packFiles = set.files.map((f) => ({ path: f.path, data: f.data }));
    packDir = set.new_file_dir;
    for (const f of packFiles) seedSnapshot(f.path, f.data);
  }

  function markChanged() { coreUnsaved = true; configData = { ...configData }; if (configPath) recordChange(configPath, "config", "chaos-arena", configData); }

  function updateField(key: string, value: any) {
    if (!chaos) return;
    configData.ChaosArena[key] = value;
    markChanged();
  }
  function updateBot(key: string, value: any) {
    if (!chaos) return;
    const bc = configData.ChaosArena.BotConfig && typeof configData.ChaosArena.BotConfig === "object" ? configData.ChaosArena.BotConfig : { ...BOT_DEFAULTS };
    bc[key] = value;
    configData.ChaosArena.BotConfig = bc;
    markChanged();
  }

  // ── pack arenas ──
  function packChanged(f: { path: string; data: any }) {
    packUnsaved = new Set(packUnsaved).add(f.path);
    packFiles = [...packFiles];
    recordChange(f.path, "config", "chaosarena", f.data);
  }
  function setPack(f: { path: string; data: any }, key: string, value: any) {
    if (value === undefined) delete f.data[key]; else f.data[key] = value;
    packChanged(f);
  }
  const arenaNameValid = $derived(/^[\w.-]+$/.test(newArenaName.trim()) && !!packDir);

  async function createArena() {
    if (!arenaNameValid || !packDir) return;
    const name = newArenaName.trim().replace(/\.json$/i, "");
    const path = `${packDir}/${name}.json`;
    if (packFiles.some((f) => f.path === path)) return;
    const domain = packDir.replace(/\\/g, "/").split("/").slice(-3, -2)[0] || "mypack";
    const data = { arenaKey: `${domain}:${name}`, mode: "FreeForAll", radius: 0, totalRounds: 0, respawnDelayMs: -1, maxRespawns: -1, minPlayersToStart: 0, rewards: [] };
    try {
      await saveJsonFile(path, data, false);
      packFiles = [...packFiles, { path, data }];
      seedSnapshot(path, data);
      newArenaName = "";
    } catch (e: any) { error = e?.message || String(e); }
  }
  async function deleteArena(path: string) {
    pendingDeletePack = null;
    try {
      await api.deleteJsonFile(path);
      packFiles = packFiles.filter((f) => f.path !== path);
      const next = new Set(packUnsaved); next.delete(path); packUnsaved = next;
    } catch (e: any) { error = e?.message || String(e); }
  }

  function toggleBotOverride(f: any) {
    setPack(f, "botConfig", f.data.botConfig ? undefined : { ...BOT_DEFAULTS });
  }
  function toggleHazardPool(f: any) {
    setPack(f, "hazardPool", f.data.hazardPool ? undefined : { EnabledHazards: null, Weights: {} });
  }
  /** EnabledHazards entries may be names or enum indexes. */
  function enabledHazards(pool: any): string[] | null {
    if (!pool || !Array.isArray(pool.EnabledHazards)) return null;
    return pool.EnabledHazards.map((h: any) => enumName(HAZARDS, h, String(h)));
  }
  function toggleHazard(f: any, h: string) {
    const pool = f.data.hazardPool;
    const cur = enabledHazards(pool) ?? [...HAZARDS];
    const next = cur.includes(h) ? cur.filter((x) => x !== h) : [...cur, h];
    pool.EnabledHazards = HAZARDS.filter((x) => next.includes(x));
    packChanged(f);
  }
  function allHazards(f: any) { f.data.hazardPool.EnabledHazards = null; packChanged(f); }
  function setWeight(f: any, h: string, raw: string) {
    const pool = f.data.hazardPool;
    if (!pool.Weights || typeof pool.Weights !== "object") pool.Weights = {};
    const n = Number(raw.trim());
    if (raw.trim() === "" || !Number.isFinite(n)) delete pool.Weights[h]; else pool.Weights[h] = n;
    packChanged(f);
  }
  function addReward(f: any) {
    if (!Array.isArray(f.data.rewards)) f.data.rewards = [];
    f.data.rewards.push({ ItemCode: "", Quantity: 1, MaxPlacement: 1, ScoreReward: 100 });
    packChanged(f);
  }
  function removeReward(f: any, i: number) { f.data.rewards.splice(i, 1); packChanged(f); }

  async function save() {
    saveStatus = "...";
    try {
      if (coreUnsaved && configPath && configData) {
        await saveJsonFile(configPath, $state.snapshot(configData), false); markSaved(configPath, configData);
        coreUnsaved = false;
      }
      for (const f of packFiles) {
        if (!packUnsaved.has(f.path)) continue;
        await saveJsonFile(f.path, $state.snapshot(f.data), true); markSaved(f.path, f.data);
      }
      packUnsaved = new Set();
      saveStatus = t("common.saved", lang);
      setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  $effect(() => { if (frameworkPath || modPath) load(); });
  $effect(() => onEditorSave(save, unsaved));
  $effect(() => onEditorHistory((entry, dir) => {
    if (configPath) {
      const data = snapshotFor(entry, dir, configPath);
      if (data != null) { configData = data; coreUnsaved = true; return; }
    }
    for (const f of packFiles) {
      const data = snapshotFor(entry, dir, f.path);
      if (data == null) continue;
      f.data = data;
      packUnsaved = new Set(packUnsaved).add(f.path);
      packFiles = [...packFiles];
      return;
    }
  }));
</script>

{#snippet numInput(f: NumField, value: any, onset: (v: number) => void)}
  <div class="flex flex-col gap-0.5">
    <span class="text-[10px] text-zinc-500 uppercase font-semibold" title={f.key}>{t(f.label, lang)}</span>
    <input type="number" step={f.step ?? "1"} value={value ?? f.def} placeholder={String(f.def)} onchange={(e) => onset(num(e, f.def, f.int))} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5" />
    {#if f.hint}<span class="text-[9px] text-zinc-600">{t(f.hint, lang)}</span>{/if}
  </div>
{/snippet}

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100 flex items-center gap-2"><Swords size={16} class="text-orange-400" />Chaos Arena</h2>
    <span class="text-[10px] font-semibold text-amber-400 bg-amber-500/10 border border-amber-500/30 rounded px-1.5 py-0.5">EXPERIMENTAL</span>
    <span class="text-xs text-zinc-500">{frameworkPath ? "alegacy-vsquest-config.json" : ""}</span>
    <div class="ml-auto flex items-center gap-2">
      {#if !frameworkPath}
        <button onclick={selectFolder} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><FolderOpen size={13} />{t("chaosarena.selectFolder", lang)}</button>
      {/if}
      <button onclick={load} disabled={loading || (!frameworkPath && !modPath)} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if unsaved}<button onclick={save} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{t("common.save", lang)}</button>{/if}
    </div>
  </div>
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  {#if loading}
    <div class="flex-1 flex items-center justify-center text-zinc-500 text-sm"><RefreshCw size={16} class="animate-spin mr-2" /></div>
  {:else if chaos || modPath}
    <div class="flex-1 overflow-y-auto p-6">
      <div class="max-w-3xl space-y-6">
        {#if chaos}
        <!-- Enable -->
        <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-3">
          <div class="flex items-center gap-3">
            <BoolToggle value={chaos.Enabled ?? false} onchange={(v: boolean) => updateField("Enabled", v)} />
            <div>
              <div class="text-sm font-medium text-zinc-200">{t("chaosarena.enableChaosArena", lang)}</div>
              <div class="text-[10px] text-zinc-500">[EXPERIMENTAL] ChaosArena.Enabled (false)</div>
            </div>
          </div>
          <div class="flex items-start gap-2 bg-amber-500/5 border border-amber-500/20 rounded-md p-2.5 text-[11px] text-zinc-400 leading-relaxed">
            <Info size={14} class="shrink-0 mt-0.5 text-amber-400" />
            <div class="space-y-1">
              <div>{t("chaosarena.enableHint", lang)}</div>
              <div>{t("chaosarena.shippedDefaultHint", lang)}</div>
            </div>
          </div>
          {#if migratedNote}<div class="text-[10px] text-amber-400">{t("chaosarena.botKeysMigrated", lang)}</div>{/if}
        </div>

        <!-- General Settings -->
        <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-4">
          <h3 class="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{t("chaosarena.generalSettings", lang)}</h3>
          <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">Match Mode</span>
              <select value={enumName(MATCH_MODES, chaos.DefaultMode, "FreeForAll")} onchange={(e) => updateField("DefaultMode", (e.target as HTMLSelectElement).value)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5">
                {#each MATCH_MODES as mode}<option value={mode}>{mode}</option>{/each}
              </select>
            </div>
            {#each GENERAL_FIELDS as f}{@render numInput(f, chaos[f.key], (v) => updateField(f.key, v))}{/each}
          </div>
        </div>

        <!-- Respawn -->
        <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-4">
          <h3 class="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{t("chaosarena.respawn", lang)}</h3>
          <div class="grid grid-cols-2 gap-3">
            {#each RESPAWN_FIELDS as f}{@render numInput(f, chaos[f.key], (v) => updateField(f.key, v))}{/each}
          </div>
        </div>

        <!-- Scoring -->
        <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-4">
          <h3 class="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{t("chaosarena.scoring", lang)}</h3>
          <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {#each SCORING_FIELDS as f}{@render numInput(f, chaos[f.key], (v) => updateField(f.key, v))}{/each}
          </div>
        </div>

        <!-- Bots: ChaosArena.BotConfig -->
        {@const bot = chaos.BotConfig && typeof chaos.BotConfig === "object" ? chaos.BotConfig : BOT_DEFAULTS}
        <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-4">
          <h3 class="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{t("chaosarena.bots", lang)} <span class="font-mono normal-case text-zinc-600">BotConfig</span></h3>
          <div class="text-[10px] text-zinc-500">{t("chaosarena.botsHint", lang)}</div>
          <div class="grid grid-cols-3 gap-3">
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">Entity Code</span>
              <AutocompleteInput value={bot.EntityCode ?? BOT_DEFAULTS.EntityCode} suggestions={entityCodes} placeholder="game:drifter" className="text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5" onchange={(v) => updateBot("EntityCode", v)} />
            </div>
            {@render numInput({ key: "Count", label: "chaosarena.count", def: BOT_DEFAULTS.Count, int: true, hint: "chaosarena.botCountHint" }, bot.Count, (v) => updateBot("Count", v))}
            {@render numInput({ key: "RespawnDelayMs", label: "chaosarena.respawnMs", def: BOT_DEFAULTS.RespawnDelayMs, int: true }, bot.RespawnDelayMs, (v) => updateBot("RespawnDelayMs", v))}
          </div>
        </div>

        <!-- Toggles -->
        <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-3">
          <h3 class="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{t("chaosarena.toggles", lang)}</h3>
          <div class="space-y-2">
            <div class="flex items-center gap-3">
              <BoolToggle value={chaos.MutatorsEnabled ?? true} onchange={(v: boolean) => updateField("MutatorsEnabled", v)} />
              <span class="text-xs text-zinc-300">{t("chaosarena.randomMutatorsEachRound", lang)}</span>
            </div>
            <div class="flex items-center gap-3">
              <BoolToggle value={chaos.KillFeedEnabled ?? true} onchange={(v: boolean) => updateField("KillFeedEnabled", v)} />
              <span class="text-xs text-zinc-300">{t("chaosarena.killFeed", lang)}</span>
            </div>
            <div class="flex items-center gap-3">
              <BoolToggle value={chaos.LeaderboardEnabled ?? true} onchange={(v: boolean) => updateField("LeaderboardEnabled", v)} />
              <span class="text-xs text-zinc-300">{t("chaosarena.leaderboardPersistence", lang)}</span>
            </div>
          </div>
        </div>
        {:else if !frameworkPath}
          <div class="flex items-center gap-3 text-xs text-zinc-500">
            <span>{t("chaosarena.selectFrameworkFolderToBegin", lang)}</span>
            <button onclick={selectFolder} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><FolderOpen size={13} />{t("chaosarena.selectFolder", lang)}</button>
          </div>
        {/if}

        <!-- Pack arenas: config/chaosarena/*.json of the active pack -->
        {#if modPath}
          <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-4">
            <h3 class="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{t("chaosarena.packArenas", lang)} <span class="font-mono normal-case text-zinc-600">config/chaosarena/*.json</span></h3>
            <div class="text-[10px] text-zinc-500">{t("chaosarena.packArenasHint", lang)}</div>
            {#each packFiles as f (f.path)}
              {@const d = f.data}
              {@const pool = d.hazardPool && typeof d.hazardPool === "object" ? d.hazardPool : null}
              {@const enabled = enabledHazards(pool)}
              <div class="border border-zinc-800 rounded-lg p-3 space-y-3 bg-zinc-950/40">
                <div class="flex items-center gap-2">
                  <input type="text" value={d.arenaKey ?? ""} onchange={(e) => setPack(f, "arenaKey", (e.target as HTMLInputElement).value.trim())} class="flex-1 text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1 {d.arenaKey ? '' : 'border-red-500/50'}" placeholder="mypack:arena-void" title="arenaKey" />
                  <span class="text-[10px] text-zinc-600" title={f.path}>{f.path.split(/[\\/]/).pop()}</span>
                  {#if packUnsaved.has(f.path)}<span class="text-[10px] text-amber-400">●</span>{/if}
                  <button onclick={() => pendingDeletePack = f.path} class="text-zinc-500 hover:text-red-400"><Trash2 size={13} /></button>
                </div>
                {#if !d.arenaKey}<div class="text-[10px] text-red-400">{t("chaosarena.arenaKeyRequired", lang)}</div>{/if}
                <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
                  <div class="flex flex-col gap-0.5">
                    <span class="text-[10px] text-zinc-500 uppercase font-semibold">Mode</span>
                    <select value={enumName(MATCH_MODES, d.mode, "FreeForAll")} onchange={(e) => setPack(f, "mode", (e.target as HTMLSelectElement).value)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5">
                      {#each MATCH_MODES as mode}<option value={mode}>{mode}</option>{/each}
                    </select>
                  </div>
                  {@render numInput({ key: "radius", label: "chaosarena.arenaRadius", def: 0, step: "0.5", hint: "chaosarena.zeroGlobal" }, d.radius, (v) => setPack(f, "radius", v))}
                  {@render numInput({ key: "totalRounds", label: "chaosarena.defaultRounds", def: 0, int: true, hint: "chaosarena.zeroGlobal" }, d.totalRounds, (v) => setPack(f, "totalRounds", v))}
                  {@render numInput({ key: "respawnDelayMs", label: "chaosarena.respawnDelayMs", def: -1, int: true, hint: "chaosarena.minusOneGlobal" }, d.respawnDelayMs, (v) => setPack(f, "respawnDelayMs", v))}
                  {@render numInput({ key: "maxRespawns", label: "chaosarena.maxRespawns", def: -1, int: true, hint: "chaosarena.minusOneGlobal" }, d.maxRespawns, (v) => setPack(f, "maxRespawns", v))}
                  {@render numInput({ key: "minPlayersToStart", label: "chaosarena.minPlayers", def: 0, int: true, hint: "chaosarena.zeroGlobal" }, d.minPlayersToStart, (v) => setPack(f, "minPlayersToStart", v))}
                </div>

                <!-- botConfig -->
                <div class="space-y-1.5">
                  <button onclick={() => toggleBotOverride(f)} class="text-[10px] text-emerald-400 hover:text-emerald-300">{d.botConfig ? `− ${t("chaosarena.botOverride", lang)}` : `+ ${t("chaosarena.botOverride", lang)}`}</button>
                  {#if d.botConfig}
                    <div class="grid grid-cols-3 gap-3">
                      <div class="flex flex-col gap-0.5">
                        <span class="text-[10px] text-zinc-500 uppercase font-semibold">Entity Code</span>
                        <AutocompleteInput value={d.botConfig.EntityCode ?? BOT_DEFAULTS.EntityCode} suggestions={entityCodes} placeholder="game:drifter" className="text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5" onchange={(v) => { d.botConfig.EntityCode = v; packChanged(f); }} />
                      </div>
                      {@render numInput({ key: "Count", label: "chaosarena.count", def: BOT_DEFAULTS.Count, int: true }, d.botConfig.Count, (v) => { d.botConfig.Count = v; packChanged(f); })}
                      {@render numInput({ key: "RespawnDelayMs", label: "chaosarena.respawnMs", def: BOT_DEFAULTS.RespawnDelayMs, int: true }, d.botConfig.RespawnDelayMs, (v) => { d.botConfig.RespawnDelayMs = v; packChanged(f); })}
                    </div>
                  {/if}
                </div>

                <!-- hazardPool -->
                <div class="space-y-1.5">
                  <button onclick={() => toggleHazardPool(f)} class="text-[10px] text-emerald-400 hover:text-emerald-300">{pool ? `− ${t("chaosarena.hazardPool", lang)}` : `+ ${t("chaosarena.hazardPool", lang)}`}</button>
                  {#if pool}
                    <div class="flex items-center gap-2 text-[10px] text-zinc-500">
                      <span>{enabled ? t("chaosarena.hazardsSelected", lang, [enabled.length, HAZARDS.length]) : t("chaosarena.allHazards", lang)}</span>
                      {#if enabled}<button onclick={() => allHazards(f)} class="text-emerald-400 hover:text-emerald-300">{t("chaosarena.allHazards", lang)}</button>{/if}
                    </div>
                    <div class="grid grid-cols-2 lg:grid-cols-3 gap-1.5">
                      {#each HAZARDS as h}
                        {@const on = enabled ? enabled.includes(h) : true}
                        <div class="flex items-center gap-1.5 bg-zinc-950 border border-zinc-800 rounded px-2 py-1 {on ? '' : 'opacity-50'}">
                          <input type="checkbox" checked={on} onchange={() => toggleHazard(f, h)} />
                          <span class="flex-1 text-[10px] font-mono text-zinc-300">{h}</span>
                          <input type="number" step="0.1" value={pool.Weights?.[h] ?? ""} placeholder="1" title={t("chaosarena.hazardWeight", lang)} onchange={(e) => setWeight(f, h, (e.target as HTMLInputElement).value)} class="w-12 text-[10px] bg-zinc-900 border border-zinc-800 rounded px-1" />
                        </div>
                      {/each}
                    </div>
                  {/if}
                </div>

                <!-- rewards -->
                <div class="space-y-1.5">
                  <div class="flex items-center justify-between"><span class="text-[10px] text-zinc-500 uppercase">{t("chaosarena.rewards", lang)}</span><button onclick={() => addReward(f)} class="text-[10px] text-emerald-400 hover:text-emerald-300">+ add</button></div>
                  {#each d.rewards || [] as r, rIdx}
                    <div class="flex items-center gap-2 bg-zinc-950 border border-zinc-800 rounded px-2 py-1">
                      <div class="flex-1"><ItemPicker value={r.ItemCode || ""} modPath={modPath} {lang} onchange={(v) => { r.ItemCode = v; packChanged(f); }} className="w-full text-xs font-mono" /></div>
                      <input type="number" value={r.Quantity ?? 1} title="Quantity" onchange={(e) => { r.Quantity = num(e, 1, true); packChanged(f); }} class="w-14 text-xs bg-zinc-900 border border-zinc-800 rounded px-1" />
                      <input type="number" value={r.MaxPlacement ?? 1} title={t("chaosarena.maxPlacement", lang)} onchange={(e) => { r.MaxPlacement = num(e, 1, true); packChanged(f); }} class="w-14 text-xs bg-zinc-900 border border-zinc-800 rounded px-1" />
                      <input type="number" value={r.ScoreReward ?? 100} title="ScoreReward" onchange={(e) => { r.ScoreReward = num(e, 100, true); packChanged(f); }} class="w-16 text-xs bg-zinc-900 border border-zinc-800 rounded px-1" />
                      <button onclick={() => removeReward(f, rIdx)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                    </div>
                  {/each}
                  {#if (d.rewards || []).length}<div class="text-[9px] text-zinc-600">{t("chaosarena.rewardsHint", lang)}</div>{/if}
                </div>
              </div>
            {/each}
            <div class="flex items-center gap-2">
              <input type="text" bind:value={newArenaName} onkeydown={(e) => { if (e.key === "Enter") createArena(); }} placeholder="arena-void" class="w-48 text-xs font-mono" disabled={!packDir} />
              <button onclick={createArena} disabled={!arenaNameValid} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs disabled:opacity-40"><Plus size={12} /> {t("chaosarena.addArena", lang)}</button>
              {#if !packDir}<span class="text-[10px] text-zinc-600">{t("worldevents.noAssetDir", lang)}</span>{/if}
            </div>
          </div>
        {/if}
      </div>
    </div>
  {:else if !frameworkPath}
    <div class="flex-1 flex flex-col items-center justify-center gap-3 text-zinc-500 text-sm">
      <Swords size={32} class="text-zinc-700" />
      <span>{t("chaosarena.selectFrameworkFolderToBegin", lang)}</span>
      <button onclick={selectFolder} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><FolderOpen size={13} />{t("chaosarena.selectFolder", lang)}</button>
    </div>
  {/if}
</div>

<ConfirmDialog
  open={pendingDeletePack !== null}
  title={t("chaosarena.deleteArena", lang)}
  message={t("worldevents.deleteEventConfirm", lang, [pendingDeletePack ?? ""])}
  {lang}
  onconfirm={() => { if (pendingDeletePack) deleteArena(pendingDeletePack); }}
  oncancel={() => pendingDeletePack = null}
/>
