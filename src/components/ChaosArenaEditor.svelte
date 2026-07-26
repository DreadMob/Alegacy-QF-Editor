<script lang="ts">
  import { RefreshCw, Save, AlertCircle, Swords, FolderOpen } from "@lucide/svelte";
  import { api, saveJsonFile } from "../lib/fileService";
  import { t, type Lang } from "../lib/i18n";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import { open } from "@tauri-apps/plugin-dialog";
  import BoolToggle from "./BoolToggle.svelte";
  import AutocompleteInput from "./AutocompleteInput.svelte";

  interface Props { lang: Lang; }
  let { lang }: Props = $props();

  let frameworkPath = $state<string>(localStorage.getItem("alegacy-framework-path") || "");
  let configPath = $state("");
  let configData = $state<any>(null);
  let entityCodes = $state<string[]>([]);
  let loading = $state(false);
  let error = $state("");
  let unsaved = $state(false);
  let saveStatus = $state("");

  let chaos = $derived.by(() => configData?.ChaosArena ?? null);

  const matchModes = ["FreeForAll", "TeamDeathmatch", "Rounds", "KingOfTheHill", "Survival"];

  async function selectFolder() {
    const result = await open({ directory: true, title: lang === "ru" ? "Выберите папку фреймворка" : "Select framework folder" });
    if (result) {
      frameworkPath = result as string;
      localStorage.setItem("alegacy-framework-path", frameworkPath);
      await load();
    }
  }

  async function load() {
    if (!frameworkPath) return;
    loading = true; error = "";
    try {
      const result = await api.loadCoreConfig(frameworkPath);
      if (result) {
        configPath = result.path;
        configData = result.data;
        if (!configData.ChaosArena) {
          configData.ChaosArena = {};
        }
      } else {
        error = lang === "ru" ? "alegacy-vsquest-config.json не найден в папке фреймворка" : "alegacy-vsquest-config.json not found in framework folder";
      }
      try {
        const bosses = await api.loadBosses(frameworkPath);
        entityCodes = bosses.map((b: any) => b.data?.entityCode || b.data?.code).filter((c: string) => c);
      } catch { entityCodes = []; }
    } catch (e: any) { error = e?.message || e; }
    loading = false;
  }

  function markChanged() { unsaved = true; configData = { ...configData }; }

  function updateField(key: string, value: any) {
    if (!chaos) return;
    configData.ChaosArena[key] = value;
    markChanged();
  }

  async function save() {
    if (!configPath || !configData) return;
    saveStatus = "...";
    try {
      await saveJsonFile(configPath, configData, false);
      unsaved = false; saveStatus = lang === "ru" ? "Сохранено" : "Saved";
      setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  $effect(() => { if (frameworkPath) load(); });
  $effect(() => onEditorSave(save));
</script>

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100 flex items-center gap-2"><Swords size={16} class="text-orange-400" />Chaos Arena</h2>
    <span class="text-xs text-zinc-500">{frameworkPath ? "alegacy-vsquest-config.json" : ""}</span>
    <div class="ml-auto flex items-center gap-2">
      {#if !frameworkPath}
        <button onclick={selectFolder} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><FolderOpen size={13} />{lang === "ru" ? "Выбрать папку" : "Select folder"}</button>
      {/if}
      <button onclick={load} disabled={loading || !frameworkPath} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if unsaved}<button onclick={save} class="flex items-center gap-1.5 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{lang === "ru" ? "Сохранить" : "Save"}</button>{/if}
    </div>
  </div>
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  {#if loading}
    <div class="flex-1 flex items-center justify-center text-zinc-500 text-sm"><RefreshCw size={16} class="animate-spin mr-2" /></div>
  {:else if chaos}
    <div class="flex-1 overflow-y-auto p-6">
      <div class="max-w-3xl space-y-6">

        <!-- Enable -->
        <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4">
          <div class="flex items-center gap-3">
            <BoolToggle value={chaos.Enabled ?? false} onchange={(v: boolean) => updateField("Enabled", v)} />
            <div>
              <div class="text-sm font-medium text-zinc-200">{lang === "ru" ? "Включить Chaos Arena" : "Enable Chaos Arena"}</div>
              <div class="text-[10px] text-zinc-500">[EXPERIMENTAL] ChaosArenaCoreConfig → Enabled</div>
            </div>
          </div>
        </div>

        <!-- General Settings -->
        <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-4">
          <h3 class="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{lang === "ru" ? "Основные настройки" : "General Settings"}</h3>
          <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">Match Mode</span>
              <select value={chaos.DefaultMode ?? "FreeForAll"} onchange={(e) => updateField("DefaultMode", (e.target as HTMLSelectElement).value)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5">
                {#each matchModes as mode}<option value={mode}>{mode}</option>{/each}
              </select>
            </div>
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Интервал хазардов (мс)" : "Hazard Interval (ms)"}</span>
              <input type="number" value={chaos.HazardIntervalMs ?? 8000} onchange={(e) => updateField("HazardIntervalMs", parseInt((e.target as HTMLInputElement).value) || 8000)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5" />
            </div>
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Радиус арены" : "Arena Radius"}</span>
              <input type="number" step="0.5" value={chaos.ArenaDefaultRadius ?? 20} onchange={(e) => updateField("ArenaDefaultRadius", parseFloat((e.target as HTMLInputElement).value) || 20)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5" />
            </div>
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Раундов по умолчанию" : "Default Rounds"}</span>
              <input type="number" value={chaos.DefaultRounds ?? 3} onchange={(e) => updateField("DefaultRounds", parseInt((e.target as HTMLInputElement).value) || 3)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5" />
            </div>
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Мин. игроков" : "Min Players"}</span>
              <input type="number" value={chaos.MinPlayersToStart ?? 2} onchange={(e) => updateField("MinPlayersToStart", parseInt((e.target as HTMLInputElement).value) || 2)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5" />
            </div>
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Обратный отсчёт (сек)" : "Countdown (sec)"}</span>
              <input type="number" value={chaos.CountdownSeconds ?? 10} onchange={(e) => updateField("CountdownSeconds", parseInt((e.target as HTMLInputElement).value) || 10)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5" />
            </div>
          </div>
        </div>

        <!-- Respawn -->
        <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-4">
          <h3 class="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{lang === "ru" ? "Возрождение" : "Respawn"}</h3>
          <div class="grid grid-cols-2 gap-3">
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Задержка возрождения (мс)" : "Respawn Delay (ms)"}</span>
              <input type="number" value={chaos.RespawnDelayMs ?? 0} onchange={(e) => updateField("RespawnDelayMs", parseInt((e.target as HTMLInputElement).value) || 0)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5" />
              <span class="text-[9px] text-zinc-600">0 = {lang === "ru" ? "без возрождения (элиминация)" : "no respawn (elimination)"}</span>
            </div>
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Макс. возрождений" : "Max Respawns"}</span>
              <input type="number" value={chaos.MaxRespawns ?? -1} onchange={(e) => updateField("MaxRespawns", parseInt((e.target as HTMLInputElement).value) ?? -1)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5" />
              <span class="text-[9px] text-zinc-600">-1 = {lang === "ru" ? "безлимитно" : "unlimited"}</span>
            </div>
          </div>
        </div>

        <!-- Scoring -->
        <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-4">
          <h3 class="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{lang === "ru" ? "Очки" : "Scoring"}</h3>
          <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "За килл" : "Per Kill"}</span>
              <input type="number" value={chaos.PointsPerKill ?? 10} onchange={(e) => updateField("PointsPerKill", parseInt((e.target as HTMLInputElement).value) || 10)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5" />
            </div>
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "За победу раунда" : "Per Round Win"}</span>
              <input type="number" value={chaos.PointsPerRoundWin ?? 50} onchange={(e) => updateField("PointsPerRoundWin", parseInt((e.target as HTMLInputElement).value) || 50)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5" />
            </div>
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "За победу матча" : "Per Match Win"}</span>
              <input type="number" value={chaos.PointsPerMatchWin ?? 100} onchange={(e) => updateField("PointsPerMatchWin", parseInt((e.target as HTMLInputElement).value) || 100)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5" />
            </div>
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "KotH сек" : "KotH/sec"}</span>
              <input type="number" value={chaos.KothPointsPerSecond ?? 1} onchange={(e) => updateField("KothPointsPerSecond", parseInt((e.target as HTMLInputElement).value) || 1)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5" />
            </div>
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "KotH до победы" : "KotH to Win"}</span>
              <input type="number" value={chaos.KothPointsToWin ?? 60} onchange={(e) => updateField("KothPointsToWin", parseInt((e.target as HTMLInputElement).value) || 60)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5" />
            </div>
          </div>
        </div>

        <!-- Bots -->
        <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-4">
          <h3 class="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{lang === "ru" ? "Боты" : "Bots"}</h3>
          <div class="grid grid-cols-3 gap-3">
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">Entity Code</span>
              <AutocompleteInput value={chaos.BotEntityCode ?? "game:drifter"} suggestions={entityCodes} placeholder="game:drifter" className="text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5" onchange={(v) => updateField("BotEntityCode", v)} />
            </div>
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Количество" : "Count"}</span>
              <input type="number" value={chaos.BotCount ?? 0} onchange={(e) => updateField("BotCount", parseInt((e.target as HTMLInputElement).value) || 0)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5" />
            </div>
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Возрождение (мс)" : "Respawn (ms)"}</span>
              <input type="number" value={chaos.BotRespawnDelayMs ?? 10000} onchange={(e) => updateField("BotRespawnDelayMs", parseInt((e.target as HTMLInputElement).value) || 10000)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5" />
            </div>
          </div>
        </div>

        <!-- Toggles -->
        <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-3">
          <h3 class="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{lang === "ru" ? "Переключатели" : "Toggles"}</h3>
          <div class="space-y-2">
            <div class="flex items-center gap-3">
              <BoolToggle value={chaos.MutatorsEnabled ?? true} onchange={(v: boolean) => updateField("MutatorsEnabled", v)} />
              <span class="text-xs text-zinc-300">{lang === "ru" ? "Случайные мутаторы каждый раунд" : "Random mutators each round"}</span>
            </div>
            <div class="flex items-center gap-3">
              <BoolToggle value={chaos.KillFeedEnabled ?? true} onchange={(v: boolean) => updateField("KillFeedEnabled", v)} />
              <span class="text-xs text-zinc-300">{lang === "ru" ? "Лента убийств" : "Kill feed"}</span>
            </div>
            <div class="flex items-center gap-3">
              <BoolToggle value={chaos.LeaderboardEnabled ?? true} onchange={(v: boolean) => updateField("LeaderboardEnabled", v)} />
              <span class="text-xs text-zinc-300">{lang === "ru" ? "Таблица лидеров" : "Leaderboard persistence"}</span>
            </div>
          </div>
        </div>

      </div>
    </div>
  {:else if !frameworkPath}
    <div class="flex-1 flex flex-col items-center justify-center gap-3 text-zinc-500 text-sm">
      <Swords size={32} class="text-zinc-700" />
      <span>{lang === "ru" ? "Выберите папку фреймворка для начала" : "Select framework folder to begin"}</span>
      <button onclick={selectFolder} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><FolderOpen size={13} />{lang === "ru" ? "Выбрать папку" : "Select folder"}</button>
    </div>
  {/if}
</div>
