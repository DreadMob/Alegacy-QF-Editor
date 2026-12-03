<script lang="ts">
  import { version } from "../../package.json";
  import { Home, Sword, Skull, ScrollText, Package, FolderOpen, Target, Users, Languages, Settings, GitBranch, Plus, Shield, Zap, Map, Trophy, Store, Globe, Monitor, Hexagon, Swords, BookOpen, Ticket, HelpCircle, Shuffle, TrendingUp, Lock, Star, ChevronRight, Flame, SlidersHorizontal, Layers } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";

  type View = "welcome" | "guide" | "items" | "bosses" | "quests" | "npcs" | "localization" | "patchnotes" | "achievements" | "shops" | "private-shops" | "reroll" | "promo" | "quiz" | "world-events" | "interface" | "names-icons" | "settings" | "chaos-arena" | "runes" | "seasonpass" | "modifiers" | "encounters" | "regions" | "progression" | "altars" | "runes-config" | "config-sets";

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
    amber: "bg-amber-500/[0.08] text-amber-200",
    emerald: "bg-emerald-500/[0.08] text-emerald-200",
    yellow: "bg-yellow-500/[0.08] text-yellow-200",
    purple: "bg-purple-500/[0.08] text-purple-200",
  };
  const ACCENT_TEXT: Record<Accent, string> = { amber: "text-amber-400", emerald: "text-emerald-400", yellow: "text-yellow-400", purple: "text-purple-400" };
  const ACCENT_BAR: Record<Accent, string> = { amber: "bg-amber-500", emerald: "bg-emerald-400", yellow: "bg-yellow-400", purple: "bg-purple-400" };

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

<aside class="w-60 bg-zinc-950 border-r border-zinc-800/80 flex flex-col z-10">
  <!-- Logo -->
  <div class="h-12 flex items-center px-4 border-b border-zinc-800/80">
    <div class="flex items-center gap-2.5 min-w-0">
      <img src="/logo.png" alt="AQF" class="w-7 h-7 rounded ring-1 ring-amber-500/25" />
      <div class="flex flex-col leading-none min-w-0">
        <span class="font-display font-semibold text-[13px] text-zinc-100 tracking-[0.08em]">Alegacy</span>
        <span class="text-[9px] text-zinc-500 uppercase tracking-[0.2em] mt-1">Quest Editor</span>
      </div>
      <span class="text-[9px] font-mono text-amber-500/70 border border-amber-500/20 px-1.5 py-px rounded-sm ml-1 self-start mt-0.5">{version}</span>
    </div>
  </div>

  <!-- Quest Packs -->
  <div class="px-3 pt-3 pb-3 border-b border-zinc-800/80">
      <div class="flex items-center gap-2 text-[10px] font-semibold text-zinc-500 uppercase tracking-[0.14em] mb-2 px-1">{t("packs.label", lang)}<span class="flex-1 h-px bg-zinc-800/80"></span></div>
      {#if questPacks.length > 0}
        <div class="space-y-px max-h-40 overflow-y-auto">
          {#each questPacks as pack}
            <button
              data-tour="pack-list"
              onclick={() => onSelectPack(pack)}
              class="relative w-full flex items-center gap-2 px-2.5 py-1.5 rounded text-xs transition-colors {activePack === pack ? 'bg-amber-500/[0.08] text-amber-200' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'}"
            >
              {#if activePack === pack}<span class="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full bg-amber-500"></span>{/if}
              <Package size={13} class={activePack === pack ? "text-amber-400" : "text-zinc-600"} />
              <span class="truncate font-medium">{pack}</span>
            </button>
          {/each}
        </div>
        {#if onCreatePack}
          <button
            data-tour="create-pack"
            onclick={onCreatePack}
            class="w-full flex items-center gap-2 mt-1.5 hover:bg-zinc-900 border border-dashed border-zinc-800 hover:border-amber-500/30 rounded px-2.5 py-1.5 text-xs text-zinc-500 hover:text-amber-200 transition-colors"
          >
            <Plus size={12} />
            <span>{t("create.questPack", lang)}</span>
          </button>
        {/if}
      {:else}
        <button
          onclick={onSelectFolder}
          class="w-full flex items-center gap-2 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 hover:border-amber-500/30 rounded px-3 py-2 text-xs text-zinc-300 transition-colors"
        >
          <FolderOpen size={13} class="text-amber-500/80" />
          <span>{t("packs.selectMod", lang)}</span>
        </button>
        {#if onCreatePack}
          <button
            data-tour="create-pack"
            onclick={onCreatePack}
            class="w-full flex items-center gap-2 mt-1.5 hover:bg-zinc-900 border border-dashed border-zinc-800 hover:border-amber-500/30 rounded px-2.5 py-1.5 text-xs text-zinc-500 hover:text-amber-200 transition-colors"
          >
            <Plus size={12} />
            <span>{t("create.questPack", lang)}</span>
          </button>
        {/if}
      {/if}
  </div>

  <!-- Navigation -->
  <nav class="flex-1 px-3 py-3 space-y-px overflow-y-auto">
    {#each NAV_GROUPS as group, gi}
      <button
        onclick={() => toggleGroup(group.key)}
        class="group w-full flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] px-1 {gi === 0 ? 'mb-1.5' : 'mt-5 mb-1.5'} {group.experimental ? 'text-zinc-600' : 'text-zinc-500'} hover:text-zinc-300 transition-colors"
      >
        <ChevronRight size={10} class="shrink-0 transition-transform {isCollapsed(group) ? '' : 'rotate-90'}" />
        {t(group.key, lang)}
        <span class="flex-1 h-px bg-zinc-800/80 ml-1"></span>
      </button>
      {#if !isCollapsed(group)}
        {#each group.items as item}
          {@const active = currentView === item.view}
          {@const accent = item.accent ?? "amber"}
          <button
            data-tour={item.tour}
            onclick={() => onNavigate(item.view)}
            class="relative w-full flex items-center gap-3 px-3 py-[7px] rounded text-[13px] font-medium transition-colors {active ? ACCENT_BG[accent] : group.experimental ? 'text-zinc-500 hover:bg-zinc-900 hover:text-zinc-300' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-100'}"
          >
            {#if active}<span class="absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full {ACCENT_BAR[accent]}"></span>{/if}
            <item.icon size={15} strokeWidth={1.75} class={active ? ACCENT_TEXT[accent] : group.experimental ? "text-zinc-600" : "text-zinc-500"} />
            {item.label ? item.label(lang) : t(item.labelKey!, lang)}
            {#if group.experimental}
              <span class="ml-auto text-[9px] border border-zinc-800 text-zinc-500 px-1.5 py-px rounded-sm">{t("sidebar.experimental", lang)}</span>
            {/if}
          </button>
        {/each}
      {/if}
    {/each}
  </nav>
</aside>
