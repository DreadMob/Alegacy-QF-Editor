<script lang="ts">
  import { untrack } from "svelte";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import { RefreshCw, Save, Plus, X, AlertCircle, AlertTriangle, Trash2, Monitor } from "@lucide/svelte";
  import { saveJsonFile, api } from "../lib/fileService";
  import { invoke } from "@tauri-apps/api/core";
  import { recordChange, seedSnapshot, markSaved, snapshotFor, onEditorHistory } from "../lib/dirtyStore";
  import { t, type Lang } from "../lib/i18n";
  import LangKeySelect from "./LangKeySelect.svelte";

  interface Props { modPath: string; lang: Lang;  tabsProp?: ("gui" | "mobnames" | "icons" | "infogui")[]; }
  let { modPath, lang, tabsProp }: Props = $props();

  let visibleTabs = $derived<string[]>(tabsProp ?? ["gui", "mobnames", "icons", "infogui"]);
  let tab = $state<string>(untrack(() => visibleTabs[0] ?? "gui"));
  let titleKey = $derived(tabsProp ? (visibleTabs.includes("icons") ? "sidebar.namesIcons" : "sidebar.interface") : "display.display");
  let loading = $state(false);
  let error = $state("");
  let unsaved = $state(false);
  let saveStatus = $state("");
  let localizationData = $state<Record<string, Record<string, string>>>({});

  // mobdisplaynames: a flat `code -> name` map. The framework reads `config/mobdisplaynames-{lang}.json`
  // (or its base language) INSTEAD of the default `config/mobdisplaynames.json` when it exists.
  interface JsonFile { path: string; data: any }
  interface ConfigSet { files: JsonFile[]; new_file_dir: string | null }
  let guiFiles = $state<JsonFile[]>([]);
  let mobFiles = $state<JsonFile[]>([]);
  let mobFileIdx = $state(0);
  let mobMigrated = $state<string[]>([]);
  let newMobLang = $state("");
  let customIcons = $state<JsonFile | null>(null);
  let infoGui = $state<JsonFile | null>(null);
  /** `<first asset dir>/config` — where a new mobdisplaynames/customicons/infogui file goes. */
  let configDir = $state<string | null>(null);

  const MOB_BASE = "mobdisplaynames";
  const fileName = (p: string) => p.split(/[\\/]/).pop() ?? p;
  const sepOf = (p: string) => (p.includes("\\") && !p.includes("/") ? "\\" : "/");
  const dirOf = (p: string) => p.replace(/[\\/][^\\/]*$/, "");
  function mobFileLabel(f: JsonFile): string {
    const name = fileName(f.path).replace(/\.json$/i, "");
    const parent = fileName(dirOf(f.path));
    if (parent === MOB_BASE) return `${MOB_BASE}/${name}`;
    if (name === MOB_BASE) return t("display.mobFileDefault", lang);
    return name.startsWith(MOB_BASE + "-") ? name.slice(MOB_BASE.length + 1) : name;
  }

  /** Old editor files kept the names under `mobDisplayNames`; the framework reads only the flat map. */
  function migrateMobNames(data: any): any | null {
    if (!data || typeof data !== "object" || Array.isArray(data)) return null;
    const legacy = data.mobDisplayNames;
    if (!legacy || typeof legacy !== "object" || Array.isArray(legacy)) return null;
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(data)) {
      if (k !== "mobDisplayNames") { out[k] = v; continue; }
      for (const [lk, lv] of Object.entries(legacy)) if (!(lk in data) && typeof lv === "string") out[lk] = lv;
    }
    return out;
  }
  const mobEntries = (data: any): [string, string][] =>
    data && typeof data === "object" && !Array.isArray(data)
      ? (Object.entries(data).filter(([, v]) => typeof v === "string") as [string, string][])
      : [];

  async function load() {
    if (!modPath) return;
    loading = true; error = "";
    try {
      const [g, m, c, i, loc] = await Promise.all([
        api.loadGuiConfigs(modPath),
        invoke<ConfigSet>("load_config_set", { modPath, name: MOB_BASE }),
        api.loadCustomIcons(modPath),
        api.loadInfogui(modPath),
        api.loadLocalization(modPath),
      ]);
      guiFiles = g.map((x: any) => ({ path: x.path, data: x.data }));
      configDir = m.new_file_dir ? dirOf(m.new_file_dir) : null;
      const migrated: string[] = [];
      mobFiles = m.files.map((f) => {
        const flat = migrateMobNames(f.data);
        if (flat) migrated.push(f.path);
        return { path: f.path, data: flat ?? f.data };
      });
      mobMigrated = migrated;
      const defIdx = mobFiles.findIndex((f) => fileName(f.path).toLowerCase() === `${MOB_BASE}.json`);
      if (mobFileIdx >= mobFiles.length || mobFileIdx < 0) mobFileIdx = defIdx >= 0 ? defIdx : 0;
      customIcons = c;
      infoGui = i;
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
      if (migrated.length) markChanged(); else unsaved = false;
    } catch (e: any) { error = e?.message || e; }
    loading = false;
  }

  const scopeKey = () => `${modPath}::display`;
  const snapshot = () => ({ guiFiles, mobFiles, customIcons, infoGui });
  function markChanged() { unsaved = true; recordChange(scopeKey(), "config", "display", snapshot()); }
  function applySnapshot(d: any) {
    guiFiles = d.guiFiles; mobFiles = d.mobFiles ?? []; customIcons = d.customIcons; infoGui = d.infoGui;
    if (mobFileIdx >= mobFiles.length) mobFileIdx = 0;
    unsaved = true;
  }

  async function save() {
    saveStatus = "...";
    try {
      for (const f of guiFiles) await saveJsonFile(f.path, f.data, false);
      for (const f of mobFiles) await saveJsonFile(f.path, f.data, false);
      if (customIcons) await saveJsonFile(customIcons.path, customIcons.data, false);
      if (infoGui) await saveJsonFile(infoGui.path, infoGui.data, false);
      markSaved(scopeKey(), snapshot());
      mobMigrated = [];
      unsaved = false; saveStatus = t("common.saved", lang);
      setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  function newConfigPath(file: string, near?: JsonFile): string | null {
    const base = near ? dirOf(near.path) : configDir ?? (mobFiles[0] ? dirOf(mobFiles[0].path) : null);
    return base ? `${base}${sepOf(base)}${file}` : null;
  }

  // --- mob display names ---
  let mobFile = $derived<JsonFile | null>(mobFiles[mobFileIdx] ?? null);
  function createMobFile(langCode: string) {
    const code = langCode.trim().toLowerCase();
    if (code && !/^[a-z]{2,3}(-[a-z0-9]+)?$/.test(code)) return;
    const name = code ? `${MOB_BASE}-${code}.json` : `${MOB_BASE}.json`;
    const existing = mobFiles.findIndex((f) => fileName(f.path).toLowerCase() === name);
    if (existing >= 0) { mobFileIdx = existing; newMobLang = ""; return; }
    // Next to the default file; a new language file starts from its names so it can be translated in place.
    const def = mobFiles.find((f) => fileName(f.path).toLowerCase() === `${MOB_BASE}.json`);
    const path = newConfigPath(name, def);
    if (!path) return;
    const seed: Record<string, string> = {};
    if (code && def) for (const [k, v] of mobEntries(def.data)) seed[k] = v;
    mobFiles = [...mobFiles, { path, data: seed }];
    mobFileIdx = mobFiles.length - 1;
    newMobLang = "";
    markChanged();
  }
  function addMobName() {
    if (!mobFile) return;
    if (!mobFile.data || typeof mobFile.data !== "object" || Array.isArray(mobFile.data)) mobFile.data = {};
    let key = "game:creature", n = 2;
    while (key in mobFile.data) key = `game:creature${n++}`;
    mobFile.data[key] = "";
    markChanged();
  }
  function removeMobName(key: string) {
    if (!mobFile) return;
    delete mobFile.data[key];
    markChanged();
  }
  /** Rename keeping the key's place, so the minimal-diff save touches one line. */
  function renameMobName(oldKey: string, newKey: string) {
    if (!mobFile) return;
    newKey = newKey.trim();
    if (!newKey || newKey === oldKey || newKey in mobFile.data) { mobFile.data = { ...mobFile.data }; return; }
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(mobFile.data)) out[k === oldKey ? newKey : k] = v;
    mobFile.data = out;
    markChanged();
  }

  // --- custom icons: customIcons[{ key, template, args }] built by CustomIconTemplateRegistry ---
  type ArgKind = "facets" | "color" | "number";
  /** Templates the framework registers (CrystalIconTemplate is the only one) and the args they read, with defaults. */
  const ICON_TEMPLATES: Record<string, { name: string; kind: ArgKind; def: string }[]> = {
    crystal: [
      { name: "facets", kind: "facets", def: "4" },
      { name: "bodyColor", kind: "color", def: "#A78BFA" },
      { name: "glowColor", kind: "color", def: "#C4B5FD" },
      { name: "glowAlpha", kind: "number", def: "0.25" },
      { name: "highlightColor", kind: "color", def: "#E9D5FF" },
      { name: "highlightAlpha", kind: "number", def: "0.55" },
      { name: "coreColor", kind: "color", def: "#DDD6FE" },
      { name: "coreAlpha", kind: "number", def: "0.40" },
      { name: "coreRadius", kind: "number", def: "0.22" },
      { name: "bodyScale", kind: "number", def: "0.85" },
      { name: "highlightScale", kind: "number", def: "0.38" },
      { name: "glowScale", kind: "number", def: "1.15" },
    ],
  };
  const FACETS = ["4", "6", "8", "jagged"];
  const knownArgs = (template: string) => (ICON_TEMPLATES[template] ?? []).map((a) => a.name);
  function otherArgs(icon: any): Record<string, any> {
    const known = knownArgs(icon.template);
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(icon.args ?? {})) if (!known.includes(k)) out[k] = v;
    return out;
  }
  function setArg(icon: any, name: string, value: any) {
    if (!icon.args || typeof icon.args !== "object") icon.args = {};
    if (value === "" || value === undefined || value === null) delete icon.args[name];
    else icon.args[name] = value;
    markChanged();
  }
  function setOtherArgs(icon: any, text: string) {
    let parsed: any;
    try { parsed = text.trim() ? JSON.parse(text) : {}; } catch { return; }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return;
    const known = knownArgs(icon.template);
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(icon.args ?? {})) if (known.includes(k)) out[k] = v;
    icon.args = { ...out, ...parsed };
    markChanged();
  }
  function createCustomIcons() {
    const path = newConfigPath("customicons.json");
    if (!path) return;
    customIcons = { path, data: { customIcons: [] } };
    markChanged();
  }
  function addCustomIcon() {
    if (!customIcons) return;
    if (!Array.isArray(customIcons.data.customIcons)) customIcons.data.customIcons = [];
    customIcons.data.customIcons.push({ key: "", template: "crystal", args: {} });
    markChanged(); customIcons = { ...customIcons };
  }
  function removeCustomIcon(idx: number) {
    if (!customIcons) return;
    customIcons.data.customIcons.splice(idx, 1);
    markChanged(); customIcons = { ...customIcons };
  }

  // --- info window: { titleKey, tabs: [{ tabLangKey, bodyLangKey }] } ---
  const INFO_LEGACY = ["id", "labelKey", "content"];
  function createInfoGui() {
    const path = newConfigPath("infogui.json");
    if (!path) return;
    infoGui = { path, data: { titleKey: "", tabs: [] } };
    markChanged();
  }
  function addInfoRow() {
    if (!infoGui) return;
    if (!Array.isArray(infoGui.data.tabs)) infoGui.data.tabs = [];
    infoGui.data.tabs.push({ tabLangKey: "", bodyLangKey: "" });
    markChanged(); infoGui = { ...infoGui };
  }
  function removeInfoRow(tIdx: number) {
    if (!infoGui) return;
    infoGui.data.tabs.splice(tIdx, 1);
    markChanged(); infoGui = { ...infoGui };
  }
  function setTabKey(tb: any, v: string) {
    tb.tabLangKey = v;
    // the old editor wrote the tab name as labelKey, which the framework never read
    if ("labelKey" in tb) delete tb.labelKey;
    markChanged();
  }

  $effect(() => { if (modPath) load(); });
  $effect(() => onEditorHistory((entry, dir) => {
    const data = snapshotFor(entry, dir, scopeKey());
    if (data == null) return;
    applySnapshot(data);
  }));
  $effect(() => onEditorSave(save, unsaved));
</script>

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100 flex items-center gap-2"><Monitor size={16} class="text-amber-400" />{t(titleKey, lang)}</h2>
    {#if visibleTabs.length > 1}
      <div class="flex items-center gap-0.5 bg-zinc-900 border border-zinc-800 rounded-md p-0.5 ml-3">
        {#if visibleTabs.includes("gui")}<button data-tour="display-tab-gui" onclick={() => tab = "gui"} class="px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'gui' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{t("display.gui", lang)}</button>{/if}
        {#if visibleTabs.includes("mobnames")}<button data-tour="display-tab-mobnames" onclick={() => tab = "mobnames"} class="px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'mobnames' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{t("display.mobs", lang)}</button>{/if}
        {#if visibleTabs.includes("icons")}<button data-tour="display-tab-icons" onclick={() => tab = "icons"} class="px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'icons' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{t("display.icons", lang)}</button>{/if}
        {#if visibleTabs.includes("infogui")}<button data-tour="display-tab-infogui" onclick={() => tab = "infogui"} class="px-2.5 py-1 rounded text-xs font-medium transition-colors {tab === 'infogui' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}">{t("display.infoGui", lang)}</button>{/if}
      </div>
    {/if}
    <div class="flex items-center gap-2 ml-auto">
      <button onclick={load} disabled={loading} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if unsaved}<button onclick={save} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{t("common.save", lang)}</button>{/if}
    </div>
  </div>
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  <div class="flex-1 overflow-y-auto p-6">
    {#if tab === "gui"}
      {#if guiFiles.length > 0}
        <div class="max-w-3xl space-y-4">
          {#each guiFiles as f}
            <div class="border border-zinc-800 rounded-lg p-4 space-y-3">
              <span class="font-mono text-sm text-amber-400 font-semibold">{f.path.split(/[\\/]/).pop()}</span>
              {#each Object.entries(f.data) as [key, val]}
                <div>
                  <span class="text-[10px] text-zinc-500 uppercase block mb-1">{key}</span>
                  {#if typeof val === "string"}
                    <input type="text" value={val} onchange={(e) => { f.data[key] = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" />
                  {:else if typeof val === "number"}
                    <input type="number" value={val} onchange={(e) => { f.data[key] = parseFloat((e.target as HTMLInputElement).value) || 0; markChanged(); }} class="w-full text-xs" />
                  {:else}
                    <textarea value={JSON.stringify(val, null, 2)} onchange={(e) => { try { f.data[key] = JSON.parse((e.target as HTMLTextAreaElement).value); markChanged(); } catch {} }} class="w-full text-xs font-mono bg-zinc-900 border border-zinc-800 rounded-md p-2 h-24"></textarea>
                  {/if}
                </div>
              {/each}
            </div>
          {/each}
        </div>
      {:else}
        <div class="text-sm text-zinc-500 italic">{t("display.noGuiConfigsFound", lang)}</div>
      {/if}

    {:else if tab === "mobnames"}
      <div class="max-w-2xl space-y-3">
        <div class="flex items-center justify-between">
          <h3 class="text-base font-semibold text-zinc-100">{t("display.mobDisplayNames", lang)}</h3>
          {#if mobFile}<button onclick={addMobName} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {t("common.add", lang)}</button>{/if}
        </div>
        <p class="text-[11px] text-zinc-500">{t("display.mobFilesHint", lang)}</p>
        <div class="flex flex-wrap items-center gap-1.5">
          {#each mobFiles as f, fIdx}
            <button onclick={() => mobFileIdx = fIdx} title={f.path} class="px-2.5 py-1 rounded text-xs font-mono border transition-colors {fIdx === mobFileIdx ? 'bg-zinc-700 border-zinc-600 text-zinc-100' : 'bg-zinc-900 border-zinc-800 text-zinc-500 hover:text-zinc-300'}">{mobFileLabel(f)} <span class="text-zinc-500">({mobEntries(f.data).length})</span></button>
          {/each}
          {#if !mobFiles.some((f) => fileName(f.path).toLowerCase() === "mobdisplaynames.json") && (configDir || mobFiles.length)}
            <button onclick={() => createMobFile("")} class="px-2.5 py-1 rounded text-xs border border-dashed border-zinc-700 text-zinc-400 hover:text-zinc-200">{t("display.createFile", lang, ["mobdisplaynames.json"])}</button>
          {/if}
          {#if configDir || mobFiles.length}
            <div class="flex items-center gap-1 ml-1">
              <input type="text" bind:value={newMobLang} onkeydown={(e) => { if (e.key === "Enter") createMobFile(newMobLang); }} placeholder={t("display.newLangPlaceholder", lang)} class="w-36 text-xs font-mono" />
              <button onclick={() => createMobFile(newMobLang)} disabled={!/^[a-zA-Z]{2,3}(-[a-zA-Z0-9]+)?$/.test(newMobLang.trim())} class="flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300 disabled:opacity-40"><Plus size={12} /> {t("display.addLanguage", lang)}</button>
            </div>
          {/if}
        </div>
        {#if mobFile && mobMigrated.includes(mobFile.path)}
          <div class="flex items-start gap-2 bg-amber-500/10 border border-amber-500/30 rounded-md p-2 text-xs text-amber-300"><AlertTriangle size={13} class="shrink-0 mt-0.5" /><span>{t("display.mobLegacyMigrated", lang)}</span></div>
        {/if}
        {#if mobFile}
          {#each mobEntries(mobFile.data) as [key, val] (key)}
            <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2">
              <input type="text" value={key} onchange={(e) => renameMobName(key, (e.target as HTMLInputElement).value)} placeholder={t("display.mobCodePlaceholder", lang)} class="w-48 text-xs font-mono bg-transparent border-none p-0 focus:ring-0" />
              <span class="text-zinc-600">=</span>
              <input type="text" value={val} onchange={(e) => { mobFile!.data[key] = (e.target as HTMLInputElement).value; markChanged(); }} placeholder={t("display.mobNamePlaceholder", lang)} class="flex-1 text-xs bg-transparent border-none p-0 focus:ring-0" />
              <button onclick={() => removeMobName(key)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
            </div>
          {/each}
        {:else}
          <div class="text-sm text-zinc-500 italic">{t("display.mobdisplaynamesJsonNotFound", lang)}</div>
        {/if}
      </div>

    {:else if tab === "icons"}
      {#if customIcons}
        <div class="max-w-3xl space-y-3">
          <div class="flex items-center justify-between"><h3 class="text-base font-semibold text-zinc-100">{t("display.customIcons", lang)}</h3><button onclick={addCustomIcon} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {t("common.add", lang)}</button></div>
          {#if Array.isArray(customIcons.data.icons) && customIcons.data.icons.length}
            <div class="flex items-start gap-2 bg-amber-500/10 border border-amber-500/30 rounded-md p-2 text-xs text-amber-300"><AlertTriangle size={13} class="shrink-0 mt-0.5" /><span>{t("display.iconLegacy", lang, [customIcons.data.icons.length])}</span></div>
          {/if}
          {#each Array.isArray(customIcons.data.customIcons) ? customIcons.data.customIcons : [] as icon, idx}
            <div class="border border-zinc-800 rounded-lg p-3 space-y-2">
              <div class="flex items-end gap-3">
                <label class="flex-1 flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("display.iconKey", lang)}</span>
                  <span class="text-[9px] text-zinc-600">{t("display.iconKeyHint", lang)}</span>
                  <input type="text" value={icon.key || ""} onchange={(e) => { icon.key = (e.target as HTMLInputElement).value; markChanged(); }} class="w-full text-xs font-mono" placeholder="case:tier1" />
                </label>
                <label class="w-40 flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("display.iconTemplate", lang)}</span>
                  <select value={icon.template || ""} onchange={(e) => { icon.template = (e.target as HTMLSelectElement).value; markChanged(); }} class="text-xs bg-zinc-800 border border-zinc-700 rounded px-1.5 py-1 text-zinc-300 font-mono">
                    {#each Object.keys(ICON_TEMPLATES) as tpl}<option value={tpl}>{tpl}</option>{/each}
                    {#if icon.template && !(icon.template in ICON_TEMPLATES)}<option value={icon.template}>{icon.template}</option>{/if}
                    {#if !icon.template}<option value="">—</option>{/if}
                  </select>
                </label>
                <button onclick={() => removeCustomIcon(idx)} class="text-zinc-500 hover:text-red-400 mb-1.5"><Trash2 size={13} /></button>
              </div>
              {#if !icon.key}<div class="text-[11px] text-amber-400">{t("display.iconNoKey", lang)}</div>{/if}
              {#if !(icon.template in ICON_TEMPLATES)}<div class="text-[11px] text-amber-400">{t("display.iconUnknownTemplate", lang)}</div>{/if}
              {#if ICON_TEMPLATES[icon.template]}
                <span class="text-[10px] text-zinc-500 uppercase font-semibold block">{t("display.iconArgs", lang)}</span>
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {#each ICON_TEMPLATES[icon.template] as arg}
                    {@const cur = icon.args?.[arg.name]}
                    <label class="flex flex-col gap-0.5">
                      <span class="text-[10px] text-zinc-400 font-mono">{arg.name}</span>
                      {#if arg.kind === "facets"}
                        <select value={cur === undefined ? "" : String(cur)} onchange={(e) => { const v = (e.target as HTMLSelectElement).value; setArg(icon, arg.name, v === "" ? "" : (v === "jagged" ? v : parseInt(v, 10))); }} class="text-xs bg-zinc-800 border border-zinc-700 rounded px-1.5 py-1 text-zinc-300 font-mono">
                          <option value="">— ({arg.def})</option>
                          {#each FACETS as fc}<option value={fc}>{fc}</option>{/each}
                          {#if cur !== undefined && !FACETS.includes(String(cur))}<option value={String(cur)}>{String(cur)}</option>{/if}
                        </select>
                      {:else if arg.kind === "color"}
                        <div class="flex items-center gap-1">
                          <input type="color" value={typeof cur === "string" && /^#[0-9a-fA-F]{6}$/.test(cur) ? cur : arg.def} onchange={(e) => setArg(icon, arg.name, (e.target as HTMLInputElement).value.toUpperCase())} class="w-7 h-6 p-0 border border-zinc-700 rounded bg-transparent shrink-0" />
                          <input type="text" value={cur ?? ""} onchange={(e) => setArg(icon, arg.name, (e.target as HTMLInputElement).value.trim())} placeholder={arg.def} class="w-full text-xs font-mono" />
                        </div>
                      {:else}
                        <input type="number" step="0.01" value={cur ?? ""} onchange={(e) => { const raw = (e.target as HTMLInputElement).value; const n = parseFloat(raw); setArg(icon, arg.name, raw === "" || isNaN(n) ? "" : n); }} placeholder={arg.def} class="w-full text-xs" />
                      {/if}
                    </label>
                  {/each}
                </div>
              {/if}
              <details open={Object.keys(otherArgs(icon)).length > 0}>
                <summary class="text-[10px] text-zinc-500 uppercase font-semibold cursor-pointer">{t("display.iconOtherArgs", lang)}</summary>
                <textarea value={JSON.stringify(otherArgs(icon), null, 2)} onchange={(e) => setOtherArgs(icon, (e.target as HTMLTextAreaElement).value)} class="mt-1 w-full text-xs font-mono bg-zinc-900 border border-zinc-800 rounded-md p-2 h-20"></textarea>
              </details>
            </div>
          {/each}
        </div>
      {:else}
        <div class="space-y-2">
          <div class="text-sm text-zinc-500 italic">{t("display.customiconsJsonNotFound", lang)}</div>
          {#if configDir}<button onclick={createCustomIcons} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {t("display.createFile", lang, ["customicons.json"])}</button>{/if}
        </div>
      {/if}

    {:else if tab === "infogui"}
      {#if infoGui}
        <div class="max-w-3xl space-y-4">
          <h3 class="text-base font-semibold text-zinc-100">{t("display.infoGui", lang)}</h3>
          <div class="flex flex-col gap-0.5">
            <span class="text-[10px] text-zinc-500 uppercase font-semibold">Title Lang Key</span>
            <span class="text-[9px] text-zinc-600 mb-0.5">{t("display.localizationKeyForTitle", lang)} · {t("display.infoTitleHint", lang)}</span>
            <LangKeySelect value={infoGui!.data.titleKey || ""} {lang} {localizationData} onchange={(v) => { infoGui!.data.titleKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
          </div>
          {#each Array.isArray(infoGui.data.tabs) ? infoGui.data.tabs : [] as tb, tIdx}
            {@const legacy = INFO_LEGACY.filter((k) => tb && k in tb)}
            <div class="border border-zinc-800 rounded-lg p-4 space-y-3">
              <div class="flex items-center justify-between">
                <span class="font-mono text-sm text-amber-400 font-semibold">{tb.tabLangKey || tb.labelKey || tb.id || `Tab ${tIdx + 1}`}</span>
                <button onclick={() => removeInfoRow(tIdx)} class="text-zinc-500 hover:text-red-400"><Trash2 size={13} /></button>
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">Tab Lang Key</span>
                  <span class="text-[9px] text-zinc-600 mb-0.5">{t("display.localizationKeyForTabName", lang)}</span>
                  <LangKeySelect value={tb.tabLangKey || tb.labelKey || ""} {lang} {localizationData} onchange={(v) => setTabKey(tb, v)} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                </div>
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">Body Lang Key</span>
                  <span class="text-[9px] text-zinc-600 mb-0.5">{t("display.localizationKeyForBodyContent", lang)}</span>
                  <LangKeySelect value={tb.bodyLangKey || ""} {lang} {localizationData} onchange={(v) => { tb.bodyLangKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                </div>
              </div>
              {#if !tb.tabLangKey || !tb.bodyLangKey}<div class="text-[11px] text-amber-400">{t("display.infoTabIncomplete", lang)}</div>{/if}
              {#if legacy.length}<div class="text-[11px] text-zinc-500">{t("display.infoLegacyFields", lang, [legacy.join(", ")])}</div>{/if}
            </div>
          {/each}
          <button onclick={addInfoRow} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {t("display.addTab", lang)}</button>
        </div>
      {:else}
        <div class="space-y-2">
          <div class="text-sm text-zinc-500 italic">{t("display.infoguiJsonNotFound", lang)}</div>
          {#if configDir}<button onclick={createInfoGui} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {t("display.createFile", lang, ["infogui.json"])}</button>{/if}
        </div>
      {/if}
    {/if}
  </div>
</div>
