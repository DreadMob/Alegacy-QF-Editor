<script lang="ts">
  import { Home, Sword, Skull, ScrollText, Package, FolderOpen, Target, Users, Languages, Settings, GitBranch, Plus, Shield, Zap, Map, Trophy, Store, Globe, Monitor, Hexagon, Swords, BookOpen, Ticket, HelpCircle, Shuffle, TrendingUp, Lock, Star } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";

  type View = "welcome" | "guide" | "items" | "bosses" | "quests" | "npcs" | "localization" | "patchnotes" | "achievements" | "shops" | "private-shops" | "reroll" | "promo" | "quiz" | "world-events" | "interface" | "names-icons" | "display" | "settings" | "chaos-arena" | "runes" | "seasonpass" | "modifiers" | "encounters" | "regions" | "progression" | "validate";

  interface Props {
    currentView: View;
    modPath: string;
    questPacks: string[];
    activePack: string;
    lang: Lang;
    onNavigate: (view: View) => void;
    onSelectFolder: () => void;
    onSelectPack: (pack: string) => void;
    onCreatePack?: () => void;
  }

  let { currentView, modPath, questPacks, activePack, lang, onNavigate, onSelectFolder, onSelectPack, onCreatePack }: Props = $props();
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

  <!-- Quest Packs -->
  <div class="p-3 border-b border-zinc-800">
      <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mb-2 px-1">{t("packs.label", lang)}</div>
      {#if questPacks.length > 0}
        <div class="space-y-0.5 max-h-40 overflow-y-auto">
          {#each questPacks as pack}
            <button
              data-tour="pack-list"
              onclick={() => onSelectPack(pack)}
              class="w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-xs transition-colors {activePack === pack ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'}"
            >
              <Package size={13} class={activePack === pack ? "text-amber-400" : "text-zinc-600"} />
              <span class="truncate font-medium">{pack}</span>
            </button>
          {/each}
        </div>
        {#if onCreatePack}
          <button
            data-tour="create-pack"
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
  </div>

  <!-- Navigation -->
  <nav class="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
      <!-- Core -->
      <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mb-2 px-2">{t("sidebar.core", lang)}</div>

      <button data-tour="nav-welcome" onclick={() => onNavigate("welcome")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'welcome' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Home size={15} class={currentView === "welcome" ? "text-amber-400" : "text-zinc-500"} />
        {t("nav.home", lang)}
      </button>

      <button data-tour="nav-guide" onclick={() => onNavigate("guide")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'guide' ? 'bg-emerald-500/10 text-emerald-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <BookOpen size={15} class={currentView === "guide" ? "text-emerald-400" : "text-zinc-500"} />
        {t("nav.guide", lang)}
      </button>

      <button data-tour="nav-quests" onclick={() => onNavigate("quests")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'quests' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <ScrollText size={15} class={currentView === "quests" ? "text-amber-400" : "text-zinc-500"} />
        {t("nav.quests", lang)}
      </button>

      <button data-tour="nav-items" onclick={() => onNavigate("items")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'items' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Sword size={15} class={currentView === "items" ? "text-amber-400" : "text-zinc-500"} />
        {t("nav.items", lang)}
      </button>

      <button data-tour="nav-bosses" onclick={() => onNavigate("bosses")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'bosses' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Skull size={15} class={currentView === "bosses" ? "text-amber-400" : "text-zinc-500"} />
        {t("nav.bosses", lang)}
      </button>

      <button data-tour="nav-npcs" onclick={() => onNavigate("npcs")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'npcs' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Users size={15} class={currentView === "npcs" ? "text-amber-400" : "text-zinc-500"} />
        NPCs
      </button>

      <!-- Economy -->
      <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mt-4 mb-2 px-2">{t("sidebar.economy", lang)}</div>

      <button data-tour="nav-shops" onclick={() => onNavigate("shops")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'shops' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Store size={15} class={currentView === "shops" ? "text-amber-400" : "text-zinc-500"} />
        {t("shops.shops", lang)}
      </button>

      <button data-tour="nav-private-shops" onclick={() => onNavigate("private-shops")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'private-shops' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Lock size={15} class={currentView === "private-shops" ? "text-amber-400" : "text-zinc-500"} />
        {t("shops.private", lang)}
      </button>

      <button data-tour="nav-reroll" onclick={() => onNavigate("reroll")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'reroll' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Shuffle size={15} class={currentView === "reroll" ? "text-amber-400" : "text-zinc-500"} />
        {t("sidebar.reroll", lang)}
      </button>

      <!-- Content -->
      <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mt-4 mb-2 px-2">{t("sidebar.content", lang)}</div>

      <button data-tour="nav-achievements" onclick={() => onNavigate("achievements")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'achievements' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Trophy size={15} class={currentView === "achievements" ? "text-amber-400" : "text-zinc-500"} />
        {t("achievements.achievements", lang)}
      </button>

      <button data-tour="nav-promo" onclick={() => onNavigate("promo")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'promo' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Ticket size={15} class={currentView === "promo" ? "text-amber-400" : "text-zinc-500"} />
        {t("sidebar.promo", lang)}
      </button>

      <button data-tour="nav-quiz" onclick={() => onNavigate("quiz")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'quiz' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <HelpCircle size={15} class={currentView === "quiz" ? "text-amber-400" : "text-zinc-500"} />
        {t("sidebar.quiz", lang)}
      </button>

      <!-- Tools -->
      <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mt-4 mb-2 px-2">{t("sidebar.tools", lang)}</div>

      <button data-tour="nav-localization" onclick={() => onNavigate("localization")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'localization' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Languages size={15} class={currentView === "localization" ? "text-amber-400" : "text-zinc-500"} />
        {t("nav.localization", lang)}
      </button>

      <button data-tour="nav-interface" onclick={() => onNavigate("interface")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'interface' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Monitor size={15} class={currentView === "interface" ? "text-amber-400" : "text-zinc-500"} />
        {t("sidebar.interface", lang)}
      </button>

      <button data-tour="nav-names-icons" onclick={() => onNavigate("names-icons")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'names-icons' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Star size={15} class={currentView === "names-icons" ? "text-amber-400" : "text-zinc-500"} />
        {t("sidebar.namesIcons", lang)}
      </button>

      <button data-tour="nav-regions" onclick={() => onNavigate("regions")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'regions' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Map size={15} class={currentView === "regions" ? "text-amber-400" : "text-zinc-500"} />
        {t("sidebar.regions", lang)}
      </button>

      <button data-tour="nav-progression" onclick={() => onNavigate("progression")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'progression' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <TrendingUp size={15} class={currentView === "progression" ? "text-amber-400" : "text-zinc-500"} />
        {t("miscconfigs.progress", lang)}
      </button>

      <button data-tour="nav-patchnotes" onclick={() => onNavigate("patchnotes")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'patchnotes' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <GitBranch size={15} class={currentView === "patchnotes" ? "text-amber-400" : "text-zinc-500"} />
        {t("patchnotes.patchNotes", lang)}
      </button>

      <!-- Experiments — systems under development; editable but de-prioritized -->
      <div class="text-[10px] font-semibold text-zinc-600 uppercase tracking-wider mt-4 mb-2 px-2">{t("sidebar.experiments", lang)}</div>

      <button data-tour="nav-modifiers" onclick={() => onNavigate("modifiers")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'modifiers' ? 'bg-yellow-500/10 text-yellow-400' : 'text-zinc-500 hover:bg-zinc-800/50 hover:text-zinc-300'}">
        <Zap size={15} class={currentView === "modifiers" ? "text-yellow-400" : "text-zinc-600"} />
        {t("progression.modifiers", lang)}
        <span class="ml-auto text-[9px] bg-zinc-800 text-zinc-500 px-1.5 py-0.5 rounded">{t("sidebar.experimental", lang)}</span>
      </button>

      <button data-tour="nav-encounters" onclick={() => onNavigate("encounters")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'encounters' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-500 hover:bg-zinc-800/50 hover:text-zinc-300'}">
        <Map size={15} class={currentView === "encounters" ? "text-amber-400" : "text-zinc-600"} />
        {t("encounter.encounters", lang)}
        <span class="ml-auto text-[9px] bg-zinc-800 text-zinc-500 px-1.5 py-0.5 rounded">{t("sidebar.experimental", lang)}</span>
      </button>

      <button data-tour="nav-runes" onclick={() => onNavigate("runes")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'runes' ? 'bg-purple-500/10 text-purple-400' : 'text-zinc-500 hover:bg-zinc-800/50 hover:text-zinc-300'}">
        <Hexagon size={15} class={currentView === "runes" ? "text-purple-400" : "text-zinc-600"} />
        {t("sidebar.runes", lang)}
        <span class="ml-auto text-[9px] bg-zinc-800 text-zinc-500 px-1.5 py-0.5 rounded">{t("sidebar.experimental", lang)}</span>
      </button>

      <button data-tour="nav-chaos-arena" onclick={() => onNavigate("chaos-arena")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'chaos-arena' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-500 hover:bg-zinc-800/50 hover:text-zinc-300'}">
        <Swords size={15} class={currentView === "chaos-arena" ? "text-amber-400" : "text-zinc-600"} />
        {t("sidebar.chaosArena", lang)}
        <span class="ml-auto text-[9px] bg-zinc-800 text-zinc-500 px-1.5 py-0.5 rounded">{t("sidebar.experimental", lang)}</span>
      </button>

      <button data-tour="nav-seasonpass" onclick={() => onNavigate("seasonpass")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'seasonpass' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-500 hover:bg-zinc-800/50 hover:text-zinc-300'}">
        <Trophy size={15} class={currentView === "seasonpass" ? "text-amber-400" : "text-zinc-600"} />
        {t("seasonpass.seasonPass", lang)}
        <span class="ml-auto text-[9px] bg-zinc-800 text-zinc-500 px-1.5 py-0.5 rounded">{t("sidebar.experimental", lang)}</span>
      </button>

      <button data-tour="nav-world-events" onclick={() => onNavigate("world-events")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'world-events' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-500 hover:bg-zinc-800/50 hover:text-zinc-300'}">
        <Globe size={15} class={currentView === "world-events" ? "text-amber-400" : "text-zinc-600"} />
        {t("sidebar.worldEvents", lang)}
        <span class="ml-auto text-[9px] bg-zinc-800 text-zinc-500 px-1.5 py-0.5 rounded">{t("sidebar.experimental", lang)}</span>
      </button>

  </nav>
</aside>
