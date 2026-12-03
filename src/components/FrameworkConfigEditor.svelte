<script lang="ts">
  import { RefreshCw, Save, AlertCircle, FileJson, FolderOpen, Search } from "@lucide/svelte";
  import { api, saveJsonFile } from "../lib/fileService";
  import { t, type Lang } from "../lib/i18n";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import { recordChange, seedSnapshot, markSaved, snapshotFor, onEditorHistory } from "../lib/dirtyStore";
  import { open } from "@tauri-apps/plugin-dialog";
  import BoolToggle from "./BoolToggle.svelte";
  import GuiThemePreview from "./GuiThemePreview.svelte";

  interface Props { lang: Lang; }
  let { lang }: Props = $props();

  let frameworkPath = $state<string>(localStorage.getItem("alegacy-framework-path") || "");
  let configs = $state<{ path: string; relative_path: string; data: any; shipped_default?: boolean }[]>([]);
  let loading = $state(false);
  let error = $state("");
  let selected = $state<number>(-1);
  let unsavedChanges = $state<Set<string>>(new Set());
  let saveStatus = $state("");
  let searchText = $state("");

  // module-switches.json: only these two switches are read by the framework (WorldEventSystem,
  // ChaosArenaSystem); the others in ModuleSwitchesConfig.cs are declared but never checked.
  const MODULE_SWITCHES_SCHEMA: { key: string; label: string; ru: string }[] = [
    { key: "WorldEventsEnabled", label: "World Events", ru: "События мира" },
    { key: "ChaosArenaEnabled", label: "Chaos Arena", ru: "Арена Хаоса" },
  ];

  function isModuleSwitches(): boolean {
    return !!current && current.relative_path.endsWith("module-switches.json");
  }

  const GUI_THEME_COLOR_FIELDS: { key: string; label: string; ru: string }[] = [
    { key: "PrimaryAccent", label: "Primary Accent", ru: "Основной акцент" },
    { key: "SecondaryAccent", label: "Secondary Accent", ru: "Вторичный акцент" },
    { key: "CurrencyColor", label: "Currency", ru: "Валюта" },
    { key: "Success", label: "Success", ru: "Успех" },
    { key: "Danger", label: "Danger", ru: "Опасность" },
    { key: "Warning", label: "Warning", ru: "Предупреждение" },
    { key: "Gold", label: "Gold", ru: "Золото" },
    { key: "TextPrimary", label: "Text Primary", ru: "Основной текст" },
    { key: "TextSecondary", label: "Text Secondary", ru: "Вторичный текст" },
    { key: "TextMuted", label: "Text Muted", ru: "Приглушённый текст" },
    { key: "TextDark", label: "Text Dark", ru: "Тёмный текст" },
    { key: "TextDim", label: "Text Dim", ru: "Тусклый текст" },
    { key: "TextWhite", label: "Text White", ru: "Белый текст" },
    { key: "BgTop", label: "BG Top", ru: "Фон сверху" },
    { key: "BgBottom", label: "BG Bottom", ru: "Фон снизу" },
    { key: "BorderColor", label: "Border Color", ru: "Цвет рамки" },
    { key: "ShopSeparator", label: "Shop Separator", ru: "Разделитель магазина" },
    { key: "PoolPreview", label: "Pool Preview", ru: "Превью пула" },
    { key: "QualityPreview", label: "Quality Preview", ru: "Превью качества" },
    { key: "CostCanBuy", label: "Cost (Can Buy)", ru: "Цена (доступно)" },
    { key: "CostCannotBuy", label: "Cost (Cannot Buy)", ru: "Цена (недоступно)" },
    { key: "PityBarBg", label: "Pity Bar BG", ru: "Фон pity-бара" },
    { key: "HudBg", label: "HUD BG", ru: "Фон HUD" },
    { key: "HudBorder", label: "HUD Border", ru: "Рамка HUD" },
    { key: "HudProgressGreen", label: "HUD Progress Green", ru: "HUD прогресс зелёный" },
    { key: "HudProgressYellow", label: "HUD Progress Yellow", ru: "HUD прогресс жёлтый" },
    { key: "HudProgressRed", label: "HUD Progress Red", ru: "HUD прогресс красный" },
    { key: "HudLabel", label: "HUD Label", ru: "Метка HUD" },
    { key: "HudValue", label: "HUD Value", ru: "Значение HUD" },
  ];

  const GUI_THEME_NUM_FIELDS: { key: string; label: string; ru: string; step?: string }[] = [
    { key: "BgAlpha", label: "BG Alpha", ru: "Прозрачность фона", step: "0.05" },
    { key: "BorderAlpha", label: "Border Alpha", ru: "Прозрачность рамки", step: "0.05" },
    { key: "BorderWidth", label: "Border Width", ru: "Толщина рамки", step: "0.5" },
    { key: "BorderRadius", label: "Border Radius", ru: "Радиус рамки", step: "0.5" },
    { key: "HudBgAlpha", label: "HUD BG Alpha", ru: "Прозрачность фона HUD", step: "0.05" },
  ];

  function isGuiTheme(): boolean {
    return !!current && current.relative_path.includes("theme");
  }

  const RUNES_NUM_FIELDS: { key: string; label: string; ru: string; step?: string }[] = [
    { key: "EquipCooldownSeconds", label: "Equip Cooldown (s)", ru: "КД экипировки (с)" },
    { key: "BossKillCurrency", label: "Boss Kill Currency", ru: "Валюта за босса" },
    { key: "CombatCooldownSeconds", label: "Combat Cooldown (s)", ru: "КД после боя (с)" },
    { key: "CoreUnlockHours", label: "Core Unlock (h)", ru: "Открытие ядра (ч)", step: "0.5" },
    { key: "Shard1UnlockHours", label: "Shard 1 Unlock (h)", ru: "Слот 1 (ч)", step: "0.5" },
    { key: "Shard2UnlockHours", label: "Shard 2 Unlock (h)", ru: "Слот 2 (ч)", step: "0.5" },
    { key: "Shard3UnlockHours", label: "Shard 3 Unlock (h)", ru: "Слот 3 (ч)", step: "0.5" },
    { key: "Shard4UnlockHours", label: "Shard 4 Unlock (h)", ru: "Слот 4 (ч)", step: "0.5" },
    { key: "Shard5UnlockHours", label: "Shard 5 Unlock (h)", ru: "Слот 5 (ч)", step: "0.5" },
  ];

  const RUNES_BOOL_FIELDS: { key: string; label: string; ru: string }[] = [
    { key: "EnablePlaytimeUnlock", label: "Playtime Unlock", ru: "Открытие по времени игры" },
    { key: "RequireOutOfCombat", label: "Require Out of Combat", ru: "Только вне боя" },
  ];

  const RUNES_SOUND_FIELDS: { key: string; label: string; ru: string }[] = [
    { key: "AbilityNamePrefix", label: "Ability Name Prefix", ru: "Префикс названий" },
    { key: "FailSound", label: "Fail Sound", ru: "Звук неудачи" },
  ];

  // Keys present in shipped files that nothing reads: hidden from the generic form, kept in the file.
  const DEAD_KEYS: Record<string, Record<string, string[]>> = {
    "alegacy-vsquest-config.json": {
      Experiments: ["SeasonPass"],
      SeasonPass: ["SeasonDefinitionsAsset", "DailyChallengeCount", "WeeklyChallengeCount", "DailyChallengeXp", "WeeklyChallengeXp"],
    },
  };
  function deadSubKeys(key: string): string[] {
    return current ? (DEAD_KEYS[current.relative_path]?.[key] ?? []) : [];
  }
  function visibleValue(key: string, value: any): any {
    const dead = deadSubKeys(key);
    if (!dead.length || !value || typeof value !== "object" || Array.isArray(value)) return value;
    return Object.fromEntries(Object.entries(value).filter(([k]) => !dead.includes(k)));
  }
  function updateObjectField(key: string, parsed: any) {
    const dead = deadSubKeys(key);
    const old = current?.data[key];
    if (dead.length && old && typeof old === "object" && parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      for (const k of dead) if (k in old && !(k in parsed)) parsed[k] = old[k];
    }
    updateField(key, parsed);
  }

  function isRunesConfig(): boolean {
    return !!current && current.relative_path.endsWith("runes-config.json");
  }

  let current = $derived.by(() => selected >= 0 && selected < configs.length ? configs[selected] : null);

  let filtered = $derived.by(() => {
    if (!searchText) return configs;
    const q = searchText.toLowerCase();
    return configs.filter(c => c.relative_path.toLowerCase().includes(q));
  });

  async function selectFrameworkFolder() {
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
      configs = await api.loadFrameworkConfigs(frameworkPath);
      for (const c of configs) seedSnapshot(c.path, c.data);
      if (configs.length > 0 && selected < 0) selected = 0;
      if (configs.length === 0) error = t("frameworkconfig.noConfigsFound", lang);
    } catch (e: any) { error = e?.message || e; }
    loading = false;
  }

  function markChanged() {
    if (!current) return;
    unsavedChanges.add(current.path);
    unsavedChanges = new Set(unsavedChanges);
    recordChange(current.path, "config", current.relative_path, current.data);
    configs = [...configs];
  }

  function updateField(key: string, value: any) {
    if (!current) return;
    current.data[key] = value;
    markChanged();
  }

  function addField() {
    if (!current) return;
    const key = prompt(t("frameworkconfig.fieldName", lang));
    if (!key) return;
    current.data[key] = "";
    markChanged();
  }

  function removeField(key: string) {
    if (!current) return;
    delete current.data[key];
    markChanged();
  }

  async function save() {
    saveStatus = "...";
    try {
      for (const path of unsavedChanges) {
        const cfg = configs.find(c => c.path === path);
        if (cfg) { await saveJsonFile(cfg.path, cfg.data, false); markSaved(cfg.path, cfg.data); }
      }
      unsavedChanges = new Set();
      saveStatus = t("bosses.saved", lang);
      setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  $effect(() => { if (frameworkPath) load(); });
  $effect(() => onEditorSave(save, unsavedChanges.size > 0));
  $effect(() => onEditorHistory((entry, dir) => {
    const idx = configs.findIndex(c => c.path === entry.filePath);
    if (idx < 0) return;
    const data = snapshotFor(entry, dir, configs[idx].path);
    if (data == null) return;
    configs[idx] = { ...configs[idx], data };
    unsavedChanges.add(entry.filePath); unsavedChanges = new Set(unsavedChanges);
    configs = [...configs];
  }));
</script>

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100">{t("frameworkconfig.frameworkConfigs", lang)}</h2>
    <span class="text-xs text-zinc-500">{configs.length}</span>
    <div class="ml-auto flex items-center gap-2">
      <button onclick={selectFrameworkFolder} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><FolderOpen size={13} />{t("frameworkconfig.folder", lang)}</button>
      <button onclick={load} disabled={loading || !frameworkPath} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if unsavedChanges.size > 0}
        <button onclick={save} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{t("quests.save", lang)}</button>
      {/if}
    </div>
  </div>
  {#if frameworkPath}<div class="px-6 py-1.5 text-[11px] text-zinc-500 bg-zinc-950 border-b border-zinc-800">{t("frameworkconfig.modConfigHint", lang)}</div>{/if}
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  {#if !frameworkPath}
    <div class="flex-1 flex flex-col items-center justify-center text-zinc-500 gap-4">
      <FileJson size={48} class="text-zinc-700" />
      <p class="text-sm">{t("frameworkconfig.selectFrameworkFolderToStart", lang)}</p>
      <button onclick={selectFrameworkFolder} class="flex items-center gap-2 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-4 py-2 rounded-md text-sm font-medium transition-colors"><FolderOpen size={16} />{t("chaosarena.selectFolder", lang)}</button>
    </div>
  {:else if loading}
    <div class="flex-1 flex items-center justify-center text-zinc-500 text-sm"><RefreshCw size={16} class="animate-spin mr-2" /></div>
  {:else if configs.length > 0}
    <div class="flex-1 flex overflow-hidden">
      <div class="w-72 border-r border-zinc-800 bg-zinc-950 flex flex-col overflow-hidden">
        <div class="p-2 border-b border-zinc-800">
          <div class="relative">
            <Search size={12} class="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-600" />
            <input type="text" placeholder={t("frameworkconfig.search", lang)} bind:value={searchText} class="w-full pl-7 pr-2 py-1.5 text-xs bg-zinc-900 border border-zinc-800 rounded text-zinc-300 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-700" />
          </div>
        </div>
        <div class="flex-1 overflow-y-auto p-2 space-y-0.5">
          {#each filtered as cfg, idx}
            {@const realIdx = configs.indexOf(cfg)}
            <button onclick={() => selected = realIdx} class="w-full flex items-center gap-2 px-3 py-2 rounded-md text-xs transition-colors {selected === realIdx ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'} {unsavedChanges.has(cfg.path) ? '!border-emerald-500/40' : ''}">
              <FileJson size={12} class="shrink-0 text-zinc-600" />
              <span class="truncate font-mono text-[11px]">{cfg.relative_path}</span>
            </button>
          {/each}
        </div>
      </div>

      <div class="flex-1 overflow-y-auto p-6">
        {#if current}
          <div class="max-w-3xl space-y-4">
            <div class="flex items-center gap-3 mb-2">
              <FileJson size={18} class="text-zinc-400" />
              <h3 class="text-sm font-semibold text-zinc-100 font-mono">{current.relative_path}</h3>
            </div>
            <div class="text-[10px] text-zinc-600 font-mono border-b border-zinc-800 pb-2">{current.path}</div>
            {#if current.shipped_default}
              <div class="flex items-start gap-2 bg-amber-500/5 border border-amber-500/30 rounded-md p-2.5 text-[11px] text-amber-300/90"><AlertCircle size={13} class="shrink-0 mt-0.5" /><span>{t("frameworkconfig.shippedDefaultHint", lang, [current.relative_path])}</span></div>
            {/if}

            <div class="space-y-2">
              {#if isModuleSwitches()}
                <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
                  <div class="text-xs text-zinc-400 mb-2 font-semibold">{t("frameworkconfig.moduleSwitches", lang)}</div>
                  <div class="mb-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-2.5 text-[11px] text-red-300"><AlertCircle size={13} class="shrink-0 mt-0.5" /><span>{t("frameworkconfig.moduleSwitchesNotRead", lang)}</span></div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {#each MODULE_SWITCHES_SCHEMA as sw}
                      <div class="flex items-center gap-3 bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2">
                        <BoolToggle value={current.data[sw.key] ?? true} onchange={(v) => updateField(sw.key, v)} label={sw.label} description={lang === "ru" ? sw.ru : sw.label} />
                      </div>
                    {/each}
                  </div>
                </div>
              {:else if isGuiTheme()}
                <div class="space-y-4">
                  <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
                    <div class="text-xs text-zinc-400 mb-3 font-semibold">{t("frameworkconfig.themeColors", lang)}</div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {#each GUI_THEME_COLOR_FIELDS as cf}
                        <div class="flex items-center gap-2 bg-zinc-950 border border-zinc-800 rounded-md px-2.5 py-1.5">
                          <input type="color" value={current.data[cf.key] || "#000000"} onchange={(e) => updateField(cf.key, (e.target as HTMLInputElement).value)} class="w-7 h-7 rounded border border-zinc-700 cursor-pointer bg-transparent" />
                          <div class="flex-1 min-w-0">
                            <div class="text-[10px] text-zinc-400">{lang === "ru" ? cf.ru : cf.label}</div>
                            <input type="text" value={current.data[cf.key] || ""} onchange={(e) => updateField(cf.key, (e.target as HTMLInputElement).value)} class="w-full text-[10px] font-mono bg-transparent text-zinc-500 focus:outline-none" />
                          </div>
                        </div>
                      {/each}
                    </div>
                  </div>
                  <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
                    <div class="text-xs text-zinc-400 mb-3 font-semibold">{t("frameworkconfig.numericParameters", lang)}</div>
                    <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                      {#each GUI_THEME_NUM_FIELDS as nf}
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase">{lang === "ru" ? nf.ru : nf.label}</span>
                          <input type="number" step={nf.step || "1"} value={current.data[nf.key] ?? 0} onchange={(e) => updateField(nf.key, parseFloat((e.target as HTMLInputElement).value))} class="w-full text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-300 focus:outline-none focus:border-zinc-700" />
                        </div>
                      {/each}
                    </div>
                  </div>
                  <GuiThemePreview theme={current.data} />
                </div>
              {:else if isRunesConfig()}
                <div class="space-y-4">
                  <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
                    <div class="text-xs text-zinc-400 mb-3 font-semibold">{t("frameworkconfig.runeParameters", lang)}</div>
                    <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                      {#each RUNES_NUM_FIELDS as nf}
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase">{lang === "ru" ? nf.ru : nf.label}</span>
                          <input type="number" step={nf.step || "1"} value={current.data[nf.key] ?? 0} onchange={(e) => updateField(nf.key, parseFloat((e.target as HTMLInputElement).value))} class="w-full text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-300 focus:outline-none focus:border-zinc-700" />
                        </div>
                      {/each}
                    </div>
                  </div>
                  <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
                    <div class="text-xs text-zinc-400 mb-3 font-semibold">{t("common.flags", lang)}</div>
                    <div class="flex flex-wrap gap-4">
                      {#each RUNES_BOOL_FIELDS as bf}
                        <BoolToggle value={current.data[bf.key] ?? false} onchange={(v) => updateField(bf.key, v)} label={bf.label} description={lang === "ru" ? bf.ru : bf.label} />
                      {/each}
                    </div>
                  </div>
                  <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
                    <div class="text-xs text-zinc-400 mb-3 font-semibold">{t("frameworkconfig.soundsPrefixes", lang)}</div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {#each RUNES_SOUND_FIELDS as sf}
                        <div class="flex flex-col gap-0.5">
                          <span class="text-[10px] text-zinc-500 uppercase">{lang === "ru" ? sf.ru : sf.label}</span>
                          <input type="text" value={current.data[sf.key] || ""} onchange={(e) => updateField(sf.key, (e.target as HTMLInputElement).value)} class="w-full text-[10px] font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-zinc-300 focus:outline-none focus:border-zinc-700" placeholder="—" />
                        </div>
                      {/each}
                    </div>
                  </div>
                </div>
              {:else}
                {#each Object.entries(current.data) as [key, value]}
                  <div class="flex items-start gap-2 bg-zinc-900 border border-zinc-800 rounded-md p-3">
                    <div class="flex-1 min-w-0">
                      <div class="text-[10px] text-zinc-500 uppercase mb-1">{key}</div>
                      {#if typeof value === "string"}
                        {#if value.length > 60}
                          <textarea value={value} onchange={(e) => updateField(key, (e.target as HTMLTextAreaElement).value)} class="w-full text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-300 focus:outline-none focus:border-zinc-700" rows="3"></textarea>
                        {:else}
                          <input type="text" value={value} onchange={(e) => updateField(key, (e.target as HTMLInputElement).value)} class="w-full text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-300 focus:outline-none focus:border-zinc-700" />
                        {/if}
                      {:else if typeof value === "number"}
                        <input type="number" value={value} onchange={(e) => updateField(key, parseFloat((e.target as HTMLInputElement).value))} class="w-full text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-300 focus:outline-none focus:border-zinc-700" />
                      {:else if typeof value === "boolean"}
                        <button onclick={() => updateField(key, !value)} class="text-xs px-2 py-1 rounded border border-zinc-700 {value ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' : 'bg-zinc-800 text-zinc-400'}">{value ? "true" : "false"}</button>
                      {:else if Array.isArray(value)}
                        <textarea value={JSON.stringify(value, null, 2)} onchange={(e) => { try { updateField(key, JSON.parse((e.target as HTMLTextAreaElement).value)); } catch {} }} class="w-full text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-300 focus:outline-none focus:border-zinc-700" rows="4"></textarea>
                      {:else if value && typeof value === "object"}
                        <textarea value={JSON.stringify(visibleValue(key, value), null, 2)} onchange={(e) => { try { updateObjectField(key, JSON.parse((e.target as HTMLTextAreaElement).value)); } catch {} }} class="w-full text-xs font-mono bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-zinc-300 focus:outline-none focus:border-zinc-700" rows="6"></textarea>
                      {/if}
                    </div>
                    <button onclick={() => removeField(key)} class="p-1 text-zinc-600 hover:text-red-400 rounded shrink-0"><RefreshCw size={12} /></button>
                  </div>
                {/each}
              {/if}
            </div>

            <button onclick={addField} class="text-xs text-zinc-500 hover:text-zinc-300 border border-dashed border-zinc-800 hover:border-zinc-700 rounded-md px-3 py-2 w-full transition-colors">+ {t("frameworkconfig.addField", lang)}</button>
          </div>
        {/if}
      </div>
    </div>
  {:else}
    <div class="flex-1 flex flex-col items-center justify-center text-zinc-500 gap-3">
      <FileJson size={48} class="text-zinc-700" />
      <p class="text-sm">{t("frameworkconfig.noConfigsFoundInSelected", lang)}</p>
      <p class="text-xs text-zinc-600">{frameworkPath}</p>
    </div>
  {/if}
</div>
