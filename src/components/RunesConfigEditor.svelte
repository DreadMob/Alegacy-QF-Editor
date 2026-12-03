<script lang="ts">
  // Form for the framework's SHIPPED DEFAULT runes-config.json (RunesConfig.cs). The server reads
  // ModConfig/alegacyvsquest/runes-config.json; the default creates it on first start and afterwards only
  // fills fields missing there (QuestSystem.Config LoadOrCreateModConfig / MergeMissingFields).
  // Fields mirror docs/schemas/runesconfig.schema.json; unknown keys are kept on save.
  import { RefreshCw, Save, AlertCircle, Hexagon, FolderOpen, Plus, X } from "@lucide/svelte";
  import { api, saveJsonFile, parseJsonText } from "../lib/fileService";
  import { t, type Lang } from "../lib/i18n";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import { recordChange, seedSnapshot, markSaved, snapshotFor, onEditorHistory } from "../lib/dirtyStore";
  import type { RunesConfigFile } from "../lib/types";
  import { open } from "@tauri-apps/plugin-dialog";
  import BoolToggle from "./BoolToggle.svelte";

  interface Props { lang: Lang; }
  let { lang }: Props = $props();

  let frameworkPath = $state<string>(localStorage.getItem("alegacy-framework-path") || "");
  let configPath = $state("");
  let configData = $state<(RunesConfigFile & Record<string, any>) | null>(null);
  let loading = $state(false);
  let error = $state("");
  let unsaved = $state(false);
  let saveStatus = $state("");
  let newCapKey = $state("");

  type NumField = { key: keyof RunesConfigFile; label: string; ru: string; def: number; step?: string };
  const GENERAL_NUM: NumField[] = [
    { key: "EquipCooldownSeconds", label: "Equip cooldown (s)", ru: "КД экипировки (с)", def: 30 },
    { key: "BossKillCurrency", label: "Boss kill currency", ru: "Валюта за босса", def: 5 },
    { key: "CombatCooldownSeconds", label: "Combat cooldown (s)", ru: "КД после боя (с)", def: 10 },
  ];
  const UNLOCK_NUM: NumField[] = [
    { key: "CoreUnlockHours", label: "Core (h)", ru: "Ядро (ч)", def: 0, step: "0.5" },
    { key: "Shard1UnlockHours", label: "Shard 1 (h)", ru: "Осколок 1 (ч)", def: 2, step: "0.5" },
    { key: "Shard2UnlockHours", label: "Shard 2 (h)", ru: "Осколок 2 (ч)", def: 5, step: "0.5" },
    { key: "Shard3UnlockHours", label: "Shard 3 (h)", ru: "Осколок 3 (ч)", def: 10, step: "0.5" },
    { key: "Shard4UnlockHours", label: "Shard 4 (h)", ru: "Осколок 4 (ч)", def: 15, step: "0.5" },
    { key: "Shard5UnlockHours", label: "Shard 5 (h)", ru: "Осколок 5 (ч)", def: 20, step: "0.5" },
  ];
  const STRING_FIELDS: { key: keyof RunesConfigFile; label: string; ru: string }[] = [
    { key: "AbilityNamePrefix", label: "Ability name prefix", ru: "Префикс названий способностей" },
    { key: "FailSound", label: "Fail sound", ru: "Звук неудачи" },
  ];
  const KNOWN_KEYS = new Set<string>([
    ...GENERAL_NUM.map((f) => f.key), ...UNLOCK_NUM.map((f) => f.key), ...STRING_FIELDS.map((f) => f.key),
    "EnablePlaytimeUnlock", "RequireOutOfCombat", "ParamCaps",
  ]);

  let caps = $derived(Object.entries(configData?.ParamCaps ?? {}));
  let unknownKeys = $derived(configData ? Object.keys(configData).filter((k) => !KNOWN_KEYS.has(k)) : []);

  async function selectFolder() {
    const result = await open({ directory: true, title: t("chaosarena.selectFrameworkFolder", lang) });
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
      const path = `${frameworkPath.replace(/[\\/]+$/, "")}/runes-config.json`;
      if (!(await api.checkFileExists(path))) {
        configData = null; configPath = "";
        error = t("runesconfig.fileNotFound", lang);
      } else {
        const text = await api.readTextFile(path);
        configPath = path;
        configData = parseJsonText(text);
        seedSnapshot(path, configData);
        unsaved = false;
      }
    } catch (e: any) { error = e?.message || String(e); }
    loading = false;
  }

  function markChanged() {
    unsaved = true;
    configData = { ...configData! };
    if (configPath) recordChange(configPath, "config", "runes-config", configData);
  }

  function setField(key: string, value: any) {
    if (!configData) return;
    (configData as any)[key] = value;
    markChanged();
  }

  function num(e: Event, fallback: number): number {
    const v = parseFloat((e.target as HTMLInputElement).value);
    return Number.isFinite(v) ? v : fallback;
  }

  function setCap(key: string, value: number) {
    if (!configData) return;
    configData.ParamCaps = { ...(configData.ParamCaps ?? {}), [key]: value };
    markChanged();
  }

  function removeCap(key: string) {
    if (!configData?.ParamCaps) return;
    const next = { ...configData.ParamCaps };
    delete next[key];
    configData.ParamCaps = next;
    markChanged();
  }

  function addCap() {
    const key = newCapKey.trim();
    if (!key || !configData) return;
    setCap(key, configData.ParamCaps?.[key] ?? 0);
    newCapKey = "";
  }

  async function save() {
    if (!configPath || !configData) return;
    saveStatus = "...";
    try {
      await saveJsonFile(configPath, configData, false); markSaved(configPath, configData);
      unsaved = false; saveStatus = t("common.saved", lang);
      setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  $effect(() => { if (frameworkPath) load(); });
  $effect(() => onEditorSave(save, unsaved));
  $effect(() => onEditorHistory((entry, dir) => {
    if (!configPath) return;
    const data = snapshotFor(entry, dir, configPath);
    if (data == null) return;
    configData = data; unsaved = true;
  }));
</script>

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100 flex items-center gap-2"><Hexagon size={16} class="text-purple-400" />{t("runesconfig.title", lang)}</h2>
    <span class="text-xs text-zinc-500">{configPath ? "runes-config.json" : ""}</span>
    <div class="ml-auto flex items-center gap-2">
      <button onclick={selectFolder} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><FolderOpen size={13} />{t("chaosarena.selectFolder", lang)}</button>
      <button onclick={load} disabled={loading || !frameworkPath} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if unsaved}<button onclick={save} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{t("common.save", lang)}</button>{/if}
    </div>
  </div>
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if frameworkPath}<div class="mx-6 mt-3 flex items-start gap-2 bg-sky-500/5 border border-sky-500/20 rounded-md p-3 text-xs text-sky-300/90"><AlertCircle size={14} class="shrink-0 mt-0.5" /><span>{t("runesconfig.defaultHint", lang)}</span></div>{/if}
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  {#if !frameworkPath}
    <div class="flex-1 flex items-center justify-center text-zinc-500 text-sm">{t("chaosarena.selectFrameworkFolderToBegin", lang)}</div>
  {:else if loading}
    <div class="flex-1 flex items-center justify-center text-zinc-500 text-sm"><RefreshCw size={16} class="animate-spin mr-2" /></div>
  {:else if configData}
    <div class="flex-1 overflow-y-auto p-6">
      <div class="max-w-3xl space-y-6">
        <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-4">
          <h3 class="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{t("runesconfig.general", lang)}</h3>
          <div class="grid grid-cols-2 lg:grid-cols-3 gap-3">
            {#each GENERAL_NUM as f}
              <label class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? f.ru : f.label}</span>
                <input type="number" step={f.step ?? "1"} value={(configData as any)[f.key] ?? f.def} onchange={(e) => setField(f.key, num(e, f.def))} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5" />
              </label>
            {/each}
            {#each STRING_FIELDS as f}
              <label class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? f.ru : f.label}</span>
                <input type="text" value={(configData as any)[f.key] ?? ""} onchange={(e) => setField(f.key, (e.target as HTMLInputElement).value)} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 font-mono" />
              </label>
            {/each}
          </div>
          <BoolToggle value={configData.RequireOutOfCombat ?? true} onchange={(v: boolean) => setField("RequireOutOfCombat", v)} label="RequireOutOfCombat" />
        </div>

        <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-4">
          <h3 class="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{t("runesconfig.unlock", lang)}</h3>
          <BoolToggle value={configData.EnablePlaytimeUnlock ?? false} onchange={(v: boolean) => setField("EnablePlaytimeUnlock", v)} label="EnablePlaytimeUnlock" />
          <div class="grid grid-cols-3 lg:grid-cols-6 gap-3 {configData.EnablePlaytimeUnlock ? '' : 'opacity-50'}">
            {#each UNLOCK_NUM as f}
              <label class="flex flex-col gap-0.5">
                <span class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? f.ru : f.label}</span>
                <input type="number" step={f.step ?? "1"} value={(configData as any)[f.key] ?? f.def} onchange={(e) => setField(f.key, num(e, f.def))} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5" />
              </label>
            {/each}
          </div>
        </div>

        <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 space-y-3">
          <h3 class="text-xs font-semibold text-zinc-400 uppercase tracking-wider">{t("runesconfig.paramCaps", lang)} <span class="text-zinc-600 normal-case">({caps.length})</span></h3>
          <div class="grid grid-cols-2 lg:grid-cols-3 gap-2">
            {#each caps as [key, value] (key)}
              <div class="flex items-center gap-1.5">
                <span class="text-[11px] font-mono text-zinc-400 truncate flex-1" title={key}>{key}</span>
                <input type="number" step="any" {value} onchange={(e) => setCap(key, num(e, value as number))} class="w-20 text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1" />
                <button onclick={() => removeCap(key)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
              </div>
            {/each}
          </div>
          <div class="flex items-center gap-2">
            <input type="text" bind:value={newCapKey} placeholder="paramName" onkeydown={(e) => { if (e.key === "Enter") addCap(); }} class="text-xs bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 font-mono" />
            <button onclick={addCap} class="flex items-center gap-1 text-xs text-zinc-400 hover:text-zinc-200"><Plus size={12} />{t("runesconfig.addCap", lang)}</button>
          </div>
        </div>

        {#if unknownKeys.length > 0}
          <div class="bg-zinc-900/30 border border-zinc-800 rounded-lg p-4 space-y-1">
            <h3 class="text-xs font-semibold text-zinc-500 uppercase tracking-wider">{t("runesconfig.unknownKeys", lang)}</h3>
            <div class="text-[11px] font-mono text-zinc-500">{unknownKeys.join(", ")}</div>
          </div>
        {/if}
      </div>
    </div>
  {/if}
</div>
