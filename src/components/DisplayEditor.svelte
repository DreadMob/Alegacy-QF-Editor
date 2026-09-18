<script lang="ts">
  import { RefreshCw, Save, Plus, X, AlertCircle, Trash2, Monitor } from "@lucide/svelte";
  import { saveJsonFile, api } from "../lib/fileService";
  import { recordChange, seedSnapshot, markSaved, snapshotFor, onEditorHistory } from "../lib/dirtyStore";
  import { t, type Lang } from "../lib/i18n";
  import LangKeySelect from "./LangKeySelect.svelte";

  interface Props { modPath: string; lang: Lang;  tabsProp?: ("gui" | "mobnames" | "icons" | "infogui")[]; }
  let { modPath, lang, tabsProp }: Props = $props();

  let visibleTabs = $derived<string[]>(tabsProp ?? ["gui", "mobnames", "icons", "infogui"]);
  let tab = $state<string>(visibleTabs[0] ?? "gui");
  let titleKey = $derived(tabsProp ? (visibleTabs.includes("icons") ? "sidebar.namesIcons" : "sidebar.interface") : "display.display");
  let loading = $state(false);
  let error = $state("");
  let unsaved = $state(false);
  let saveStatus = $state("");
  let localizationData = $state<Record<string, Record<string, string>>>({});

  let guiFiles = $state<{ path: string; data: any }[]>([]);
  let mobNames = $state<{ path: string; data: any } | null>(null);
  let customIcons = $state<{ path: string; data: any } | null>(null);
  let infoGui = $state<{ path: string; data: any } | null>(null);

  async function load() {
    if (!modPath) return;
    loading = true; error = "";
    try {
      const [g, m, c, i, loc] = await Promise.all([
        api.loadGuiConfigs(modPath),
        api.loadMobDisplayNames(modPath),
        api.loadCustomIcons(modPath),
        api.loadInfogui(modPath),
        api.loadLocalization(modPath),
      ]);
      guiFiles = g.map((x: any) => ({ path: x.path, data: x.data }));
      mobNames = m;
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
    } catch (e: any) { error = e?.message || e; }
    loading = false;
  }

  const scopeKey = () => `${modPath}::display`;
  const snapshot = () => ({ guiFiles, mobNames, customIcons, infoGui });
  function markChanged() { unsaved = true; recordChange(scopeKey(), "config", "display", snapshot()); }
  function applySnapshot(d: any) { guiFiles = d.guiFiles; mobNames = d.mobNames; customIcons = d.customIcons; infoGui = d.infoGui; unsaved = true; }

  async function save() {
    saveStatus = "...";
    try {
      for (const f of guiFiles) await saveJsonFile(f.path, f.data, false);
      if (mobNames) await saveJsonFile(mobNames.path, mobNames.data, false);
      if (customIcons) await saveJsonFile(customIcons.path, customIcons.data, false);
      if (infoGui) await saveJsonFile(infoGui.path, infoGui.data, false);
      markSaved(scopeKey(), snapshot());
      unsaved = false; saveStatus = t("common.saved", lang);
      setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  function addMobName() {
    if (!mobNames) return;
    if (!mobNames.data.mobDisplayNames) mobNames.data.mobDisplayNames = {};
    mobNames.data.mobDisplayNames["game:creature"] = "Display Name";
    markChanged(); mobNames = { ...mobNames };
  }
  function removeMobName(key: string) {
    if (!mobNames) return;
    delete mobNames.data.mobDisplayNames[key];
    markChanged(); mobNames = { ...mobNames };
  }

  function addCustomIcon() {
    if (!customIcons) return;
    if (!customIcons.data.icons) customIcons.data.icons = [];
    customIcons.data.icons.push({ code: "new-icon", iconPath: "" });
    markChanged(); customIcons = { ...customIcons };
  }
  function removeCustomIcon(idx: number) {
    if (!customIcons) return;
    customIcons.data.icons.splice(idx, 1);
    markChanged(); customIcons = { ...customIcons };
  }

  function addInfoRow() {
    if (!infoGui) return;
    if (!infoGui.data.tabs) infoGui.data.tabs = [];
    infoGui.data.tabs.push({ id: "new-tab", labelKey: "", content: [] });
    markChanged(); infoGui = { ...infoGui };
  }
  function removeInfoRow(tIdx: number) {
    if (!infoGui) return;
    infoGui.data.tabs.splice(tIdx, 1);
    markChanged(); infoGui = { ...infoGui };
  }
  function addInfoContent(tIdx: number) {
    if (!infoGui) return;
    if (!infoGui.data.tabs[tIdx].content) infoGui.data.tabs[tIdx].content = [];
    infoGui.data.tabs[tIdx].content.push({ type: "text", value: "" });
    markChanged(); infoGui = { ...infoGui };
  }
  function removeInfoContent(tIdx: number, cIdx: number) {
    if (!infoGui) return;
    infoGui.data.tabs[tIdx].content.splice(cIdx, 1);
    markChanged(); infoGui = { ...infoGui };
  }

  $effect(() => { if (modPath) load(); });
  $effect(() => onEditorHistory((entry, dir) => {
    const data = snapshotFor(entry, dir, scopeKey());
    if (data == null) return;
    applySnapshot(data);
  }));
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
      {#if mobNames}
        <div class="max-w-2xl space-y-3">
          <div class="flex items-center justify-between"><h3 class="text-base font-semibold text-zinc-100">{t("display.mobDisplayNames", lang)}</h3><button onclick={addMobName} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {t("common.add", lang)}</button></div>
          {#each Object.entries(mobNames.data.mobDisplayNames || {}) as [key, val]}
            <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2">
              <input type="text" value={key} onchange={(e) => { const newKey = (e.target as HTMLInputElement).value; const mn = mobNames!; mn.data.mobDisplayNames[newKey] = val; delete mn.data.mobDisplayNames[key]; markChanged(); mobNames = { ...mn }; }} class="w-48 text-xs font-mono bg-transparent border-none p-0 focus:ring-0" />
              <span class="text-zinc-600">=</span>
              <input type="text" value={val} onchange={(e) => { mobNames!.data.mobDisplayNames[key] = (e.target as HTMLInputElement).value; markChanged(); }} class="flex-1 text-xs bg-transparent border-none p-0 focus:ring-0" />
              <button onclick={() => removeMobName(key)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
            </div>
          {/each}
        </div>
      {:else}
        <div class="text-sm text-zinc-500 italic">{t("display.mobdisplaynamesJsonNotFound", lang)}</div>
      {/if}

    {:else if tab === "icons"}
      {#if customIcons}
        <div class="max-w-2xl space-y-3">
          <div class="flex items-center justify-between"><h3 class="text-base font-semibold text-zinc-100">{t("display.customIcons", lang)}</h3><button onclick={addCustomIcon} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {t("common.add", lang)}</button></div>
          {#each customIcons.data.icons || [] as icon, idx}
            <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2">
              <input type="text" value={icon.code || ""} onchange={(e) => { icon.code = (e.target as HTMLInputElement).value; markChanged(); }} class="w-32 text-xs font-mono bg-transparent border-none p-0 focus:ring-0" placeholder="code" />
              <input type="text" value={icon.iconPath || ""} onchange={(e) => { icon.iconPath = (e.target as HTMLInputElement).value; markChanged(); }} class="flex-1 text-xs font-mono bg-transparent border-none p-0 focus:ring-0" placeholder="icon path" />
              <button onclick={() => removeCustomIcon(idx)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
            </div>
          {/each}
        </div>
      {:else}
        <div class="text-sm text-zinc-500 italic">{t("display.customiconsJsonNotFound", lang)}</div>
      {/if}

    {:else if tab === "infogui"}
      {#if infoGui}
        <div class="max-w-3xl space-y-4">
          <h3 class="text-base font-semibold text-zinc-100">{t("display.infoGui", lang)}</h3>
          {#if infoGui.data.titleKey !== undefined}
            <div class="flex flex-col gap-0.5">
              <span class="text-[10px] text-zinc-500 uppercase font-semibold">Title Lang Key</span>
              <span class="text-[9px] text-zinc-600 mb-0.5">{t("display.localizationKeyForTitle", lang)}</span>
              <LangKeySelect value={infoGui!.data.titleKey || ""} {lang} {localizationData} onchange={(v) => { infoGui!.data.titleKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
            </div>
          {/if}
          {#each infoGui.data.tabs || [] as tab, tIdx}
            <div class="border border-zinc-800 rounded-lg p-4 space-y-3">
              <div class="flex items-center justify-between">
                <span class="font-mono text-sm text-amber-400 font-semibold">{tab.id || tab.tabLangKey || `Tab ${tIdx + 1}`}</span>
                <button onclick={() => removeInfoRow(tIdx)} class="text-zinc-500 hover:text-red-400"><Trash2 size={13} /></button>
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">Tab Lang Key</span>
                  <span class="text-[9px] text-zinc-600 mb-0.5">{t("display.localizationKeyForTabName", lang)}</span>
                  <LangKeySelect value={tab.tabLangKey || tab.labelKey || ""} {lang} {localizationData} onchange={(v) => { tab.tabLangKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                </div>
                <div class="flex flex-col gap-0.5">
                  <span class="text-[10px] text-zinc-500 uppercase font-semibold">Body Lang Key</span>
                  <span class="text-[9px] text-zinc-600 mb-0.5">{t("display.localizationKeyForBodyContent", lang)}</span>
                  <LangKeySelect value={tab.bodyLangKey || ""} {lang} {localizationData} onchange={(v) => { tab.bodyLangKey = v; markChanged(); }} oncreatekey={(k) => { api.addLocalizationKey(modPath, k, "").then(() => load()); }} />
                </div>
              </div>
              <div>
                <div class="flex items-center justify-between mb-1"><span class="text-[10px] text-zinc-500 uppercase font-semibold">{t("display.content", lang)}</span><button onclick={() => addInfoContent(tIdx)} class="text-[10px] text-emerald-400 hover:text-emerald-300 flex items-center gap-1"><Plus size={10} /> {t("common.add", lang)}</button></div>
                <div class="space-y-1">
                  {#each tab.content || [] as c, cIdx}
                    <div class="flex items-center gap-2 bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5">
                      <select value={c.type || "text"} onchange={(e) => { c.type = (e.target as HTMLSelectElement).value; markChanged(); }} class="text-xs bg-zinc-800 border border-zinc-700 rounded px-1.5 py-0.5 text-zinc-300 w-20"><option value="text">text</option><option value="image">image</option><option value="list">list</option></select>
                      <input type="text" value={c.value || ""} onchange={(e) => { c.value = (e.target as HTMLInputElement).value; markChanged(); }} class="flex-1 text-xs font-mono" placeholder={t("display.valueOrLangKey", lang)} />
                      <button onclick={() => removeInfoContent(tIdx, cIdx)} class="text-zinc-600 hover:text-red-400"><X size={12} /></button>
                    </div>
                  {/each}
                </div>
              </div>
            </div>
          {/each}
          <button onclick={addInfoRow} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1 rounded text-xs"><Plus size={12} /> {t("display.addTab", lang)}</button>
        </div>
      {:else}
        <div class="text-sm text-zinc-500 italic">{t("display.infoguiJsonNotFound", lang)}</div>
      {/if}
    {/if}
  </div>
</div>
