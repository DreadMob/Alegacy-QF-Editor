<script lang="ts">
  import { RefreshCw, Save, Plus, Search, X, AlertCircle, BookOpen, Trash2 } from "@lucide/svelte";
  import { api, saveJsonFile } from "../lib/fileService";
  import { recordChange, seedSnapshot, markSaved, snapshotFor, onEditorHistory } from "../lib/dirtyStore";
  import { onEditorSave } from "../lib/useSaveShortcut";
  import { t, type Lang } from "../lib/i18n";

  interface Props { modPath: string; lang: Lang; }
  let { modPath, lang }: Props = $props();

  interface JournalEntry {
    key: string;
    text: Record<string, string>; // locale -> text
    source: string; // which quest triggers this
    trigger: string; // when (onAccepted, onComplete, stage N)
  }

  let entries = $state<JournalEntry[]>([]);
  let loading = $state(false);
  let error = $state("");
  let filter = $state("");
  let unsavedChanges = $state<Set<string>>(new Set());
  let saveStatus = $state("");
  let langFiles = $state<{ path: string; locale: string; data: Record<string, string> }[]>([]);

  let filteredEntries = $derived.by(() => {
    if (!filter) return entries;
    const f = filter.toLowerCase();
    return entries.filter(e =>
      e.key.toLowerCase().includes(f) ||
      e.source.toLowerCase().includes(f) ||
      Object.values(e.text).some(t => t.toLowerCase().includes(f))
    );
  });

  let locales = $derived([...new Set(langFiles.map(f => f.locale))].sort());

  async function load() {
    if (!modPath) return;
    loading = true; error = "";
    try {
      const [quests, locFiles] = await Promise.all([
        api.loadQuests(modPath),
        api.loadLocalization(modPath),
      ]);

      langFiles = locFiles.map((f: any) => ({ path: f.path, locale: f.locale, data: f.data }));
      for (const f of langFiles) seedSnapshot(f.path, f.data);

      // Build a map of all lang keys
      const allKeys = new Map<string, Record<string, string>>();
      for (const file of langFiles) {
        for (const [key, value] of Object.entries(file.data)) {
          if (!allKeys.has(key)) allKeys.set(key, {});
          allKeys.get(key)![file.locale] = value as string;
        }
      }

      // Find journal-related keys and their sources
      const journalEntries: JournalEntry[] = [];
      const journalKeys = new Set<string>();

      // Scan quests for journal actions (addjournal, addjournalentry, etc.)
      for (const quest of quests) {
        const questId = quest.data.id || "";
        scanActionsForJournal(quest.data.onAcceptedActions, questId, "onAccepted", journalKeys, journalEntries, allKeys);
        scanActionsForJournal(quest.data.actionRewards, questId, "onComplete", journalKeys, journalEntries, allKeys);

        if (quest.data.stages) {
          for (let i = 0; i < quest.data.stages.length; i++) {
            const stage = quest.data.stages[i];
            scanActionsForJournal(stage.onStageCompleteActions, questId, `stage ${i + 1}`, journalKeys, journalEntries, allKeys);
          }
        }
      }

      // Also find any lang keys that look like journal entries (contain "journal" in key)
      for (const [key, texts] of allKeys) {
        if (key.toLowerCase().includes("journal") && !journalKeys.has(key)) {
          journalEntries.push({ key, text: texts, source: "—", trigger: "lang key" });
          journalKeys.add(key);
        }
      }

      entries = journalEntries.sort((a, b) => a.source.localeCompare(b.source) || a.key.localeCompare(b.key));
    } catch (e: any) { error = e?.message || String(e); }
    loading = false;
  }

  function scanActionsForJournal(
    actions: any[] | undefined,
    questId: string,
    trigger: string,
    journalKeys: Set<string>,
    out: JournalEntry[],
    allKeys: Map<string, Record<string, string>>
  ) {
    if (!actions) return;
    for (const action of actions) {
      if (action.id === "addjournal" || action.id === "addjournalentry" || action.id === "setjournal") {
        const key = action.args?.[0] || "";
        if (key && !journalKeys.has(key)) {
          journalKeys.add(key);
          out.push({
            key,
            text: allKeys.get(key) || {},
            source: questId,
            trigger,
          });
        }
      }
    }
  }

  function updateText(entryIdx: number, locale: string, value: string) {
    const entry = entries[entryIdx];
    if (!entry) return;
    entry.text[locale] = value;

    // Find the lang file that contains this key for this locale
    const file = langFiles.find(f => f.locale === locale && entry.key in f.data);
    if (file) {
      file.data[entry.key] = value;
      unsavedChanges.add(file.path);
      recordChange(file.path, "localization", entry.key, file.data);
    } else {
      // Key doesn't exist yet in any file for this locale — add to first file of that locale
      const targetFile = langFiles.find(f => f.locale === locale);
      if (targetFile) {
        targetFile.data[entry.key] = value;
        unsavedChanges.add(targetFile.path);
        recordChange(targetFile.path, "localization", entry.key, targetFile.data);
      }
    }
    unsavedChanges = new Set(unsavedChanges);
    entries = [...entries];
  }

  async function save() {
    saveStatus = "...";
    try {
      for (const path of unsavedChanges) {
        const file = langFiles.find(f => f.path === path);
        if (file) { await saveJsonFile(file.path, file.data, false); markSaved(file.path, file.data); }
      }
      unsavedChanges = new Set();
      saveStatus = t("common.saved", lang);
      setTimeout(() => saveStatus = "", 3000);
    } catch (e: any) { saveStatus = `Error: ${e?.message || e}`; }
  }

  $effect(() => { if (modPath) load(); });
  $effect(() => onEditorHistory((entry, dir) => {
    const idx = langFiles.findIndex(f => f.path === entry.filePath);
    if (idx < 0) return;
    const data = snapshotFor(entry, dir, langFiles[idx].path);
    if (data == null) return;
    langFiles[idx] = { ...langFiles[idx], data: data as Record<string, string> };
    unsavedChanges.add(entry.filePath); unsavedChanges = new Set(unsavedChanges);
    // Sync aggregated entries with the applied file state
    const locale = langFiles[idx].locale;
    for (const e of entries) {
      const v = langFiles[idx].data[e.key];
      if (typeof v === "string") e.text[locale] = v;
    }
    entries = [...entries];
    langFiles = [...langFiles];
  }));
  $effect(() => onEditorSave(save, unsavedChanges.size > 0));
</script>

<div class="h-full flex flex-col">
  <div class="flex items-center gap-3 px-6 py-3 border-b border-zinc-800 bg-zinc-950">
    <h2 class="text-sm font-semibold text-zinc-100">{t("journal.journal", lang)}</h2>
    <span class="text-xs text-zinc-500">{entries.length} {t("journal.entries", lang)}</span>
    <div class="ml-auto flex items-center gap-2">
      <button onclick={load} disabled={loading} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium transition-colors disabled:opacity-50"><RefreshCw size={13} class={loading ? "animate-spin" : ""} /></button>
      {#if unsavedChanges.size > 0}
        <button onclick={save} class="flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-400 px-3 py-1.5 rounded-md text-xs font-medium transition-colors"><Save size={13} />{t("common.save", lang)} ({unsavedChanges.size})</button>
      {/if}
    </div>
  </div>
  {#if saveStatus}<div class="px-6 py-1.5 text-xs text-emerald-400 bg-emerald-500/5 border-b border-emerald-500/20">{saveStatus}</div>{/if}
  {#if error}<div class="mx-6 mt-3 flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-md p-3 text-sm text-red-400"><AlertCircle size={16} class="shrink-0 mt-0.5" /><span>{error}</span></div>{/if}

  {#if loading}
    <div class="flex-1 flex items-center justify-center text-zinc-500 text-sm"><RefreshCw size={16} class="animate-spin mr-2" /></div>
  {:else if entries.length > 0}
    <!-- Search -->
    <div class="px-6 py-3 border-b border-zinc-800">
      <div class="relative w-80">
        <Search size={13} class="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500" />
        <input type="text" placeholder={t("journal.searchByKeyQuestText", lang)} bind:value={filter} class="pl-8 pr-3 py-1.5 w-full text-xs" />
      </div>
    </div>

    <!-- Journal entries table -->
    <div class="flex-1 overflow-y-auto">
      <div class="divide-y divide-zinc-800/50">
        {#each filteredEntries as entry, idx}
          <div class="px-6 py-3 hover:bg-zinc-900/30">
            <!-- Header row -->
            <div class="flex items-center gap-3 mb-2">
              <BookOpen size={13} class="text-amber-400 shrink-0" />
              <span class="font-mono text-xs text-amber-400/80">{entry.key}</span>
              <span class="text-[10px] text-zinc-600">←</span>
              <span class="text-[10px] text-amber-400/70 font-mono">{entry.source}</span>
              <span class="text-[10px] text-zinc-600 bg-zinc-800 px-1.5 py-0.5 rounded">{entry.trigger}</span>
            </div>
            <!-- Text per locale -->
            <div class="space-y-1.5 pl-6">
              {#each locales as locale}
                <div class="flex items-start gap-2">
                  <span class="text-[10px] text-zinc-500 uppercase w-6 shrink-0 pt-1.5">{locale}</span>
                  <textarea
                    value={entry.text[locale] || ""}
                    onchange={(e) => updateText(idx, locale, (e.target as HTMLTextAreaElement).value)}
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

    <!-- Footer -->
    <div class="px-6 py-2 border-t border-zinc-800 text-[10px] text-zinc-600 flex items-center gap-4">
      <span>{filteredEntries.length} / {entries.length}</span>
      <span>{locales.join(", ")}</span>
      <span class="ml-auto">{t("journal.journalEntriesFromQuestsActions", lang)}</span>
    </div>
  {:else}
    <div class="flex-1 flex items-center justify-center text-zinc-600 text-sm">{t("journal.noJournalEntriesFound", lang)}</div>
  {/if}
</div>
