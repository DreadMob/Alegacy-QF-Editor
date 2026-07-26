<script lang="ts">
  import { Home, Sword, Skull, ScrollText, Package, FolderOpen, Target, Users, Languages, Settings, GitBranch, Plus, Shield, Puzzle, Zap, Map, Trophy, Store, Globe, Monitor, Hexagon, Swords } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";

  type View = "welcome" | "items" | "bosses" | "quests" | "npcs" | "localization" | "configs" | "patchnotes" | "raids" | "raid-stages" | "raid-puzzles" | "raid-validate" | "achievements" | "shops" | "world-events" | "display" | "settings" | "chaos-arena" | "runes" | "seasonpass" | "modifiers" | "encounters";
  type AppModule = "quest" | "raid";

  interface Props {
    currentView: View;
    currentModule: AppModule;
    modPath: string;
    questPacks: string[];
    activePack: string;
    raidPacks: string[];
    activeRaidPack: string;
    lang: Lang;
    onNavigate: (view: View) => void;
    onModuleSwitch: (module: AppModule) => void;
    onSelectFolder: () => void;
    onSelectPack: (pack: string) => void;
    onSelectRaidPack: (pack: string) => void;
    onSelectRaidFolder: () => void;
    onCreatePack?: () => void;
    onCreateRaidPack?: () => void;
  }

  let { currentView, currentModule, modPath, questPacks, activePack, raidPacks, activeRaidPack, lang, onNavigate, onModuleSwitch, onSelectFolder, onSelectPack, onSelectRaidPack, onSelectRaidFolder, onCreatePack, onCreateRaidPack }: Props = $props();
</script>

<aside class="w-60 bg-zinc-950 border-r border-zinc-800 flex flex-col z-10">
  <!-- Logo -->
  <div class="h-12 flex items-center px-4 border-b border-zinc-800">
    <div class="flex items-center gap-2.5">
      <img src="/logo.png" alt="AQF" class="w-7 h-7 rounded-md" />
      <span class="font-semibold text-sm text-zinc-100 tracking-tight">Alegacy Editor</span>
      <span class="text-[10px] font-mono bg-zinc-800 text-zinc-500 px-1.5 py-0.5 rounded ml-1">0.6</span>
    </div>
  </div>

  <!-- Module Switcher -->
  <div class="p-2 border-b border-zinc-800">
    <div class="flex gap-1 bg-zinc-900 rounded-lg p-0.5">
      <button
        onclick={() => onModuleSwitch("quest")}
        class="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-medium transition-all {currentModule === 'quest' ? 'bg-blue-500/20 text-blue-400 shadow-sm' : 'text-zinc-500 hover:text-zinc-300'}"
      >
        <ScrollText size={12} />
        Quests
      </button>
      <!-- Raid module hidden temporarily -->
      <!-- <button
        onclick={() => onModuleSwitch("raid")}
        class="flex-1 flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-medium transition-all {currentModule === 'raid' ? 'bg-purple-500/20 text-purple-400 shadow-sm' : 'text-zinc-500 hover:text-zinc-300'}"
      >
        <Shield size={12} />
        Raids
      </button> -->
    </div>
  </div>

  <!-- Quest Packs / Raid Packs -->
  <div class="p-3 border-b border-zinc-800">
    {#if currentModule === "quest"}
      <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mb-2 px-1">{t("packs.label", lang)}</div>
      {#if questPacks.length > 0}
        <div class="space-y-0.5 max-h-40 overflow-y-auto">
          {#each questPacks as pack}
            <button
              onclick={() => onSelectPack(pack)}
              class="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-xs transition-colors {activePack === pack ? 'bg-blue-500/10 text-blue-400 border border-blue-500/30' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'}"
            >
              <Package size={13} class={activePack === pack ? "text-blue-400" : "text-zinc-600"} />
              <span class="truncate font-medium">{pack}</span>
            </button>
          {/each}
        </div>
        {#if onCreatePack}
          <button
            onclick={onCreatePack}
            class="w-full flex items-center gap-2 mt-1.5 bg-zinc-900 hover:bg-zinc-800 border border-dashed border-zinc-700 hover:border-zinc-600 rounded-md px-2.5 py-1.5 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
          >
            <Plus size={12} />
            <span>{t("create.questPack", lang)}</span>
          </button>
        {/if}
      {:else}
        <button
          onclick={onSelectFolder}
          class="w-full flex items-center gap-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md px-3 py-2 text-xs text-zinc-400 transition-colors"
        >
          <FolderOpen size={13} class="text-zinc-500" />
          <span>{t("packs.selectMod", lang)}</span>
        </button>
      {/if}
    {:else}
      <!-- Raid Packs -->
      <div class="text-[10px] font-semibold text-purple-400/70 uppercase tracking-wider mb-2 px-1">{lang === "ru" ? "Рейд-паки" : "Raid Packs"}</div>
      {#if raidPacks.length > 0}
        <div class="space-y-0.5 max-h-40 overflow-y-auto">
          {#each raidPacks as pack}
            <button
              onclick={() => onSelectRaidPack(pack)}
              class="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-xs transition-colors {activeRaidPack === pack ? 'bg-purple-500/10 text-purple-400 border border-purple-500/30' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'}"
            >
              <Shield size={13} class={activeRaidPack === pack ? "text-purple-400" : "text-zinc-600"} />
              <span class="truncate font-medium">{pack}</span>
            </button>
          {/each}
        </div>
        {#if onCreateRaidPack}
          <button
            onclick={onCreateRaidPack}
            class="w-full flex items-center gap-2 mt-1.5 bg-zinc-900 hover:bg-zinc-800 border border-dashed border-purple-700/50 hover:border-purple-600/50 rounded-md px-2.5 py-1.5 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
          >
            <Plus size={12} />
            <span>{lang === "ru" ? "Создать рейд-пак" : "Create Raid Pack"}</span>
          </button>
        {/if}
      {:else}
        <button
          onclick={onSelectRaidFolder}
          class="w-full flex items-center gap-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 rounded-md px-3 py-2 text-xs text-zinc-400 transition-colors"
        >
          <FolderOpen size={13} class="text-zinc-500" />
          <span>{lang === "ru" ? "Выбрать папку рейдов" : "Select Raids Folder"}</span>
        </button>
      {/if}
    {/if}
  </div>

  <!-- Navigation -->
  <nav class="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
    {#if currentModule === "quest"}
      <!-- Core -->
      <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mb-2 px-2">{lang === "ru" ? "Основное" : "Core"}</div>

      <button onclick={() => onNavigate("welcome")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'welcome' ? 'bg-blue-500/10 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Home size={15} class={currentView === "welcome" ? "text-blue-400" : "text-zinc-500"} />
        {t("nav.home", lang)}
      </button>

      <button onclick={() => onNavigate("quests")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'quests' ? 'bg-blue-500/10 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <ScrollText size={15} class={currentView === "quests" ? "text-blue-400" : "text-zinc-500"} />
        {t("nav.quests", lang)}
      </button>

      <button onclick={() => onNavigate("items")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'items' ? 'bg-blue-500/10 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Sword size={15} class={currentView === "items" ? "text-blue-400" : "text-zinc-500"} />
        {t("nav.items", lang)}
      </button>

      <button onclick={() => onNavigate("bosses")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'bosses' ? 'bg-blue-500/10 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Skull size={15} class={currentView === "bosses" ? "text-blue-400" : "text-zinc-500"} />
        {t("nav.bosses", lang)}
      </button>

      <button onclick={() => onNavigate("npcs")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'npcs' ? 'bg-blue-500/10 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Users size={15} class={currentView === "npcs" ? "text-blue-400" : "text-zinc-500"} />
        NPCs
      </button>

      <!-- Systems -->
      <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mt-4 mb-2 px-2">{lang === "ru" ? "Системы" : "Systems"}</div>

      <button onclick={() => onNavigate("shops")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'shops' ? 'bg-blue-500/10 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Store size={15} class={currentView === "shops" ? "text-blue-400" : "text-zinc-500"} />
        {lang === "ru" ? "Магазины и Системы" : "Shops & Systems"}
      </button>

      <button onclick={() => onNavigate("chaos-arena")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'chaos-arena' ? 'bg-blue-500/10 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Swords size={15} class={currentView === "chaos-arena" ? "text-blue-400" : "text-zinc-500"} />
        {lang === "ru" ? "Арена Хаоса" : "Chaos Arena"}
      </button>

      <button onclick={() => onNavigate("runes")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'runes' ? 'bg-purple-500/10 text-purple-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Hexagon size={15} class={currentView === "runes" ? "text-purple-400" : "text-zinc-500"} />
        {lang === "ru" ? "Руны" : "Runes"}
      </button>

      <button onclick={() => onNavigate("seasonpass")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'seasonpass' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Trophy size={15} class={currentView === "seasonpass" ? "text-amber-400" : "text-zinc-500"} />
        {lang === "ru" ? "Season Pass" : "Season Pass"}
      </button>

      <!-- Content -->
      <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mt-4 mb-2 px-2">{lang === "ru" ? "Контент" : "Content"}</div>

      <button onclick={() => onNavigate("achievements")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'achievements' ? 'bg-blue-500/10 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Trophy size={15} class={currentView === "achievements" ? "text-blue-400" : "text-zinc-500"} />
        {lang === "ru" ? "Достижения" : "Achievements"}
      </button>

      <button onclick={() => onNavigate("world-events")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'world-events' ? 'bg-blue-500/10 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Globe size={15} class={currentView === "world-events" ? "text-blue-400" : "text-zinc-500"} />
        {lang === "ru" ? "События мира" : "World Events"}
      </button>

      <button onclick={() => onNavigate("modifiers")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'modifiers' ? 'bg-yellow-500/10 text-yellow-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Zap size={15} class={currentView === "modifiers" ? "text-yellow-400" : "text-zinc-500"} />
        {lang === "ru" ? "Модификаторы" : "Modifiers"}
      </button>

      <button onclick={() => onNavigate("encounters")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'encounters' ? 'bg-cyan-500/10 text-cyan-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Map size={15} class={currentView === "encounters" ? "text-cyan-400" : "text-zinc-500"} />
        {lang === "ru" ? "Энкаунтеры" : "Encounters"}
      </button>

      <!-- Tools -->
      <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mt-4 mb-2 px-2">{lang === "ru" ? "Инструменты" : "Tools"}</div>

      <button onclick={() => onNavigate("localization")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'localization' ? 'bg-blue-500/10 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Languages size={15} class={currentView === "localization" ? "text-blue-400" : "text-zinc-500"} />
        {t("nav.localization", lang)}
      </button>

      <button onclick={() => onNavigate("display")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'display' ? 'bg-blue-500/10 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Monitor size={15} class={currentView === "display" ? "text-blue-400" : "text-zinc-500"} />
        {lang === "ru" ? "Отображение" : "Display"}
      </button>

      <button onclick={() => onNavigate("configs")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'configs' ? 'bg-blue-500/10 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Settings size={15} class={currentView === "configs" ? "text-blue-400" : "text-zinc-500"} />
        {lang === "ru" ? "Утилиты" : "Utils"}
      </button>

      <button onclick={() => onNavigate("patchnotes")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'patchnotes' ? 'bg-blue-500/10 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <GitBranch size={15} class={currentView === "patchnotes" ? "text-blue-400" : "text-zinc-500"} />
        {lang === "ru" ? "Патчноуты" : "Patch Notes"}
      </button>

    {:else}
      <!-- Raid System Navigation -->
      <div class="text-[10px] font-semibold text-purple-400/70 uppercase tracking-wider mb-2 px-2">{lang === "ru" ? "Рейдовая система" : "Raid System"}</div>

      <button onclick={() => onNavigate("welcome")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'welcome' ? 'bg-purple-500/10 text-purple-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Home size={15} class={currentView === "welcome" ? "text-purple-400" : "text-zinc-500"} />
        {lang === "ru" ? "Обзор" : "Overview"}
      </button>

      <button onclick={() => onNavigate("raids")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'raids' ? 'bg-purple-500/10 text-purple-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Shield size={15} class={currentView === "raids" ? "text-purple-400" : "text-zinc-500"} />
        {lang === "ru" ? "Рейды" : "Raids"}
      </button>

      <button onclick={() => onNavigate("raid-stages")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'raid-stages' ? 'bg-purple-500/10 text-purple-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Map size={15} class={currentView === "raid-stages" ? "text-purple-400" : "text-zinc-500"} />
        {lang === "ru" ? "Этапы" : "Stages"}
      </button>

      <button onclick={() => onNavigate("raid-puzzles")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'raid-puzzles' ? 'bg-purple-500/10 text-purple-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Puzzle size={15} class={currentView === "raid-puzzles" ? "text-purple-400" : "text-zinc-500"} />
        {lang === "ru" ? "Головоломки" : "Puzzles"}
      </button>

      <button onclick={() => onNavigate("raid-validate")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'raid-validate' ? 'bg-purple-500/10 text-purple-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Zap size={15} class={currentView === "raid-validate" ? "text-purple-400" : "text-zinc-500"} />
        {lang === "ru" ? "Валидация" : "Validate"}
      </button>

      <!-- Shared tools -->
      <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mt-4 mb-2 px-2">{lang === "ru" ? "Общее" : "Shared"}</div>

      <button onclick={() => onNavigate("localization")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'localization' ? 'bg-purple-500/10 text-purple-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Languages size={15} class={currentView === "localization" ? "text-purple-400" : "text-zinc-500"} />
        {t("nav.localization", lang)}
      </button>

      <button onclick={() => onNavigate("patchnotes")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'patchnotes' ? 'bg-purple-500/10 text-purple-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <GitBranch size={15} class={currentView === "patchnotes" ? "text-purple-400" : "text-zinc-500"} />
        {lang === "ru" ? "Патчноуты" : "Patch Notes"}
      </button>
    {/if}
  </nav>
</aside>
