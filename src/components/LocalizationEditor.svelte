<script lang="ts">
  import { untrack } from "svelte";
  import { retainDrafts, saveDrafts } from "../lib/editorDrafts";
  import { RefreshCw, Save, Plus, Search, X, AlertCircle, Languages, FileText, Trash2, FolderTree, FilePlus, BookOpen, ShieldCheck } from "@lucide/svelte";
  import { saveJsonFile, api } from "../lib/fileService";
  import { t, type Lang } from "../lib/i18n";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import ValidationPanel from "./ValidationPanel.svelte";
  import { recordChange, seedSnapshot, markSaved, snapshotFor, onEditorHistory } from "../lib/dirtyStore";

  interface Props { modPath: string; lang: Lang; onNavigate?: (view: string, filter?: string) => void; initialTab?: "keys" | "journal" | "validate"; }
  let { modPath, lang, onNavigate, initialTab }: Props = $props();

  interface LangFile { path: string; relativePath: string; locale: string; data: Record<string, string>; }

  let files = $state<LangFile[]>([]);
  let loading = $state(false);
  let error = $state("");
  let selectedFile = $state<number>(-1);
  let filter = $state("");
  let unsavedChanges = $state<Set<string>>(new Set());
  let saving = $state(false);
  let saveStatus = $state("");
  let newKey = $state("");
  let newValue = $state("");
  let showCreateDialog = $state(false);
  let createMode = $state<"standard" | "dispersed">("standard");
  let createFileName = $state("");
  let createLocales = $state<string[]>(["en", "ru"]);
  let createError = $state("");
  let creating = $state(false);

  // ─── Journal sub-tab ──────────────────────────────────────────────────────
  let tab = $state<"keys" | "journal" | "validate">(untrack(() => initialTab ?? "keys"));
  interface JournalEntry { key: string; text: Record<string, string>; source: string; trigger: string; }
  let journalEntries = $state<JournalEntry[]>([]);
  let journalFilter = $state("");

  let filteredJournal = $derived.by(() => {
    if (!journalFilter) return journalEntries;
    const f = journalFilter.toLowerCase();
    return journalEntries.filter(e =>
      e.key.toLowerCase().includes(f) ||
      e.source.toLowerCase().includes(f) ||
      Object.values(e.text).some(t => t.toLowerCase().includes(f))
    );
  });

  function scanActionsForJournal(
    actions: any[] | undefined, questId: string, trigger: string,
    journalKeys: Set<string>, out: JournalEntry[], allKeys: Map<string, Record<string, string>>
  ) {
    if (!actions) return;
    for (const action of actions) {
      if (action.id === "addjournal" || action.id === "addjournalentry" || action.id === "setjournal") {
        const key = action.args?.[0] || "";
        if (key && !journalKeys.has(key)) {
          journalKeys.add(key);
          out.push({ key, text: allKeys.get(key) || {}, source: questId, trigger });
        }
      }
    }
  }

  async function loadJournal() {
    if (!modPath) return;
    try {
      const quests = await api.loadQuests(modPath);
      const allKeys = new Map<string, Record<string, string>>();
      for (const file of files) {
        for (const [key, value] of Object.entries(file.data)) {
          if (typeof value !== "string") continue;
          if (!allKeys.has(key)) allKeys.set(key, {});
          allKeys.get(key)![file.locale] = value as string;
        }
      }
      const entries: JournalEntry[] = [];
      const journalKeys = new Set<string>();
      for (const quest of quests) {
        const questId = quest.data.id || "";
        scanActionsForJournal(quest.data.onAcceptedActions, questId, "onAccepted", journalKeys, entries, allKeys);
        scanActionsForJournal(quest.data.actionRewards, questId, "onComplete", journalKeys, entries, allKeys);
        if (quest.data.stages) {
          for (let i = 0; i < quest.data.stages.length; i++) {
            scanActionsForJournal(quest.data.stages[i].onStageCompleteActions, questId, `stage ${i + 1}`, journalKeys, entries, allKeys);
          }
        }
      }
      for (const [key, texts] of allKeys) {
        if (key.toLowerCase().includes("journal") && !journalKeys.has(key)) {
          entries.push({ key, text: texts, source: "—", trigger: "lang key" });
          journalKeys.add(key);
        }
      }
      journalEntries = entries.sort((a, b) => a.source.localeCompare(b.source) || a.key.localeCompare(b.key));
    } catch {}
  }

  function updateJournalText(entry: JournalEntry, locale: string, value: string) {
    entry.text[locale] = value;
    const file = files.find(f => f.locale === locale && entry.key in f.data);
    if (file) {
      file.data[entry.key] = value;
      unsavedChanges.add(file.path);
      recordChange(file.path, "localization", entry.key, file.data);
    } else {
      const targetFile = files.find(f => f.locale === locale);
      if (targetFile) {
        targetFile.data[entry.key] = value;
        unsavedChanges.add(targetFile.path);
        recordChange(targetFile.path, "localization", entry.key, targetFile.data);
      }
    }
    unsavedChanges = new Set(unsavedChanges);
    journalEntries = [...journalEntries];
  }

  let currentFile = $derived.by(() => selectedFile >= 0 && selectedFile < files.length ? files[selectedFile] : null);

  let filteredKeys = $derived.by(() => {
    if (!currentFile) return [];
    const entries = Object.entries(currentFile.data).filter(([, value]) => typeof value === "string");
    if (!filter) return entries;
    const f = filter.toLowerCase();
    return entries.filter(([k, v]) => k.toLowerCase().includes(f) || v.toLowerCase().includes(f));
  });

  let locales = $derived.by(() => [...new Set(files.map(f => f.locale))].sort());
  let filesByLocale = $derived.by(() => {
    const map = new Map<string, LangFile[]>();
    for (const f of files) {
      if (!map.has(f.locale)) map.set(f.locale, []);
      map.get(f.locale)!.push(f);
    }
    return map;
  });

  async function load() {
    if (!modPath) return;
    loading = true; error = "";
    try {
      const formerPath = currentFile?.path;
      const result = await api.loadLocalization(modPath);
      files = retainDrafts(result
        .filter(f => f.data && typeof f.data === "object" && !Array.isArray(f.data))
        .map(f => ({ path: f.path, relativePath: f.relative_path, locale: f.locale, data: f.data })), files, unsavedChanges);
      for (const f of files) if (!unsavedChanges.has(f.path)) seedSnapshot(f.path, f.data);
      selectedFile = files.length ? Math.max(0, files.findIndex(file => file.path === formerPath)) : -1;
      if (tab === "journal") void loadJournal();
      if (files.length === 0) error = t("localization.noLocalizationFilesFound", lang);
    } catch (e: any) { error = e?.message || e; }
    loading = false;
  }

  function markChanged() {
    if (!currentFile) return;
    unsavedChanges.add(currentFile.path); unsavedChanges = new Set(unsavedChanges);
    recordChange(currentFile.path, "localization", currentFile.relativePath, currentFile.data);
    files = [...files];
  }

  function updateValue(key: string, value: string) {
    if (!currentFile) return;
    currentFile.data[key] = value;
    markChanged();
  }

  function deleteKey(key: string) {
    if (!currentFile) return;
    delete currentFile.data[key];
    markChanged();
  }

  function addEntry() {
    if (!currentFile || !newKey.trim()) return;
    currentFile.data[newKey.trim()] = newValue;
    newKey = ""; newValue = "";
    markChanged();
  }

  function findKeyInLocale(key: string, targetLocale: string): number {
    return files.findIndex(f => f.locale === targetLocale && key in f.data);
  }

  function jumpToKey(key: string, targetLocale: string) {
    const idx = findKeyInLocale(key, targetLocale);
    if (idx >= 0) { selectedFile = idx; filter = key; }
  }

  async function save() {
    if (saving || unsavedChanges.size === 0) return;
    saving = true;
    saveStatus = "...";
    try {
      await saveDrafts(unsavedChanges, path => files.find(f => f.path === path), saveJsonFile, (path, data) => {
        markSaved(path, data);
        unsavedChanges.delete(path);
        unsavedChanges = new Set(unsavedChanges);
      });
      saveStatus = t("bosses.saved", lang);
      setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) {
      saveStatus = `Error: ${e?.message || e}`;
    } finally {
      saving = false;
    }
  }

  // Expose for other editors to jump here
  export function navigateToKey(key: string) { filter = key; }

  function toggleCreateLocale(locale: string) {
    if (createLocales.includes(locale)) {
      createLocales = createLocales.filter((l) => l !== locale);
    } else {
      createLocales = [...createLocales, locale];
    }
  }

  async function doCreateFile() {
    if (!modPath) return;
    if (createMode === "dispersed" && !createFileName.trim()) {
      createError = t("localization.enterFileName", lang);
      return;
    }
    if (createLocales.length === 0) {
      createError = t("localization.selectAtLeastOneLocale", lang);
      return;
    }
    creating = true;
    createError = "";
    try {
      const fileName = createMode === "dispersed" ? createFileName.trim() : "";
      await api.createLangFile(modPath, createMode, fileName, createLocales);
      showCreateDialog = false;
      createFileName = "";
      await load();
    } catch (e: any) {
      createError = e?.message || String(e);
    }
    creating = false;
  }

  $effect(() => { if (modPath) untrack(() => void load()); });
  $effect(() => onEditorSave(save, unsavedChanges.size > 0));
  $effect(() => onEditorHistory((entry, dir) => {
    const idx = files.findIndex(f => f.path === entry.filePath);
    if (idx < 0) return;
    const data = snapshotFor(entry, dir, files[idx].path);
    if (data == null) return;
    files[idx] = { ...files[idx], data: data as Record<string, string> };
    unsavedChanges.add(entry.filePath); unsavedChanges = new Set(unsavedChanges);
    files = [...files];
  }));
  $effect(() => { if (tab === "journal" && modPath) untrack(() => void loadJournal()); });
</script>

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100">{t("nav.localization", lang)}</h2>
    <span class="text-xs text-zinc-500">{files.length} files · {locales.join(", ")}</span>
    <div class="ml-auto flex items-center gap-2">
      <button onclick={() => { showCreateDialog = true; createError = ""; }} class="flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><FilePlus size={13} />{t("localization.createFile", lang)}</button>
      <button onclick={load} disabled={loading} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if unsavedChanges.size > 0}
        <button data-tour="loc-save" onclick={save} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{t("quests.save", lang)} ({unsavedChanges.size})</button>
      {/if}
    </div>
  </div>
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  <!-- Sub-tab toggle -->
  <div class="flex items-center gap-0.5 bg-zinc-900 border-b border-zinc-800 px-6 py-1">
    <button data-tour="loc-tab-keys" onclick={() => tab = "keys"} class="px-3 py-1 rounded text-xs font-medium transition-colors {tab === 'keys' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><Languages size={11} class="inline mr-1" />{t("localization.keys", lang)}</button>
    <button onclick={() => tab = "journal"} class="px-3 py-1 rounded text-xs font-medium transition-colors {tab === 'journal' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><BookOpen size={11} class="inline mr-1" />{t("journal.journal", lang)} ({journalEntries.length})</button>
    <button data-tour="loc-tab-validate" onclick={() => tab = "validate"} class="px-3 py-1 rounded text-xs font-medium transition-colors {tab === 'validate' ? 'bg-zinc-700 text-zinc-100' : 'text-zinc-500 hover:text-zinc-300'}"><ShieldCheck size={11} class="inline mr-1" />{t("common.validate", lang)}</button>
  </div>

  {#if loading}
    <div class="flex-1 flex items-center justify-center text-zinc-500 text-sm"><RefreshCw size={16} class="animate-spin mr-2" /></div>
  {:else if tab === "validate"}
    <div class="flex-1 overflow-hidden">
      <ValidationPanel {modPath} {lang} {onNavigate} />
    </div>
  {:else if tab === "journal"}
    <!-- Journal tab -->
    {#if journalEntries.length > 0}
      <div class="px-6 py-3 border-b border-zinc-800">
        <div class="relative w-80">
          <Search size={13} class="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500" />
          <input type="text" placeholder={t("journal.searchByKeyQuestText", lang)} bind:value={journalFilter} class="pl-8 pr-3 py-1.5 w-full text-xs" />
        </div>
      </div>
      <div class="flex-1 overflow-y-auto">
        <div class="divide-y divide-zinc-800/50">
          {#each filteredJournal as entry}
            <div class="px-6 py-3 hover:bg-zinc-900/30">
              <div class="flex items-center gap-3 mb-2">
                <BookOpen size={13} class="text-amber-400 shrink-0" />
                <span class="font-mono text-xs text-amber-400/80">{entry.key}</span>
                <span class="text-[10px] text-zinc-600">←</span>
                <span class="text-[10px] text-amber-400/70 font-mono">{entry.source}</span>
                <span class="text-[10px] text-zinc-600 bg-zinc-800 px-1.5 py-0.5 rounded">{entry.trigger}</span>
              </div>
              <div class="space-y-1.5 pl-6">
                {#each locales as locale}
                  <div class="flex items-start gap-2">
                    <span class="text-[10px] text-zinc-500 uppercase w-6 shrink-0 pt-1.5">{locale}</span>
                    <textarea
                      value={entry.text[locale] || ""}
                      onchange={(e) => updateJournalText(entry, locale, (e.target as HTMLTextAreaElement).value)}
                      class="flex-1 text-xs text-zinc-300 bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 resize-y min-h-[28px] {!entry.text[locale] ? 'border-amber-500/30 bg-amber-500/5' : ''}"
                      placeholder={!entry.text[locale] ? (t("journal.missing", lang)) : ""}
                      rows={entry.text[locale]?.length > 80 ? 3 : 1}
                    ></textarea>
                  </div>
                {/each}
              </div>
            </div>
          {/each}
        </div>
      </div>
      <div class="px-6 py-2 border-t border-zinc-800 text-[10px] text-zinc-600 flex items-center gap-4">
        <span>{filteredJournal.length} / {journalEntries.length}</span>
        <span>{locales.join(", ")}</span>
        <span class="ml-auto">{t("journal.journalEntriesFromQuestsActions", lang)}</span>
      </div>
    {:else}
      <div class="flex-1 flex items-center justify-center text-zinc-600 text-sm">{t("journal.noJournalEntriesFound", lang)}</div>
    {/if}
  {:else if files.length > 0}
    <div class="flex-1 flex overflow-hidden">
      <!-- File tree -->
      <div class="w-60 border-r border-zinc-800 bg-zinc-950 flex flex-col overflow-y-auto p-2">
        {#each [...filesByLocale.entries()] as [locale, localeFiles]}
          <div class="mb-3">
            <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider px-2 mb-1 flex items-center gap-1.5">
              <Languages size={11} />{locale.toUpperCase()} <span class="text-zinc-600 font-normal">({localeFiles.length})</span>
            </div>
            {#each localeFiles.sort((a, b) => a.relativePath.localeCompare(b.relativePath)) as file}
              {@const idx = files.indexOf(file)}
              {@const shortName = file.relativePath.replace(locale + "/", "")}
              <button onclick={() => { selectedFile = idx; filter = ""; }} class="w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded text-[11px] transition-colors {selectedFile === idx ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'} {unsavedChanges.has(file.path) ? '!border-emerald-500/40' : ''}">
                <FileText size={11} class="shrink-0" />
                <span class="truncate">{shortName}</span>
                <span class="text-[9px] text-zinc-600 ml-auto shrink-0">{Object.keys(file.data).length}</span>
              </button>
            {/each}
          </div>
        {/each}
      </div>

      <!-- Editor -->
      <div class="flex-1 flex flex-col overflow-hidden">
        {#if currentFile}
          <!-- Search + Add -->
          <div class="p-3 border-b border-zinc-800 flex items-center gap-2">
            <div class="relative flex-1">
              <Search size={13} class="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500" />
              <input type="text" placeholder={t("common.search", lang)} bind:value={filter} class="pl-8 pr-3 py-1.5 w-full text-xs" />
            </div>
            <span class="text-[10px] text-zinc-500 bg-zinc-800 px-2 py-1 rounded">{currentFile.locale.toUpperCase()}</span>
            <!-- Jump to other locale -->
            {#each locales.filter(l => l !== currentFile.locale) as otherLocale}
              <button onclick={() => { if (filter) jumpToKey(filter, otherLocale); else { const otherFiles = filesByLocale.get(otherLocale); if (otherFiles?.length) selectedFile = files.indexOf(otherFiles[0]); } }} class="text-[10px] text-zinc-500 hover:text-amber-400 bg-zinc-800 hover:bg-zinc-700 px-2 py-1 rounded transition-colors">
                → {otherLocale.toUpperCase()}
              </button>
            {/each}
          </div>

          <!-- Key-value list -->
          <div class="flex-1 overflow-y-auto">
            <div class="divide-y divide-zinc-800/50">
              {#each filteredKeys as [key, value]}
                <div class="px-4 py-2.5 hover:bg-zinc-900/30 group">
                  <div class="flex items-center gap-2 mb-1">
                    <span class="text-[11px] font-mono text-amber-400/80 select-all">{key}</span>
                    <!-- Jump buttons to other locales -->
                    {#each locales.filter(l => l !== currentFile.locale) as otherLocale}
                      {@const otherIdx = findKeyInLocale(key, otherLocale)}
                      <button onclick={() => jumpToKey(key, otherLocale)} class="text-[9px] px-1.5 py-0.5 rounded transition-colors {otherIdx >= 0 ? 'text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20' : 'text-red-400 bg-red-500/10 hover:bg-red-500/20'}" title={otherIdx >= 0 ? `Found in ${otherLocale}` : `Missing in ${otherLocale}`}>
                        {otherLocale}
                      </button>
                    {/each}
                    <button onclick={() => deleteKey(key)} class="ml-auto p-0.5 text-zinc-600 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all rounded"><X size={11} /></button>
                  </div>
                  <textarea
                    value={value}
                    onchange={(e) => updateValue(key, (e.target as HTMLTextAreaElement).value)}
                    class="w-full text-xs text-zinc-300 bg-zinc-900 border border-zinc-800 rounded px-2 py-1.5 resize-y focus:border-amber-500/50 {value.length > 100 ? 'min-h-[80px]' : value.length > 40 || value.includes('\\n') ? 'min-h-[50px]' : 'min-h-[28px]'}"
                    rows={value.length > 200 ? 5 : value.length > 100 || value.includes("\\n") ? 3 : 1}
                  ></textarea>
                </div>
              {/each}
            </div>
          </div>

          <!-- Add new key -->
          <div class="p-3 border-t border-zinc-800 flex items-center gap-2">
            <input type="text" placeholder="key..." bind:value={newKey} onkeydown={(e) => { if (e.key === "Enter") addEntry(); }} class="w-48 text-xs font-mono" />
            <input type="text" placeholder="value..." bind:value={newValue} onkeydown={(e) => { if (e.key === "Enter") addEntry(); }} class="flex-1 text-xs" />
            <button onclick={addEntry} disabled={!newKey.trim()} class="flex items-center gap-1 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-2.5 py-1.5 rounded text-xs font-medium transition-colors disabled:opacity-30"><Plus size={12} /></button>
          </div>

          <!-- Stats -->
          <div class="px-4 py-1.5 border-t border-zinc-800 text-[10px] text-zinc-600 flex items-center gap-4">
            <span>{Object.keys(currentFile.data).length} keys</span>
            <span>{filteredKeys.length} shown</span>
            <span class="font-mono">{currentFile.path.split(/[\\/]/).slice(-3).join("/")}</span>
          </div>
        {/if}
      </div>
    </div>
  {/if}

  <!-- Create File Dialog -->
  {#if showCreateDialog}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onclick={() => { showCreateDialog = false; createError = ""; }}>
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <!-- svelte-ignore a11y_click_events_have_key_events -->
      <div class="bg-zinc-900 border border-zinc-700 rounded-lg p-6 w-[480px] max-w-[90vw] shadow-2xl" onclick={(e) => e.stopPropagation()}>
        <div class="flex items-center justify-between mb-4">
          <h3 class="text-sm font-semibold text-zinc-100">{t("localization.createLocalizationFile", lang)}</h3>
          <button onclick={() => { showCreateDialog = false; createError = ""; }} class="text-zinc-500 hover:text-zinc-300"><X size={16} /></button>
        </div>

        <!-- Mode selection -->
        <div class="mb-4">
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <!-- svelte-ignore a11y_click_events_have_key_events -->
          <span class="text-[10px] text-zinc-500 uppercase tracking-wider block mb-2">{t("localization.mode", lang)}</span>
          <div class="grid grid-cols-2 gap-2">
            <button
              onclick={() => { createMode = "standard"; createError = ""; }}
              class="flex flex-col items-start gap-1.5 p-3 rounded-md border transition-colors {createMode === 'standard' ? 'bg-amber-500/10 border-amber-500/40 text-amber-300' : 'bg-zinc-800/50 border-zinc-700 text-zinc-400 hover:border-zinc-600'}"
            >
              <div class="flex items-center gap-2">
                <FileText size={14} />
                <span class="text-xs font-medium">{t("localization.standard", lang)}</span>
              </div>
              <span class="text-[10px] text-zinc-500 leading-relaxed">{t("localization.oneFilePerLocaleLang", lang)}</span>
            </button>
            <button
              onclick={() => { createMode = "dispersed"; createError = ""; }}
              class="flex flex-col items-start gap-1.5 p-3 rounded-md border transition-colors {createMode === 'dispersed' ? 'bg-purple-500/10 border-purple-500/40 text-purple-300' : 'bg-zinc-800/50 border-zinc-700 text-zinc-400 hover:border-zinc-600'}"
            >
              <div class="flex items-center gap-2">
                <FolderTree size={14} />
                <span class="text-xs font-medium">{t("localization.dispersedAlbase", lang)}</span>
              </div>
              <span class="text-[10px] text-zinc-500 leading-relaxed">{t("localization.foldersByCategoryLangEn", lang)}</span>
            </button>
          </div>
        </div>

        <!-- File name (only for dispersed mode) -->
        {#if createMode === "dispersed"}
          <div class="mb-4">
            <!-- svelte-ignore a11y_no_static_element_interactions -->
            <!-- svelte-ignore a11y_click_events_have_key_events -->
            <span class="text-[10px] text-zinc-500 uppercase tracking-wider block mb-1.5">{t("localization.fileName", lang)}</span>
            <div class="flex items-center gap-2">
              <input
                type="text"
                bind:value={createFileName}
                placeholder="quests"
                onkeydown={(e) => { if (e.key === "Enter") doCreateFile(); }}
                class="flex-1 text-sm font-mono bg-zinc-950 border border-zinc-700 rounded px-3 py-2 text-zinc-200 focus:border-amber-500/50"
              />
              <span class="text-xs text-zinc-500">.json</span>
            </div>
            <p class="text-[10px] text-zinc-600 mt-1">{t("localization.createdUnderLangLocaleSubfolders", lang)}</p>
          </div>
        {:else}
          <div class="mb-4 p-3 bg-zinc-800/50 rounded-md border border-zinc-700">
            <p class="text-[10px] text-zinc-400 leading-relaxed">
              {lang === "ru"
                ? "Будут созданы файлы lang/en.json и/или lang/ru.json с пустым JSON-объектом. Если файл уже существует — будет показана ошибка."
                : "Will create lang/en.json and/or lang/ru.json with an empty JSON object. If a file already exists — an error will be shown."}
            </p>
          </div>
        {/if}

        <!-- Locale selection -->
        <div class="mb-4">
          <!-- svelte-ignore a11y_no_static_element_interactions -->
          <!-- svelte-ignore a11y_click_events_have_key_events -->
          <span class="text-[10px] text-zinc-500 uppercase tracking-wider block mb-2">{t("localization.locales", lang)}</span>
          <div class="flex gap-2">
            {#each ["en", "ru", "es", "de", "fr", "pt", "pl", "ja", "zh"] as locale}
              <button
                onclick={() => toggleCreateLocale(locale)}
                class="px-3 py-1.5 rounded text-xs font-medium border transition-colors {createLocales.includes(locale) ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300' : 'bg-zinc-800/50 border-zinc-700 text-zinc-500 hover:border-zinc-600'}"
              >
                {locale.toUpperCase()}
              </button>
            {/each}
          </div>
        </div>

        {#if createError}
          <div class="mb-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-2.5 text-xs text-red-400">
            <AlertCircle size={14} class="shrink-0 mt-0.5" />
            <span>{createError}</span>
          </div>
        {/if}

        <!-- Actions -->
        <div class="flex items-center justify-end gap-2 mt-2">
          <button onclick={() => { showCreateDialog = false; createError = ""; }} class="px-3 py-1.5 text-xs text-zinc-400 hover:text-zinc-200 rounded transition-colors">{t("encounter.cancel", lang)}</button>
          <button
            onclick={doCreateFile}
            disabled={creating || (createMode === "dispersed" && !createFileName.trim()) || createLocales.length === 0}
            class="flex items-center gap-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 px-4 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-30"
          >
            {#if creating}<RefreshCw size={12} class="animate-spin" />{:else}<Plus size={12} />{/if}
            {t("encounter.create", lang)}
          </button>
        </div>
      </div>
    </div>
  {/if}
</div>
