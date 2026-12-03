<script lang="ts">
  import { tick, untrack } from "svelte";
  import { isTauri } from "@tauri-apps/api/core";
  import { getCurrentWindow } from "@tauri-apps/api/window";
  import { editorHasUnsavedChanges, onEditorChange, saveActiveEditors } from "./lib/useSaveShortcut";
  import "./app.css";
  import { HardDrive, Globe, Search, Undo2, Redo2, Save, Settings } from "@lucide/svelte";
  import Sidebar from "./components/Sidebar.svelte";
  import ItemEditor from "./components/ItemEditor.svelte";
  import BossEditor from "./components/BossEditor.svelte";
  import QuestEditor from "./components/QuestEditor.svelte";
  import RunesEditor from "./components/RunesEditor.svelte";
  import SeasonPassEditor from "./components/SeasonPassEditor.svelte";
  import NpcEditor from "./components/NpcEditor.svelte";
  import LocalizationEditor from "./components/LocalizationEditor.svelte";
  import MiscConfigsEditor from "./components/MiscConfigsEditor.svelte";
  import ConfigSetsEditor from "./components/ConfigSetsEditor.svelte";
  import PatchnotesEditor from "./components/PatchnotesEditor.svelte";
  import AchievementsEditor from "./components/AchievementsEditor.svelte";
  import ShopsEditor from "./components/ShopsEditor.svelte";
  import WorldEventsEditor from "./components/WorldEventsEditor.svelte";
  import DisplayEditor from "./components/DisplayEditor.svelte";
  import SettingsEditor from "./components/SettingsEditor.svelte";
  import ChaosArenaEditor from "./components/ChaosArenaEditor.svelte";
  import AltarsEditor from "./components/AltarsEditor.svelte";
  import RunesConfigEditor from "./components/RunesConfigEditor.svelte";
  import ModifiersEditor from "./components/ModifiersEditor.svelte";
  import EncounterEditor from "./components/EncounterEditor.svelte";
  import CreatePackDialog from "./components/CreatePackDialog.svelte";
  import ConfirmDialog from "./components/ConfirmDialog.svelte";
  import CommandPalette from "./components/CommandPalette.svelte";
  import Welcome from "./components/Welcome.svelte";
  import GuideMode from "./components/GuideMode.svelte";
  import TourOverlay from "./components/TourOverlay.svelte";
  import { openFolderDialog, api } from "./lib/fileService";
  import { invoke } from "@tauri-apps/api/core";
  import { getLang, setLang, t, type Lang } from "./lib/i18n";
  import type { Guide } from "./lib/guides";
  import { canUndo, canRedo, undo, redo, clearHistory, subscribe as subscribeHistory } from "./lib/history";
  import { dirtyTargetLabels, resetEditorSnapshots } from "./lib/dirtyStore";

  type View = "welcome" | "guide" | "items" | "bosses" | "quests" | "npcs" | "localization" | "patchnotes" | "achievements" | "shops" | "private-shops" | "reroll" | "promo" | "quiz" | "world-events" | "interface" | "names-icons" | "settings" | "chaos-arena" | "runes" | "seasonpass" | "modifiers" | "encounters" | "regions" | "progression" | "altars" | "runes-config" | "config-sets";
  let currentView = $state<View>("welcome");
  let questsRoot = $state<string>(localStorage.getItem("alegacy-quests-root") || "");
  let questPacks = $state<string[]>([]);
  let packPaths = $state<Record<string, string>>({});
  let activePack = $state<string>(localStorage.getItem("alegacy-active-pack") || "");
  let modPath = $derived(activePack ? (packPaths[activePack] || "") : "");

  // The old editor is discarded only when its section or pack actually changes.
  $effect.pre(() => {
    void currentView;
    void modPath;
    resetEditorSnapshots();
  });

  let activeModPath = $derived(modPath);
  let folderError = $state("");
  let lang = $state<Lang>(getLang());
  let showCreatePack = $state(false);
  let showCommandPalette = $state(false);
  let historyVersion = $state(0);
  let pendingNavigation = $state<(() => void) | null>(null);
  let closing = false;
  let folderRequest = 0;
  let undoAvailable = $derived.by(() => { void historyVersion; return canUndo(); });
  let redoAvailable = $derived.by(() => { void historyVersion; return canRedo(); });
  let showUnsavedDialog = $state(false);
  let unsavedTargets = $state<string[]>([]);
  let autoSaveEnabled = $state(localStorage.getItem("alegacy-autosave") === "true");
  let autoSaveTimer: ReturnType<typeof setTimeout> | null = null;
  let autoSaveStatus = $state("");

  // ── Interactive tour state ──
  let tourSteps = $state<import("./lib/guides").GuideStep[] | null>(null);
  let tourIndex = $state(0);

  function startTour(guide: Guide, step = 0) {
    tourSteps = guide.steps;
    setTourStep(step);
  }
  function setTourStep(i: number) {
    tourIndex = i;
    const st = tourSteps?.[i];
    if (st?.view && st.view !== currentView) onNavigate(st.view as View);
  }
  function endTour() { tourSteps = null; }

  function scheduleAutoSave() {
    clearTimeout(autoSaveTimer ?? undefined);
    autoSaveTimer = null;
    if (!editorHasUnsavedChanges() || !autoSaveEnabled) return;
    autoSaveTimer = setTimeout(async () => {
      if (!editorHasUnsavedChanges()) return;
      await saveActiveEditors();
      await tick();
      if (!editorHasUnsavedChanges()) {
        autoSaveStatus = t("app.autoSaved", lang);
        setTimeout(() => autoSaveStatus = "", 2000);
      }
    }, 5000);
  }

  function toggleAutoSave() {
    autoSaveEnabled = !autoSaveEnabled;
    localStorage.setItem("alegacy-autosave", autoSaveEnabled ? "true" : "false");
    scheduleAutoSave();
  }

  $effect(() => onEditorChange(scheduleAutoSave));
  $effect(() => subscribeHistory(() => {
    historyVersion++;
    scheduleAutoSave();
  }));

  $effect(() => {
    if (!isTauri()) return;
    const windowHandle = getCurrentWindow();
    const subscription = windowHandle.onCloseRequested(event => {
      if (closing || !editorHasUnsavedChanges()) return;
      event.preventDefault();
      guardNavigation(() => {
        closing = true;
        void windowHandle.close().catch(error => {
          closing = false;
          folderError = String(error);
        });
      });
    }).catch(() => undefined);
    return () => { void subscription.then(remove => remove?.()); };
  });

  // Apply history entries back to the owning editor via CustomEvents.
  function doUndo() {
    const entry = undo();
    if (entry) document.dispatchEvent(new CustomEvent("editor-undo", { detail: entry }));
  }
  function doRedo() {
    const entry = redo();
    if (entry) document.dispatchEvent(new CustomEvent("editor-redo", { detail: entry }));
  }

  // Global keyboard shortcuts
  function handleGlobalKeydown(e: KeyboardEvent) {
    // Ctrl+K — Command Palette
    if ((e.ctrlKey || e.metaKey) && e.key === "k") {
      e.preventDefault();
      showCommandPalette = !showCommandPalette;
      return;
    }
    // Ctrl+S — Save the active editor.
    if ((e.ctrlKey || e.metaKey) && (e.code === "KeyS" || e.key.toLowerCase() === "s")) {
      e.preventDefault();
      void saveActiveEditors();
      return;
    }
    // Ctrl+Z — Undo
    if ((e.ctrlKey || e.metaKey) && e.key === "z" && !e.shiftKey) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      e.preventDefault();
      doUndo();
      return;
    }
    // Ctrl+Y or Ctrl+Shift+Z — Redo
    if ((e.ctrlKey || e.metaKey) && (e.key === "y" || (e.key === "z" && e.shiftKey))) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      e.preventDefault();
      doRedo();
      return;
    }
  }

  // Navigate from command palette with optional filter
  let searchFilter = $state<string>("");

  function navigateFromSearch(view: string, filter = "") {
    if (view === currentView) {
      searchFilter = filter;
      return;
    }
    guardNavigation(() => {
      searchFilter = filter;
      currentView = view as View;
      clearHistory();
    });
  }

  function toggleLang() {
    lang = lang === "ru" ? "en" : "ru";
    setLang(lang);
  }

  function onNavigate(view: View) {
    navigateFromSearch(view);
  }

  function guardNavigation(action: () => void) {
    if (!editorHasUnsavedChanges()) {
      action();
      return;
    }
    pendingNavigation = action;
    unsavedTargets = dirtyTargetLabels();
    showUnsavedDialog = true;
  }

  function confirmNavigation() {
    const action = pendingNavigation;
    cancelNavigation();
    clearTimeout(autoSaveTimer ?? undefined);
    autoSaveTimer = null;
    action?.();
  }

  function cancelNavigation() {
    showUnsavedDialog = false;
    pendingNavigation = null;
  }

  function pickFolder() {
    guardNavigation(() => void selectFolder());
  }

  async function selectFolder() {
    try {
      const picked = await openFolderDialog();
      if (!picked) return;
      const request = ++folderRequest;
      // Accept the pack itself, a folder inside it, its parent or a repo above it.
      const resolved = await api.resolvePackFolder(picked);
      if (request !== folderRequest) return;
      if (!resolved.root) {
        folderError = t(resolved.problem === "zips" ? "app.folderHasZips" : "app.noQuestPacksWithAssets", lang);
        // An empty folder is fine for starting a new pack: keep it as the place "Create quest pack" writes to.
        if (resolved.problem === "nopacks") {
          folderError = "";
          questsRoot = picked;
          localStorage.setItem("alegacy-quests-root", picked);
          questPacks = []; packPaths = {}; activePack = "";
          clearHistory();
        }
        return;
      }
      const selected = resolved.root;
      const packs = await api.loadQuestPacks(selected);
      if (request !== folderRequest) return;
      if (packs.length === 0) {
        folderError = t("app.noQuestPacksWithAssets", lang);
        return;
      }
      folderError = "";
      questsRoot = selected;
      clearHistory();
      if (resolved.pack) { activePack = resolved.pack; localStorage.setItem("alegacy-active-pack", activePack); }
      const nextPaths: Record<string, string> = {};
      for (const p of packs) nextPaths[p.name] = p.path;
      packPaths = nextPaths;
      questPacks = packs.map(p => p.name);
      localStorage.setItem("alegacy-quests-root", selected);
      if (!activePack || !questPacks.includes(activePack)) {
        activePack = questPacks[0];
        localStorage.setItem("alegacy-active-pack", activePack);
      }
    } catch (e: any) {
      folderError = `Error: ${e?.message || e}`;
    }
  }

  function selectPack(pack: string) {
    if (pack === activePack) return;
    guardNavigation(() => {
      activePack = pack;
      searchFilter = "";
      clearHistory();
      localStorage.setItem("alegacy-active-pack", pack);
    });
  }

  function openCreatePack() {
    guardNavigation(async () => {
      if (!questsRoot) await selectFolder();
      if (questsRoot) showCreatePack = true;
    });
  }

  async function handleCreatePack(name: string, domain: string, withTemplate: boolean, npcCode: string, npcName: string, questId: string, questTitle: string) {
    if (!questsRoot) throw new Error(t("app.selectAFolderFirst", lang));
    const root = questsRoot;
    const path = withTemplate
      ? await api.createTemplateQuestPack(root, name, domain, npcCode, npcName, questId, questTitle)
      : await api.createQuestPack(root, name, domain);
    packPaths = { ...packPaths, [name]: path };
    questPacks = [...new Set([...questPacks, name])].sort();
    activePack = name;
    clearHistory();
    localStorage.setItem("alegacy-active-pack", name);
    if (withTemplate) { currentView = "npcs"; searchFilter = npcCode; }
    showCreatePack = false;
    folderError = "";
  }

  async function initPacks() {
    const request = ++folderRequest;
    if (!questsRoot) {
      try {
        const defaultRoot = await api.getDefaultQuestsRoot();
        if (request !== folderRequest) return;
        if (defaultRoot) {
          questsRoot = defaultRoot;
          localStorage.setItem("alegacy-quests-root", defaultRoot);
        }
      } catch {}
    }
    if (!questsRoot) return;
    try {
      const packs = await api.loadQuestPacks(questsRoot);
      if (request !== folderRequest) return;
      const nextPaths: Record<string, string> = {};
      for (const p of packs) nextPaths[p.name] = p.path;
      packPaths = nextPaths;
      questPacks = packs.map(p => p.name);
      if (!activePack || !questPacks.includes(activePack)) {
        activePack = questPacks[0] || "";
      }
    } catch {
      if (request !== folderRequest) return;
      questPacks = [];
      packPaths = {};
    }
  }

  $effect(() => { untrack(() => void initPacks()); });
</script>

<svelte:window onkeydown={handleGlobalKeydown} />

<CommandPalette open={showCommandPalette} {modPath} {lang} onNavigate={navigateFromSearch} onClose={() => showCommandPalette = false} />

<Sidebar {currentView} modPath={activeModPath} {questPacks} {activePack} {lang} {onNavigate} onSelectFolder={pickFolder} onSelectPack={selectPack} onCreatePack={openCreatePack} />

<CreatePackDialog
  open={showCreatePack}
  {questsRoot}
  existingPacks={questPacks}
  {lang}
  oncreate={handleCreatePack}
  oncancel={() => showCreatePack = false}
/>

<main class="flex-1 flex flex-col min-w-0 overflow-hidden" style="background: var(--bg-surface)">
  <header class="h-12 flex items-center justify-between gap-4 px-5 border-b border-zinc-800/80 bg-zinc-950 shrink-0">
    <div class="flex items-center gap-2 text-sm min-w-0">
      <HardDrive size={14} strokeWidth={1.75} class="text-amber-500/60 shrink-0" />
      {#if activeModPath}
        <span class="text-zinc-500 font-mono text-[11px] truncate" title={activeModPath}>{activeModPath}</span>
      {:else}
        <span class="text-zinc-600 text-xs italic">{t("app.noFolder", lang)}</span>
      {/if}
    </div>
    <div class="flex items-center gap-2 shrink-0">
      <button onclick={() => showCommandPalette = true} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 text-zinc-400 hover:text-zinc-100 rounded text-xs font-medium transition-colors pl-2 pr-1.5 py-1" title="Ctrl+K">
        <Search size={13} />
        <kbd class="text-[10px] text-zinc-500 border border-zinc-800 bg-zinc-950 rounded-sm px-1 py-px">Ctrl+K</kbd>
      </button>
      <div class="flex items-center border border-zinc-800 rounded overflow-hidden">
        <button onclick={() => doUndo()} disabled={!undoAvailable} class="flex items-center bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 p-1.5 transition-colors disabled:opacity-30 disabled:hover:bg-zinc-900 disabled:cursor-default" title="Undo (Ctrl+Z)">
          <Undo2 size={14} />
        </button>
        <span class="w-px self-stretch bg-zinc-800"></span>
        <button onclick={() => doRedo()} disabled={!redoAvailable} class="flex items-center bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-100 p-1.5 transition-colors disabled:opacity-30 disabled:hover:bg-zinc-900 disabled:cursor-default" title="Redo (Ctrl+Y)">
          <Redo2 size={14} />
        </button>
      </div>
      <button onclick={toggleAutoSave} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border p-1.5 rounded text-xs font-medium transition-colors {autoSaveEnabled ? 'text-emerald-400 border-emerald-500/30' : 'text-zinc-400 hover:text-zinc-100 border-zinc-800 hover:border-zinc-700'}" title={autoSaveEnabled ? (t("app.autoSaveOn", lang)) : (t("app.autoSaveOff", lang))}>
        <Save size={14} />
      </button>
      {#if autoSaveStatus}
        <span class="text-[10px] text-emerald-400 animate-pulse">{autoSaveStatus}</span>
      {/if}
      <span class="w-px h-5 bg-zinc-800 mx-1"></span>
      <button onclick={toggleLang} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 text-zinc-400 hover:text-zinc-100 rounded text-xs font-medium transition-colors px-2 py-1.5" title="Switch language">
        <Globe size={13} />
        {lang.toUpperCase()}
      </button>
      <button onclick={() => onNavigate("settings")} class="flex items-center gap-2 border px-3 py-1.5 rounded text-xs font-medium transition-colors {currentView === 'settings' ? 'bg-amber-500/10 border-amber-500/30 text-amber-200' : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 hover:border-zinc-700 text-zinc-300 hover:text-zinc-100'}">
        <Settings size={14} />
        {t("app.settings", lang)}
      </button>
    </div>
  </header>

  {#if folderError}
    <div class="px-5 py-2 bg-red-500/[0.07] border-b border-red-500/25 text-red-300 text-sm">{folderError}</div>
  {/if}

  <div data-tour="main-content" class="flex-1 overflow-hidden" style="background: var(--bg-surface)">
    {#key modPath}
    {#if currentView === "welcome"}
      <Welcome modPath={activeModPath} {lang} onSelectFolder={pickFolder} />
    {:else if currentView === "guide"}
      <GuideMode {lang} onNavigate={(v) => onNavigate(v as View)} onStartTour={startTour} />
    {:else if currentView === "items"}
      <ItemEditor {modPath} {lang} initialFilter={searchFilter} />
    {:else if currentView === "bosses"}
      <BossEditor {modPath} {lang} initialFilter={searchFilter} />
    {:else if currentView === "quests"}
      <QuestEditor {modPath} {lang} initialFilter={searchFilter} />
    {:else if currentView === "runes"}
      <RunesEditor {modPath} {lang} />
    {:else if currentView === "seasonpass"}
      <SeasonPassEditor {modPath} {lang} />
    {:else if currentView === "npcs"}
      <NpcEditor {modPath} {lang} initialFilter={searchFilter} />
    {:else if currentView === "localization"}
      <LocalizationEditor modPath={activeModPath} {lang} onNavigate={navigateFromSearch} />
    {:else if currentView === "regions"}
      <MiscConfigsEditor {modPath} {lang} forceTab="questland" />
    {:else if currentView === "progression"}
      <MiscConfigsEditor {modPath} {lang} forceTab="progression" />
    {:else if currentView === "settings"}
      <SettingsEditor {lang} onSelectFolder={pickFolder} currentFolder={questsRoot} />
    {:else if currentView === "chaos-arena"}
      <ChaosArenaEditor {lang} modPath={activeModPath} />
    {:else if currentView === "runes-config"}
      <RunesConfigEditor {lang} />
    {:else if currentView === "altars"}
      <AltarsEditor modPath={activeModPath} {lang} />
    {:else if currentView === "config-sets"}
      <ConfigSetsEditor modPath={activeModPath} {lang} />
    {:else if currentView === "patchnotes"}
      <PatchnotesEditor modPath={activeModPath} {lang} />
    {:else if currentView === "achievements"}
      <AchievementsEditor modPath={activeModPath} {lang} />
    {:else if currentView === "shops"}
      <ShopsEditor modPath={activeModPath} {lang} forceTab="shops" />
    {:else if currentView === "private-shops"}
      <ShopsEditor modPath={activeModPath} {lang} forceTab="private" />
    {:else if currentView === "reroll"}
      <ShopsEditor modPath={activeModPath} {lang} forceTab="reroll" />
    {:else if currentView === "promo"}
      <ShopsEditor modPath={activeModPath} {lang} forceTab="promo" />
    {:else if currentView === "quiz"}
      <ShopsEditor modPath={activeModPath} {lang} forceTab="quiz" />
    {:else if currentView === "world-events"}
      <WorldEventsEditor modPath={activeModPath} {lang} />
    {:else if currentView === "interface"}
      <DisplayEditor modPath={activeModPath} {lang} tabsProp={["gui", "infogui"]} />
    {:else if currentView === "names-icons"}
      <DisplayEditor modPath={activeModPath} {lang} tabsProp={["mobnames", "icons"]} />
    {:else if currentView === "modifiers"}
      <ModifiersEditor modPath={activeModPath} {lang} />
    {:else if currentView === "encounters"}
      <EncounterEditor modPath={activeModPath} {lang} initialFilter={searchFilter} />
    {/if}
    {/key}
  </div>
</main>

{#if tourSteps}
  <TourOverlay steps={tourSteps} index={tourIndex} {lang} onStep={setTourStep} onEnd={endTour} />
{/if}

<ConfirmDialog
  open={showUnsavedDialog}
  title={t("app.unsavedChanges", lang)}
  message={t("app.youHaveUnsavedChangesAre", lang)}
  warnings={unsavedTargets}
  warningsLabel={t("app.unsavedFiles", lang)}
  confirmLabel={t("app.leaveWithoutSaving", lang)}
  cancelLabel={t("app.stay", lang)}
  {lang}
  onconfirm={confirmNavigation}
  oncancel={cancelNavigation}
/>
