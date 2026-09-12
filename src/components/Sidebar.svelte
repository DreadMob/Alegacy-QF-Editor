<script lang="ts">
  import { Home, Sword, Skull, ScrollText, Package, FolderOpen, Target, Users, Languages, Settings, GitBranch, Plus, Shield, Zap, Map, Trophy, Store, Globe, Monitor, Hexagon, Swords } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";

  type View = "welcome" | "items" | "bosses" | "quests" | "npcs" | "localization" | "configs" | "patchnotes" | "achievements" | "shops" | "world-events" | "display" | "settings" | "chaos-arena" | "runes" | "seasonpass" | "modifiers" | "encounters" | "validate";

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

      <button onclick={() => onNavigate("welcome")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'welcome' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Home size={15} class={currentView === "welcome" ? "text-amber-400" : "text-zinc-500"} />
        {t("nav.home", lang)}
      </button>

      <button onclick={() => onNavigate("quests")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'quests' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <ScrollText size={15} class={currentView === "quests" ? "text-amber-400" : "text-zinc-500"} />
        {t("nav.quests", lang)}
      </button>

      <button onclick={() => onNavigate("items")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'items' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Sword size={15} class={currentView === "items" ? "text-amber-400" : "text-zinc-500"} />
        {t("nav.items", lang)}
      </button>

      <button onclick={() => onNavigate("bosses")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'bosses' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Skull size={15} class={currentView === "bosses" ? "text-amber-400" : "text-zinc-500"} />
        {t("nav.bosses", lang)}
      </button>

      <button onclick={() => onNavigate("npcs")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'npcs' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Users size={15} class={currentView === "npcs" ? "text-amber-400" : "text-zinc-500"} />
        NPCs
      </button>

      <!-- Systems -->
      <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mt-4 mb-2 px-2">{t("sidebar.systems", lang)}</div>

      <button onclick={() => onNavigate("shops")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'shops' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Store size={15} class={currentView === "shops" ? "text-amber-400" : "text-zinc-500"} />
        {t("shops.shopsSystems", lang)}
      </button>

      <button onclick={() => onNavigate("runes")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'runes' ? 'bg-purple-500/10 text-purple-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Hexagon size={15} class={currentView === "runes" ? "text-purple-400" : "text-zinc-500"} />
        {t("sidebar.runes", lang)}
      </button>

      <!-- Content -->
      <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mt-4 mb-2 px-2">{t("sidebar.content", lang)}</div>

      <button onclick={() => onNavigate("achievements")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'achievements' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Trophy size={15} class={currentView === "achievements" ? "text-amber-400" : "text-zinc-500"} />
        {t("achievements.achievements", lang)}
      </button>

      <button onclick={() => onNavigate("modifiers")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'modifiers' ? 'bg-yellow-500/10 text-yellow-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Zap size={15} class={currentView === "modifiers" ? "text-yellow-400" : "text-zinc-500"} />
        {t("progression.modifiers", lang)}
      </button>

      <button onclick={() => onNavigate("encounters")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'encounters' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Map size={15} class={currentView === "encounters" ? "text-amber-400" : "text-zinc-500"} />
        {t("encounter.encounters", lang)}
      </button>

      <!-- Tools -->
      <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mt-4 mb-2 px-2">{t("sidebar.tools", lang)}</div>

      <button onclick={() => onNavigate("localization")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'localization' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Languages size={15} class={currentView === "localization" ? "text-amber-400" : "text-zinc-500"} />
        {t("nav.localization", lang)}
      </button>

      <button onclick={() => onNavigate("display")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'display' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Monitor size={15} class={currentView === "display" ? "text-amber-400" : "text-zinc-500"} />
        {t("display.display", lang)}
      </button>

      <button onclick={() => onNavigate("validate")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'validate' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Shield size={15} class={currentView === "validate" ? "text-amber-400" : "text-zinc-500"} />
        {t("sidebar.validate", lang)}
      </button>

      <button onclick={() => onNavigate("configs")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'configs' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <Settings size={15} class={currentView === "configs" ? "text-amber-400" : "text-zinc-500"} />
        {t("sidebar.utils", lang)}
      </button>

      <button onclick={() => onNavigate("patchnotes")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'patchnotes' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}">
        <GitBranch size={15} class={currentView === "patchnotes" ? "text-amber-400" : "text-zinc-500"} />
        {t("patchnotes.patchNotes", lang)}
      </button>

      <!-- Experiments — systems under development; editable but de-prioritized -->
      <div class="text-[10px] font-semibold text-zinc-600 uppercase tracking-wider mt-4 mb-2 px-2">{t("sidebar.experiments", lang)}</div>

      <button onclick={() => onNavigate("chaos-arena")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'chaos-arena' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-500 hover:bg-zinc-800/50 hover:text-zinc-300'}">
        <Swords size={15} class={currentView === "chaos-arena" ? "text-amber-400" : "text-zinc-600"} />
        {t("sidebar.chaosArena", lang)}
        <span class="ml-auto text-[9px] bg-zinc-800 text-zinc-500 px-1.5 py-0.5 rounded">{t("sidebar.experimental", lang)}</span>
      </button>

      <button onclick={() => onNavigate("seasonpass")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'seasonpass' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-500 hover:bg-zinc-800/50 hover:text-zinc-300'}">
        <Trophy size={15} class={currentView === "seasonpass" ? "text-amber-400" : "text-zinc-600"} />
        {t("seasonpass.seasonPass", lang)}
        <span class="ml-auto text-[9px] bg-zinc-800 text-zinc-500 px-1.5 py-0.5 rounded">{t("sidebar.experimental", lang)}</span>
      </button>

      <button onclick={() => onNavigate("world-events")} class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {currentView === 'world-events' ? 'bg-amber-500/10 text-amber-400' : 'text-zinc-500 hover:bg-zinc-800/50 hover:text-zinc-300'}">
        <Globe size={15} class={currentView === "world-events" ? "text-amber-400" : "text-zinc-600"} />
        {t("sidebar.worldEvents", lang)}
        <span class="ml-auto text-[9px] bg-zinc-800 text-zinc-500 px-1.5 py-0.5 rounded">{t("sidebar.experimental", lang)}</span>
      </button>

  </nav>
</aside>
