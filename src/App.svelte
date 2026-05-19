<script lang="ts">
  import "./app.css";
  import { HardDrive, FolderOpen, Globe, Sun, Moon, Search, Undo2, Redo2 } from "@lucide/svelte";
  import Sidebar from "./components/Sidebar.svelte";
  import ItemEditor from "./components/ItemEditor.svelte";
  import BossEditor from "./components/BossEditor.svelte";
  import QuestEditor from "./components/QuestEditor.svelte";
  import BossHuntEditor from "./components/BossHuntEditor.svelte";
  import QualityEditor from "./components/QualityEditor.svelte";
  import NpcEditor from "./components/NpcEditor.svelte";
  import HollowTrialsEditor from "./components/HollowTrialsEditor.svelte";
  import ReputationEditor from "./components/ReputationEditor.svelte";
  import LocalizationEditor from "./components/LocalizationEditor.svelte";
  import MiscConfigsEditor from "./components/MiscConfigsEditor.svelte";
  import PatchnotesEditor from "./components/PatchnotesEditor.svelte";
  import JournalEditor from "./components/JournalEditor.svelte";
  import CreatePackDialog from "./components/CreatePackDialog.svelte";
  import CommandPalette from "./components/CommandPalette.svelte";
  import Welcome from "./components/Welcome.svelte";
  import { openFolderDialog, api } from "./lib/fileService";
  import { getLang, setLang, t, type Lang } from "./lib/i18n";
  import { canUndo, canRedo, undo, redo, subscribe as subscribeHistory } from "./lib/history";

  type View = "welcome" | "items" | "bosses" | "quests" | "bosshunt" | "quality" | "npcs" | "trials" | "reputation" | "localization" | "journal" | "configs" | "patchnotes";

  let currentView = $state<View>("welcome");
  let questsRoot = $state<string>(localStorage.getItem("alegacy-quests-root") || "");
  let questPacks = $state<string[]>([]);
  let activePack = $state<string>(localStorage.getItem("alegacy-active-pack") || "");
  let modPath = $derived(questsRoot && activePack ? `${questsRoot}\\${activePack}` : "");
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
    // Ctrl+Z — Undo
    if ((e.ctrlKey || e.metaKey) && e.key === "z" && !e.shiftKey) {
      // Only intercept if not in an input/textarea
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
    currentView = view;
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

  async function handleCreatePack(name: string, domain: string) {
    if (!questsRoot) {
      folderError = lang === "ru" ? "Сначала выберите папку" : "Select a folder first";
      return;
    }
    try {
      await api.createQuestPack(questsRoot, name, domain);
      // Refresh packs list
      const packs = await api.loadQuestPacks(questsRoot);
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
      questPacks = packs.map(p => p.name);
      if (!activePack || !questPacks.includes(activePack)) {
        activePack = questPacks[0] || "";
      }
    } catch {
      questPacks = [];
    }
  }

  $effect(() => { initPacks(); });
</script>

<svelte:window onkeydown={handleGlobalKeydown} />

<CommandPalette open={showCommandPalette} {modPath} {lang} onNavigate={navigateFromSearch} onClose={() => showCommandPalette = false} />

<Sidebar {currentView} {modPath} {questPacks} {activePack} {lang} {onNavigate} onSelectFolder={selectFolder} onSelectPack={selectPack} onCreatePack={() => showCreatePack = true} />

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
      {#if modPath}
        <span class="text-zinc-500 font-mono text-xs truncate">{modPath}</span>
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
      <button onclick={toggleLang} class="flex items-center gap-1.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-zinc-200 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors" title="Switch language">
        <Globe size={13} />
        {lang.toUpperCase()}
      </button>
      <button onclick={selectFolder} class="flex items-center gap-2 bg-zinc-100 hover:bg-white text-zinc-900 px-3 py-1.5 rounded-md text-xs font-medium transition-colors">
        <FolderOpen size={14} />
        {modPath ? t("app.changeFolder", lang) : t("app.selectFolder", lang)}
      </button>
    </div>
  </header>

  {#if folderError}
    <div class="px-6 py-2 bg-red-500/10 border-b border-red-500/30 text-red-400 text-sm">{folderError}</div>
  {/if}

  <div class="flex-1 overflow-hidden" style="background: var(--bg-surface)">
    {#if currentView === "welcome"}
      <Welcome {modPath} {lang} onSelectFolder={selectFolder} />
    {:else if currentView === "items"}
      <ItemEditor {modPath} {lang} initialFilter={searchFilter} />
    {:else if currentView === "bosses"}
      <BossEditor {modPath} {lang} initialFilter={searchFilter} />
    {:else if currentView === "quests"}
      <QuestEditor {modPath} {lang} initialFilter={searchFilter} />
    {:else if currentView === "bosshunt"}
      <BossHuntEditor {modPath} {lang} />
    {:else if currentView === "quality"}
      <QualityEditor {modPath} {lang} />
    {:else if currentView === "npcs"}
      <NpcEditor {modPath} {lang} />
    {:else if currentView === "trials"}
      <HollowTrialsEditor {modPath} {lang} />
    {:else if currentView === "reputation"}
      <ReputationEditor {modPath} {lang} />
    {:else if currentView === "localization"}
      <LocalizationEditor {modPath} {lang} />
    {:else if currentView === "journal"}
      <JournalEditor {modPath} {lang} />
    {:else if currentView === "configs"}
      <MiscConfigsEditor {modPath} {lang} />
    {:else if currentView === "patchnotes"}
      <PatchnotesEditor {modPath} {lang} />
    {/if}
  </div>
</main>
