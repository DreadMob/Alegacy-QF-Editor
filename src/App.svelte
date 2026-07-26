<script lang="ts">
  import "./app.css";
  import { HardDrive, Globe, Sun, Moon, Search, Undo2, Redo2, Save, Settings } from "@lucide/svelte";
  import Sidebar from "./components/Sidebar.svelte";
  import ItemEditor from "./components/ItemEditor.svelte";
  import BossEditor from "./components/BossEditor.svelte";
  import QuestEditor from "./components/QuestEditor.svelte";
  import RunesEditor from "./components/RunesEditor.svelte";
  import SeasonPassEditor from "./components/SeasonPassEditor.svelte";
  import NpcEditor from "./components/NpcEditor.svelte";
  import LocalizationEditor from "./components/LocalizationEditor.svelte";
  import MiscConfigsEditor from "./components/MiscConfigsEditor.svelte";
  import PatchnotesEditor from "./components/PatchnotesEditor.svelte";
  import RaidEditor from "./components/RaidEditor.svelte";
  import RaidStagesEditor from "./components/RaidStagesEditor.svelte";
  import RaidPuzzlesEditor from "./components/RaidPuzzlesEditor.svelte";
  import RaidValidateEditor from "./components/RaidValidateEditor.svelte";
  import AchievementsEditor from "./components/AchievementsEditor.svelte";
  import ShopsEditor from "./components/ShopsEditor.svelte";
  import WorldEventsEditor from "./components/WorldEventsEditor.svelte";
  import DisplayEditor from "./components/DisplayEditor.svelte";
  import SettingsEditor from "./components/SettingsEditor.svelte";
  import ChaosArenaEditor from "./components/ChaosArenaEditor.svelte";
  import ModifiersEditor from "./components/ModifiersEditor.svelte";
  import EncounterEditor from "./components/EncounterEditor.svelte";
  import CreatePackDialog from "./components/CreatePackDialog.svelte";
  import ConfirmDialog from "./components/ConfirmDialog.svelte";
  import CommandPalette from "./components/CommandPalette.svelte";
  import Welcome from "./components/Welcome.svelte";
  import { openFolderDialog, api } from "./lib/fileService";
  import { invoke } from "@tauri-apps/api/core";
  import { getLang, setLang, t, type Lang } from "./lib/i18n";
  import { canUndo, canRedo, undo, redo, subscribe as subscribeHistory } from "./lib/history";

  type View = "welcome" | "items" | "bosses" | "quests" | "npcs" | "localization" | "configs" | "patchnotes" | "raids" | "raid-stages" | "raid-puzzles" | "raid-validate" | "achievements" | "shops" | "world-events" | "display" | "settings" | "chaos-arena" | "runes" | "seasonpass" | "modifiers" | "encounters";
  type AppModule = "quest" | "raid";

  let currentView = $state<View>("welcome");
  let currentModule = $state<AppModule>((localStorage.getItem("alegacy-module") as AppModule) || "quest");
  let questsRoot = $state<string>(localStorage.getItem("alegacy-quests-root") || "");
  let questPacks = $state<string[]>([]);
  let packPaths = $state<Record<string, string>>({});
  let activePack = $state<string>(localStorage.getItem("alegacy-active-pack") || "");
  let modPath = $derived(activePack ? (packPaths[activePack] || "") : "");

  // Raid packs state (separate from quest packs)
  let raidsRoot = $state<string>(localStorage.getItem("alegacy-raids-root") || "");
  let raidPacks = $state<string[]>([]);
  let raidPackPaths = $state<Record<string, string>>({});
  let activeRaidPack = $state<string>(localStorage.getItem("alegacy-active-raidpack") || "");
  let raidModPath = $derived(activeRaidPack ? (raidPackPaths[activeRaidPack] || "") : "");

  // Active path depends on current module
  let activeModPath = $derived(currentModule === "raid" ? raidModPath : modPath);
  let folderError = $state("");
  let lang = $state<Lang>(getLang());
  let theme = $state<"dark" | "light">((localStorage.getItem("alegacy-theme") as "dark" | "light") || "dark");

  function applyTheme(t: "dark" | "light") {
    if (t === "light") {
      document.documentElement.classList.add("theme-light");
    } else {
      document.documentElement.classList.remove("theme-light");
    }
  }

  function toggleTheme() {
    theme = theme === "dark" ? "light" : "dark";
    localStorage.setItem("alegacy-theme", theme);
    applyTheme(theme);
  }

  // Apply theme on load
  $effect(() => { applyTheme(theme); });
  let showCreatePack = $state(false);
  let showCommandPalette = $state(false);
  let historyVersion = $state(0);
  let hasUnsavedChanges = $state(false);
  let pendingNavigation = $state<View | null>(null);
  let showUnsavedDialog = $state(false);
  let autoSaveEnabled = $state(localStorage.getItem("alegacy-autosave") === "true");
  let autoSaveTimer: ReturnType<typeof setTimeout> | null = null;
  let autoSaveStatus = $state("");

  // Track unsaved changes from editors
  export function setUnsaved(dirty: boolean) {
    hasUnsavedChanges = dirty;
    // Trigger autosave after 5 seconds of inactivity
    if (dirty && autoSaveEnabled) {
      if (autoSaveTimer) clearTimeout(autoSaveTimer);
      autoSaveTimer = setTimeout(() => {
        document.dispatchEvent(new CustomEvent("editor-save"));
        autoSaveStatus = lang === "ru" ? "Автосохранено" : "Auto-saved";
        setTimeout(() => autoSaveStatus = "", 2000);
      }, 5000);
    }
  }

  function toggleAutoSave() {
    autoSaveEnabled = !autoSaveEnabled;
    localStorage.setItem("alegacy-autosave", autoSaveEnabled ? "true" : "false");
  }

  // Subscribe to history changes for reactivity
  subscribeHistory(() => { historyVersion++; });

  // Global keyboard shortcuts
  function handleGlobalKeydown(e: KeyboardEvent) {
    // Ctrl+K — Command Palette
    if ((e.ctrlKey || e.metaKey) && e.key === "k") {
      e.preventDefault();
      showCommandPalette = !showCommandPalette;
      return;
    }
    // Ctrl+S — Save (dispatch custom event for active editor)
    if ((e.ctrlKey || e.metaKey) && e.key === "s") {
      e.preventDefault();
      document.dispatchEvent(new CustomEvent("editor-save"));
      return;
    }
    // Ctrl+Z — Undo
    if ((e.ctrlKey || e.metaKey) && e.key === "z" && !e.shiftKey) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      e.preventDefault();
      undo();
      return;
    }
    // Ctrl+Y or Ctrl+Shift+Z — Redo
    if ((e.ctrlKey || e.metaKey) && (e.key === "y" || (e.key === "z" && e.shiftKey))) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      e.preventDefault();
      redo();
      return;
    }
  }

  // Navigate from command palette with optional filter
  let searchFilter = $state<string>("");

  function navigateFromSearch(view: View, filter?: string) {
    currentView = view;
    searchFilter = filter || "";
  }

  function toggleLang() {
    lang = lang === "ru" ? "en" : "ru";
    setLang(lang);
  }

  function onNavigate(view: View) {
    if (hasUnsavedChanges && view !== currentView) {
      pendingNavigation = view;
      showUnsavedDialog = true;
      return;
    }
    currentView = view;
    hasUnsavedChanges = false;
  }

  function onModuleSwitch(module: AppModule) {
    currentModule = module;
    localStorage.setItem("alegacy-module", module);
    currentView = "welcome";
  }

  async function selectRaidFolder() {
    try {
      const selected = await openFolderDialog();
      if (!selected) return;
      raidsRoot = selected;
      localStorage.setItem("alegacy-raids-root", selected);
      await loadRaidPacks();
    } catch (e: any) {
      folderError = `Error: ${e?.message || e}`;
    }
  }

  async function loadRaidPacks() {
    if (!raidsRoot) return;
    try {
      const packs: { name: string; path: string; raid_count: number }[] = await invoke("load_raid_packs", { raidsRoot });
      const nextPaths: Record<string, string> = {};
      for (const p of packs) nextPaths[p.name] = p.path;
      raidPackPaths = nextPaths;
      raidPacks = packs.map(p => p.name);
      if (!activeRaidPack || !raidPacks.includes(activeRaidPack)) {
        activeRaidPack = raidPacks[0] || "";
        localStorage.setItem("alegacy-active-raidpack", activeRaidPack);
      }
    } catch {
      raidPacks = [];
      raidPackPaths = {};
    }
  }

  function selectRaidPack(pack: string) {
    activeRaidPack = pack;
    localStorage.setItem("alegacy-active-raidpack", pack);
  }

  async function handleCreateRaidPack() {
    // For now, use a simple prompt-like approach via the existing dialog
    // TODO: create a proper CreateRaidPackDialog component
    if (!raidsRoot) {
      folderError = lang === "ru" ? "Сначала выберите папку рейдов" : "Select raids folder first";
      return;
    }
    const packName = "new_raidpack";
    const domain = "newraid";
    try {
      await invoke("create_raid_pack", { raidsRoot, packName, domain });
      await loadRaidPacks();
    } catch (e: any) {
      folderError = `Error: ${e?.message || e}`;
    }
  }

  function confirmNavigation() {
    showUnsavedDialog = false;
    hasUnsavedChanges = false;
    if (pendingNavigation) {
      currentView = pendingNavigation;
      pendingNavigation = null;
    }
  }

  function cancelNavigation() {
    showUnsavedDialog = false;
    pendingNavigation = null;
  }

  async function selectFolder() {
    try {
      const selected = await openFolderDialog();
      if (!selected) return;
      const packs = await api.loadQuestPacks(selected);
      if (packs.length === 0) {
        folderError = lang === "ru" ? "Нет квестпаков с assets/." : "No quest packs with assets/.";
        return;
      }
      folderError = "";
      questsRoot = selected;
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
    activePack = pack;
    localStorage.setItem("alegacy-active-pack", pack);
  }

  async function handleCreatePack(name: string, domain: string, withTemplate: boolean = false, npcCode: string = "", npcName: string = "", questId: string = "", questTitle: string = "") {
    if (!questsRoot) {
      folderError = lang === "ru" ? "Сначала выберите папку" : "Select a folder first";
      return;
    }
    try {
      if (withTemplate) {
        await api.createTemplateQuestPack(questsRoot, name, domain, npcCode, npcName, questId, questTitle);
      } else {
        await api.createQuestPack(questsRoot, name, domain);
      }
      // Refresh packs list
      const packs = await api.loadQuestPacks(questsRoot);
      const nextPaths: Record<string, string> = {};
      for (const p of packs) nextPaths[p.name] = p.path;
      packPaths = nextPaths;
      questPacks = packs.map(p => p.name);
      // Select the new pack
      activePack = name;
      localStorage.setItem("alegacy-active-pack", name);
      showCreatePack = false;
      folderError = "";
    } catch (e: any) {
      folderError = `Error: ${e?.message || e}`;
    }
  }

  async function initPacks() {
    if (!questsRoot) {
      try {
        const defaultRoot = await api.getDefaultQuestsRoot();
        if (defaultRoot) {
          questsRoot = defaultRoot;
          localStorage.setItem("alegacy-quests-root", defaultRoot);
        }
      } catch {}
    }
    if (!questsRoot) return;
    try {
      const packs = await api.loadQuestPacks(questsRoot);
      const nextPaths: Record<string, string> = {};
      for (const p of packs) nextPaths[p.name] = p.path;
      packPaths = nextPaths;
      questPacks = packs.map(p => p.name);
      if (!activePack || !questPacks.includes(activePack)) {
        activePack = questPacks[0] || "";
      }
    } catch {
      questPacks = [];
      packPaths = {};
    }
  }

  $effect(() => { initPacks(); loadRaidPacks(); });
</script>

<svelte:window onkeydown={handleGlobalKeydown} />

<CommandPalette open={showCommandPalette} {modPath} {lang} onNavigate={navigateFromSearch} onClose={() => showCommandPalette = false} />

<Sidebar {currentView} {currentModule} modPath={activeModPath} {questPacks} {activePack} {raidPacks} {activeRaidPack} {lang} {onNavigate} {onModuleSwitch} onSelectFolder={selectFolder} onSelectPack={selectPack} onSelectRaidPack={selectRaidPack} onSelectRaidFolder={selectRaidFolder} onCreatePack={() => showCreatePack = true} onCreateRaidPack={handleCreateRaidPack} />

<CreatePackDialog
  open={showCreatePack}
  {questsRoot}
  existingPacks={questPacks}
  {lang}
  oncreate={handleCreatePack}
  oncancel={() => showCreatePack = false}
/>

<main class="flex-1 flex flex-col min-w-0 overflow-hidden" style="background: var(--bg-surface)">
  <header class="h-12 flex items-center justify-between px-6 border-b border-zinc-800 bg-zinc-950 shrink-0">
    <div class="flex items-center gap-2 text-sm min-w-0">
      <HardDrive size={14} class="text-zinc-500 shrink-0" />
      {#if activeModPath}
        <span class="text-zinc-500 font-mono text-xs truncate">{activeModPath}</span>
      {:else}
        <span class="text-zinc-600 text-xs italic">{t("app.noFolder", lang)}</span>
      {/if}
    </div>
    <div class="flex items-center gap-3 shrink-0">
      <button onclick={() => showCommandPalette = true} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-zinc-200 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors" title="Ctrl+K">
        <Search size={13} />
        <span class="text-zinc-600">Ctrl+K</span>
      </button>
      <button onclick={() => undo()} disabled={!canUndo()} class="flex items-center bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-zinc-200 p-1.5 rounded-md transition-colors disabled:opacity-30 disabled:cursor-default" title="Undo (Ctrl+Z)">
        <Undo2 size={14} />
      </button>
      <button onclick={() => redo()} disabled={!canRedo()} class="flex items-center bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-zinc-200 p-1.5 rounded-md transition-colors disabled:opacity-30 disabled:cursor-default" title="Redo (Ctrl+Y)">
        <Redo2 size={14} />
      </button>
      <button onclick={toggleTheme} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-zinc-200 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors" title={theme === "dark" ? "Light theme" : "Dark theme"}>
        {#if theme === "dark"}<Sun size={13} />{:else}<Moon size={13} />{/if}
      </button>
      <button onclick={toggleAutoSave} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors {autoSaveEnabled ? 'text-emerald-400 border-emerald-500/30' : 'text-zinc-400'}" title={autoSaveEnabled ? (lang === "ru" ? "Автосохранение ВКЛ" : "Auto-save ON") : (lang === "ru" ? "Автосохранение ВЫКЛ" : "Auto-save OFF")}>
        <Save size={13} />
      </button>
      {#if autoSaveStatus}
        <span class="text-[10px] text-emerald-400 animate-pulse">{autoSaveStatus}</span>
      {/if}
      <button onclick={toggleLang} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-zinc-200 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors" title="Switch language">
        <Globe size={13} />
        {lang.toUpperCase()}
      </button>
      <button onclick={() => onNavigate("settings")} class="flex items-center gap-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-zinc-100 px-3 py-1.5 rounded-md text-xs font-medium transition-colors">
        <Settings size={14} />
        {lang === "ru" ? "Настройки" : "Settings"}
      </button>
    </div>
  </header>

  {#if folderError}
    <div class="px-6 py-2 bg-red-500/10 border-b border-red-500/30 text-red-400 text-sm">{folderError}</div>
  {/if}

  <div class="flex-1 overflow-hidden" style="background: var(--bg-surface)">
    {#if currentView === "welcome"}
      <Welcome modPath={activeModPath} {lang} onSelectFolder={currentModule === "raid" ? selectRaidFolder : selectFolder} />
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
      <NpcEditor {modPath} {lang} />
    {:else if currentView === "localization"}
      <LocalizationEditor modPath={activeModPath} {lang} />
    {:else if currentView === "configs"}
      <MiscConfigsEditor {modPath} {lang} />
    {:else if currentView === "settings"}
      <SettingsEditor {lang} onSelectFolder={selectFolder} />
    {:else if currentView === "chaos-arena"}
      <ChaosArenaEditor {lang} />
    {:else if currentView === "patchnotes"}
      <PatchnotesEditor modPath={activeModPath} {lang} />
    {:else if currentView === "raids"}
      <RaidEditor modPath={raidModPath} {lang} />
    {:else if currentView === "raid-stages"}
      <RaidStagesEditor modPath={raidModPath} {lang} />
    {:else if currentView === "raid-puzzles"}
      <RaidPuzzlesEditor modPath={raidModPath} {lang} />
    {:else if currentView === "raid-validate"}
      <RaidValidateEditor modPath={raidModPath} {lang} />
    {:else if currentView === "achievements"}
      <AchievementsEditor modPath={activeModPath} {lang} />
    {:else if currentView === "shops"}
      <ShopsEditor modPath={activeModPath} {lang} />
    {:else if currentView === "world-events"}
      <WorldEventsEditor modPath={activeModPath} {lang} />
    {:else if currentView === "display"}
      <DisplayEditor modPath={activeModPath} {lang} />
    {:else if currentView === "modifiers"}
      <ModifiersEditor modPath={activeModPath} {lang} />
    {:else if currentView === "encounters"}
      <EncounterEditor modPath={activeModPath} {lang} />
    {/if}
  </div>
</main>

<ConfirmDialog
  open={showUnsavedDialog}
  title={lang === "ru" ? "Несохранённые изменения" : "Unsaved Changes"}
  message={lang === "ru" ? "У вас есть несохранённые изменения. Вы уверены, что хотите уйти?" : "You have unsaved changes. Are you sure you want to leave?"}
  confirmLabel={lang === "ru" ? "Уйти без сохранения" : "Leave without saving"}
  cancelLabel={lang === "ru" ? "Остаться" : "Stay"}
  {lang}
  onconfirm={confirmNavigation}
  oncancel={cancelNavigation}
/>
