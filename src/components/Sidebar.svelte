<script lang="ts">
  import { Home, Sword, Skull, ScrollText, Package, FolderOpen, Target, Gem, Users, Flame, Star, Languages, Settings, GitBranch, Plus, BookOpen, Shield, Puzzle, Zap, Map, Trophy, Store, Globe, TrendingUp, Monitor } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";

  type View = "welcome" | "items" | "bosses" | "quests" | "bosshunt" | "quality" | "npcs" | "trials" | "reputation" | "localization" | "journal" | "configs" | "patchnotes" | "raids" | "raid-stages" | "raid-puzzles" | "raid-validate" | "achievements" | "shops" | "world-events" | "progression" | "display";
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
      <span class="text-[10px] font-mono bg-zinc-800 text-zinc-500 px-1.5 py-0.5 rounded ml-1">0.5</span>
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

      <button onclick={() => onNavigate("bosshunt")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'bosshunt' ? 'bg-blue-500/10 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Target size={15} class={currentView === "bosshunt" ? "text-blue-400" : "text-zinc-500"} />
        {t("nav.bosshunt", lang)}
      </button>

      <button onclick={() => onNavigate("npcs")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'npcs' ? 'bg-blue-500/10 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Users size={15} class={currentView === "npcs" ? "text-blue-400" : "text-zinc-500"} />
        NPCs
      </button>

      <button onclick={() => onNavigate("shops")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'shops' ? 'bg-blue-500/10 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Store size={15} class={currentView === "shops" ? "text-blue-400" : "text-zinc-500"} />
        {lang === "ru" ? "Магазины" : "Shops"}
      </button>

      <!-- Progression -->
      <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mt-4 mb-2 px-2">{lang === "ru" ? "Прогрессия" : "Progression"}</div>

      <button onclick={() => onNavigate("reputation")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'reputation' ? 'bg-blue-500/10 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Star size={15} class={currentView === "reputation" ? "text-blue-400" : "text-zinc-500"} />
        {t("nav.reputation", lang)}
      </button>

      <button onclick={() => onNavigate("progression")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'progression' ? 'bg-blue-500/10 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <TrendingUp size={15} class={currentView === "progression" ? "text-blue-400" : "text-zinc-500"} />
        {lang === "ru" ? "Прогрессия" : "Progression"}
      </button>

      <button onclick={() => onNavigate("achievements")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'achievements' ? 'bg-blue-500/10 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Trophy size={15} class={currentView === "achievements" ? "text-blue-400" : "text-zinc-500"} />
        {lang === "ru" ? "Достижения" : "Achievements"}
      </button>

      <button onclick={() => onNavigate("quality")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'quality' ? 'bg-blue-500/10 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Gem size={15} class={currentView === "quality" ? "text-blue-400" : "text-zinc-500"} />
        {t("nav.quality", lang)}
      </button>

      <!-- World -->
      <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mt-4 mb-2 px-2">{lang === "ru" ? "Мир" : "World"}</div>

      <button onclick={() => onNavigate("world-events")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'world-events' ? 'bg-blue-500/10 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Globe size={15} class={currentView === "world-events" ? "text-blue-400" : "text-zinc-500"} />
        {lang === "ru" ? "События мира" : "World Events"}
      </button>

      <button onclick={() => onNavigate("trials")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'trials' ? 'bg-blue-500/10 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Flame size={15} class={currentView === "trials" ? "text-blue-400" : "text-zinc-500"} />
        {t("nav.trials", lang)}
      </button>

      <!-- Tools -->
      <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mt-4 mb-2 px-2">{lang === "ru" ? "Инструменты" : "Tools"}</div>

      <button onclick={() => onNavigate("localization")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'localization' ? 'bg-blue-500/10 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Languages size={15} class={currentView === "localization" ? "text-blue-400" : "text-zinc-500"} />
        {t("nav.localization", lang)}
      </button>

      <button onclick={() => onNavigate("journal")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'journal' ? 'bg-blue-500/10 text-blue-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <BookOpen size={15} class={currentView === "journal" ? "text-blue-400" : "text-zinc-500"} />
        {lang === "ru" ? "Журнал" : "Journal"}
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
