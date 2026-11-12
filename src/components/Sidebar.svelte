<script lang="ts">
  import { Home, Sword, Skull, ScrollText, Package, FolderOpen, Target, Users, Languages, Settings, GitBranch, Plus, Shield, Zap, Map, Trophy, Store, Globe, Monitor, Hexagon, Swords, BookOpen, Ticket, HelpCircle, Shuffle, TrendingUp, Lock, Star, ChevronRight, Flame, SlidersHorizontal, Layers } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";

  type View = "welcome" | "guide" | "items" | "bosses" | "quests" | "npcs" | "localization" | "patchnotes" | "achievements" | "shops" | "private-shops" | "reroll" | "promo" | "quiz" | "world-events" | "interface" | "names-icons" | "display" | "settings" | "chaos-arena" | "runes" | "seasonpass" | "modifiers" | "encounters" | "regions" | "progression" | "validate" | "altars" | "runes-config" | "config-sets";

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

  type Accent = "amber" | "emerald" | "yellow" | "purple";
  const ACCENT_BG: Record<Accent, string> = {
    amber: "bg-amber-500/10 text-amber-400",
    emerald: "bg-emerald-500/10 text-emerald-400",
    yellow: "bg-yellow-500/10 text-yellow-400",
    purple: "bg-purple-500/10 text-purple-400",
  };
  const ACCENT_TEXT: Record<Accent, string> = { amber: "text-amber-400", emerald: "text-emerald-400", yellow: "text-yellow-400", purple: "text-purple-400" };

  interface NavItem { view: View; tour: string; icon: typeof Home; labelKey?: string; label?: (l: Lang) => string; accent?: Accent }
  interface NavGroup { key: string; experimental?: boolean; items: NavItem[] }

  // One list instead of a hand-copied button per view; data-tour ids stay as the guided tours expect.
  const NAV_GROUPS: NavGroup[] = [
    { key: "sidebar.core", items: [
      { view: "welcome", tour: "nav-welcome", icon: Home, labelKey: "nav.home" },
      { view: "guide", tour: "nav-guide", icon: BookOpen, labelKey: "nav.guide", accent: "emerald" },
      { view: "quests", tour: "nav-quests", icon: ScrollText, labelKey: "nav.quests" },
      { view: "items", tour: "nav-items", icon: Sword, labelKey: "nav.items" },
      { view: "bosses", tour: "nav-bosses", icon: Skull, labelKey: "nav.bosses" },
      { view: "encounters", tour: "nav-encounters", icon: Map, labelKey: "encounter.encounters" },
      { view: "npcs", tour: "nav-npcs", icon: Users, label: () => "NPCs" },
    ] },
    { key: "sidebar.economy", items: [
      { view: "shops", tour: "nav-shops", icon: Store, labelKey: "shops.shops" },
      { view: "private-shops", tour: "nav-private-shops", icon: Lock, labelKey: "shops.private" },
      { view: "reroll", tour: "nav-reroll", icon: Shuffle, labelKey: "sidebar.reroll" },
    ] },
    { key: "sidebar.content", items: [
      { view: "achievements", tour: "nav-achievements", icon: Trophy, labelKey: "achievements.achievements" },
      { view: "promo", tour: "nav-promo", icon: Ticket, labelKey: "sidebar.promo" },
      { view: "quiz", tour: "nav-quiz", icon: HelpCircle, labelKey: "sidebar.quiz" },
      { view: "altars", tour: "nav-altars", icon: Flame, labelKey: "sidebar.altars" },
    ] },
    { key: "sidebar.tools", items: [
      { view: "localization", tour: "nav-localization", icon: Languages, labelKey: "nav.localization" },
      { view: "interface", tour: "nav-interface", icon: Monitor, labelKey: "sidebar.interface" },
      { view: "names-icons", tour: "nav-names-icons", icon: Star, labelKey: "sidebar.namesIcons" },
      { view: "regions", tour: "nav-regions", icon: Map, labelKey: "sidebar.regions" },
      { view: "progression", tour: "nav-progression", icon: TrendingUp, labelKey: "miscconfigs.progress" },
      { view: "config-sets", tour: "nav-config-sets", icon: Layers, labelKey: "sidebar.configSets" },
      { view: "patchnotes", tour: "nav-patchnotes", icon: GitBranch, labelKey: "patchnotes.patchNotes" },
    ] },
    { key: "sidebar.systems", items: [
      { view: "runes", tour: "nav-runes", icon: Hexagon, labelKey: "sidebar.runes", accent: "purple" },
      { view: "runes-config", tour: "nav-runes-config", icon: SlidersHorizontal, labelKey: "sidebar.runesConfig", accent: "purple" },
      { view: "modifiers", tour: "nav-modifiers", icon: Zap, labelKey: "progression.modifiers", accent: "yellow" },
    ] },
    // Still [EXPERIMENTAL] in the framework (off by default there); collapsed by default.
    { key: "sidebar.experiments", experimental: true, items: [
      { view: "chaos-arena", tour: "nav-chaos-arena", icon: Swords, labelKey: "sidebar.chaosArena" },
      { view: "seasonpass", tour: "nav-seasonpass", icon: Trophy, labelKey: "seasonpass.seasonPass" },
      { view: "world-events", tour: "nav-world-events", icon: Globe, labelKey: "sidebar.worldEvents" },
    ] },
  ];

  const COLLAPSE_KEY = "aqf.sidebar.collapsed";
  function readCollapsed(): Record<string, boolean> {
    try { return JSON.parse(localStorage.getItem(COLLAPSE_KEY) ?? "null") ?? { "sidebar.experiments": true }; }
    catch { return { "sidebar.experiments": true }; }
  }
  let collapsed = $state<Record<string, boolean>>(readCollapsed());

  // The group holding the open view never hides it (tours and command palette jump anywhere).
  function isCollapsed(group: NavGroup): boolean {
    return !!collapsed[group.key] && !group.items.some((i) => i.view === currentView);
  }

  function toggleGroup(key: string) {
    collapsed = { ...collapsed, [key]: !collapsed[key] };
    try { localStorage.setItem(COLLAPSE_KEY, JSON.stringify(collapsed)); } catch {}
  }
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
      {/if}
  </div>

  <!-- Navigation -->
  <nav class="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto">
    {#each NAV_GROUPS as group, gi}
      <button
        onclick={() => toggleGroup(group.key)}
        class="w-full flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider px-2 {gi === 0 ? 'mb-2' : 'mt-4 mb-2'} {group.experimental ? 'text-zinc-600' : 'text-zinc-500'} hover:text-zinc-300"
      >
        <ChevronRight size={10} class="transition-transform {isCollapsed(group) ? '' : 'rotate-90'}" />
        {t(group.key, lang)}
      </button>
      {#if !isCollapsed(group)}
        {#each group.items as item}
          {@const active = currentView === item.view}
          {@const accent = item.accent ?? "amber"}
          <button
            data-tour={item.tour}
            onclick={() => onNavigate(item.view)}
            class="w-full flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors {active ? ACCENT_BG[accent] : group.experimental ? 'text-zinc-500 hover:bg-zinc-800/50 hover:text-zinc-300' : 'text-zinc-400 hover:bg-zinc-800/50 hover:text-zinc-200'}"
          >
            <item.icon size={15} class={active ? ACCENT_TEXT[accent] : group.experimental ? "text-zinc-600" : "text-zinc-500"} />
            {item.label ? item.label(lang) : t(item.labelKey!, lang)}
            {#if group.experimental}
              <span class="ml-auto text-[9px] bg-zinc-800 text-zinc-500 px-1.5 py-0.5 rounded">{t("sidebar.experimental", lang)}</span>
            {/if}
          </button>
        {/each}
      {/if}
    {/each}
  </nav>
</aside>
