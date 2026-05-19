<script lang="ts">
  import { FileCode2, Skull, ScrollText, Sword, Info, Target, BarChart3, TrendingUp } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";
  import { api } from "../lib/fileService";
  import { ATTRIBUTE_NAMES } from "../lib/types";

  interface Props { modPath: string; lang: Lang; onSelectFolder: () => void; }
  let { modPath, lang, onSelectFolder }: Props = $props();

  interface Stats {
    item_count: number; boss_count: number; quest_count: number; boss_hunt_count: number;
    boss_hp_values: number[]; quests_by_category: Record<string, number>;
    items_by_folder: Record<string, number>; attribute_usage: Record<string, number>;
    attribute_ranges: Record<string, [number, number, number]>;
  }

  let stats = $state<Stats | null>(null);
  let loadingStats = $state(false);

  async function loadStats(path: string) {
    loadingStats = true;
    try {
      stats = await api.loadAnalytics(path);
    } catch { stats = null; }
    loadingStats = false;
  }

  function getAttrName(attr: string): string {
    const entry = ATTRIBUTE_NAMES[attr];
    if (!entry) return attr;
    return entry[lang] || entry["en"] || attr;
  }

  function barWidth(value: number, max: number): number {
    return max > 0 ? Math.max(2, (value / max) * 100) : 0;
  }

  $effect(() => { if (modPath) loadStats(modPath); });
</script>

<div class="h-full overflow-y-auto p-8">
  <div class="max-w-6xl mx-auto space-y-8">
    <!-- Header -->
    <div class="flex items-center gap-4">
      <img src="/logo.png" alt="AQF" class="w-12 h-12 rounded-lg" />
      <div>
        <h1 class="text-2xl font-semibold text-zinc-100 tracking-tight">{t("welcome.title", lang)}</h1>
        <p class="text-sm text-zinc-400">{t("welcome.subtitle", lang)}</p>
      </div>
    </div>

    {#if !modPath}
      <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-6 text-center">
        <p class="text-zinc-400 text-sm mb-4">{t("welcome.selectPrompt", lang)}</p>
        <button onclick={onSelectFolder} class="bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 px-4 py-2 rounded-md text-sm font-medium transition-colors border border-blue-500/30">{t("app.selectFolder", lang)}</button>
      </div>
    {:else if loadingStats}
      <div class="text-zinc-500 text-sm">Loading analytics...</div>
    {:else if stats}
      <!-- Stats Cards -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
          <div class="flex items-center gap-3"><Sword size={18} class="text-blue-400" /><div><div class="text-2xl font-bold text-zinc-100">{stats.item_count}</div><div class="text-[11px] text-zinc-500">{t("welcome.itemConfigs", lang)}</div></div></div>
        </div>
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
          <div class="flex items-center gap-3"><Skull size={18} class="text-red-400" /><div><div class="text-2xl font-bold text-zinc-100">{stats.boss_count}</div><div class="text-[11px] text-zinc-500">{t("welcome.bossConfigs", lang)}</div></div></div>
        </div>
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
          <div class="flex items-center gap-3"><ScrollText size={18} class="text-emerald-400" /><div><div class="text-2xl font-bold text-zinc-100">{stats.quest_count}</div><div class="text-[11px] text-zinc-500">{t("welcome.activeQuests", lang)}</div></div></div>
        </div>
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
          <div class="flex items-center gap-3"><Target size={18} class="text-amber-400" /><div><div class="text-2xl font-bold text-zinc-100">{stats.boss_hunt_count}</div><div class="text-[11px] text-zinc-500">Boss Hunts</div></div></div>
        </div>
      </div>

      <!-- Charts Row -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <!-- Boss HP Distribution -->
        {#if stats.boss_hp_values.length > 0}
          <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
            <div class="flex items-center gap-2 mb-4">
              <BarChart3 size={16} class="text-red-400" />
              <h3 class="text-sm font-semibold text-zinc-200">{lang === "ru" ? "Распределение HP боссов" : "Boss HP Distribution"}</h3>
            </div>
            <div class="flex items-end gap-1 h-32">
              {#each stats.boss_hp_values as hp, i}
                <div class="flex-1 flex flex-col items-center justify-end h-full">
                  <div class="w-full bg-gradient-to-t from-red-500/60 to-red-400/30 rounded-t" style="height: {barWidth(hp, Math.max(...stats.boss_hp_values))}%"></div>
                </div>
              {/each}
            </div>
            <div class="flex justify-between text-[10px] text-zinc-500 mt-2">
              <span>Min: {Math.min(...stats.boss_hp_values)}</span>
              <span>Avg: {Math.round((stats.boss_hp_values.reduce((a,b)=>a+b,0)/stats.boss_hp_values.length))}</span>
              <span>Max: {Math.max(...stats.boss_hp_values)}</span>
            </div>
          </div>
        {/if}

        <!-- Quests by Category -->
        {#if Object.keys(stats.quest_countByCategory).length > 0}
          <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
            <div class="flex items-center gap-2 mb-4">
              <ScrollText size={16} class="text-emerald-400" />
              <h3 class="text-sm font-semibold text-zinc-200">{lang === "ru" ? "Квесты по категориям" : "Quests by Category"}</h3>
            </div>
            <div class="space-y-2">
              {#each Object.entries(stats.quest_countByCategory).sort((a, b) => b[1] - a[1]) as [cat, count]}
                {@const maxCount = Math.max(...Object.values(stats.quest_countByCategory))}
                <div class="flex items-center gap-3">
                  <span class="text-xs text-zinc-400 w-24 truncate font-mono">{cat}</span>
                  <div class="flex-1 h-5 bg-zinc-800 rounded overflow-hidden">
                    <div class="h-full bg-emerald-500/40 rounded" style="width: {barWidth(count, maxCount)}%"></div>
                  </div>
                  <span class="text-xs text-zinc-500 w-8 text-right">{count}</span>
                </div>
              {/each}
            </div>
          </div>
        {/if}
      </div>

      <!-- Attribute Balance Analysis -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <!-- Top Attributes -->
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
          <div class="flex items-center gap-2 mb-4">
            <TrendingUp size={16} class="text-blue-400" />
            <h3 class="text-sm font-semibold text-zinc-200">{lang === "ru" ? "Популярность атрибутов" : "Attribute Usage"}</h3>
          </div>
          <div class="space-y-2">
            {#each Object.entries(stats.attribute_usage).sort((a,b)=>b[1]-a[1]).slice(0,10) as [attr, count]}
              {@const maxCount = Object.entries(stats.attribute_usage).sort((a,b)=>b[1]-a[1]).slice(0,10)[0]?.[1] || 1}
              <div class="flex items-center gap-3">
                <span class="text-xs text-zinc-400 w-32 truncate">{getAttrName(attr)}</span>
                <div class="flex-1 h-4 bg-zinc-800 rounded overflow-hidden">
                  <div class="h-full bg-blue-500/40 rounded" style="width: {barWidth(count, maxCount)}%"></div>
                </div>
                <span class="text-[10px] text-zinc-500 w-6 text-right">{count}</span>
              </div>
            {/each}
          </div>
        </div>

        <!-- Attribute Ranges (Balance View) -->
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
          <div class="flex items-center gap-2 mb-4">
            <BarChart3 size={16} class="text-amber-400" />
            <h3 class="text-sm font-semibold text-zinc-200">{lang === "ru" ? "Диапазоны атрибутов (баланс)" : "Attribute Ranges (Balance)"}</h3>
          </div>
          <div class="space-y-2.5 max-h-64 overflow-y-auto">
            {#each Object.entries(stats.attribute_ranges).sort((a, b) => (stats.attribute_usage[b[0]]||0) - (stats.attribute_usage[a[0]]||0)).slice(0, 12) as [attr, range]}
              <div class="flex items-center gap-2">
                <span class="text-[10px] text-zinc-400 w-28 truncate">{getAttrName(attr)}</span>
                <div class="flex-1 relative h-3 bg-zinc-800 rounded">
                  <div class="absolute top-0 h-full bg-amber-500/30 rounded" style="left: {Math.max(0, (range[0] / Math.max(Math.abs(range[0]), Math.abs(range[1]), 1)) * 50 + 50)}%; width: {Math.min(100, ((range[1] - range[0] || 1) / Math.max(Math.abs(range[0]), Math.abs(range[1]), 1)) * 50)}%"></div>
                  <div class="absolute top-0 h-full w-0.5 bg-amber-400" style="left: {Math.max(0, Math.min(100, (range[2] / Math.max(Math.abs(range[0]), Math.abs(range[1]), 1)) * 50 + 50))}%"></div>
                </div>
                <span class="text-[9px] text-zinc-600 w-20 text-right font-mono">{range[0].toFixed(2)}..{range[1].toFixed(2)}</span>
              </div>
            {/each}
          </div>
        </div>
      </div>

      <!-- Items by Folder -->
      {#if Object.keys(stats.item_countByFolder).length > 1}
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
          <div class="flex items-center gap-2 mb-4">
            <Sword size={16} class="text-blue-400" />
            <h3 class="text-sm font-semibold text-zinc-200">{lang === "ru" ? "Предметы по группам" : "Items by Group"}</h3>
          </div>
          <div class="flex items-end gap-4 h-24">
            {#each Object.entries(stats.item_countByFolder) as [folder, count]}
              {@const maxCount = Math.max(...Object.values(stats.item_countByFolder))}
              <div class="flex-1 flex flex-col items-center">
                <div class="w-full bg-blue-500/40 rounded-t" style="height: {barWidth(count, maxCount)}%"></div>
                <span class="text-[10px] text-zinc-500 mt-1 truncate w-full text-center">{folder}</span>
                <span class="text-[10px] text-zinc-600">{count}</span>
              </div>
            {/each}
          </div>
        </div>
      {/if}

      <!-- Tips -->
      <div class="border border-zinc-800 bg-zinc-900/30 rounded-lg p-5">
        <div class="flex items-center gap-2 mb-3"><Info size={16} class="text-zinc-400" /><h3 class="text-sm font-medium text-zinc-200">{t("welcome.tips", lang)}</h3></div>
        <ul class="space-y-1.5">
          <li class="flex items-start gap-2 text-sm text-zinc-400"><span class="text-zinc-600 mt-0.5">•</span><span>{t("welcome.tip1", lang)}</span></li>
          <li class="flex items-start gap-2 text-sm text-zinc-400"><span class="text-zinc-600 mt-0.5">•</span><span>{t("welcome.tip2", lang)}</span></li>
          <li class="flex items-start gap-2 text-sm text-zinc-400"><span class="text-zinc-600 mt-0.5">•</span><span>{t("welcome.tip3", lang)}</span></li>
        </ul>
      </div>
    {/if}
  </div>
</div>
