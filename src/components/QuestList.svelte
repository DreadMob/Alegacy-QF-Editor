<script lang="ts">
  // Quest list grouped by category (QuestEditor left panel).
  import { Search, Layers } from "@lucide/svelte";
  import { t, type Lang } from "../lib/i18n";

  type QuestEntry = { path: string; data: { id: string; stages?: unknown[]; [key: string]: any }; category: string };

  interface Props {
    quests: QuestEntry[];
    filteredQuests: QuestEntry[];
    categories: string[];
    selectedQuest: number;
    unsavedChanges: Set<string>;
    filter: string;
    lang: Lang;
    getQuestTitle: (questId: string) => string;
    /** index into `quests` */
    onSelect: (idx: number) => void;
  }

  let { quests, filteredQuests, categories, selectedQuest, unsavedChanges, filter = $bindable(), lang, getQuestTitle, onSelect }: Props = $props();
</script>

<div class="w-64 border-r border-zinc-800 bg-zinc-950 flex flex-col">
  <div class="p-3 border-b border-zinc-800"><div class="relative"><Search size={13} class="absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-500" /><input type="text" placeholder={t("common.filter", lang)} bind:value={filter} class="pl-8 pr-3 py-1.5 w-full text-xs" /></div></div>
  <div class="flex-1 overflow-y-auto p-2">
    {#each categories as cat}
      <div class="mb-3">
        <div class="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider px-2 mb-1">{cat}</div>
        {#each filteredQuests.filter(q => q.category === cat) as quest}
          {@const idx = quests.indexOf(quest)}
          <button onclick={() => onSelect(idx)} class="w-full text-left px-3 py-1.5 rounded text-[11px] transition-colors {selectedQuest === idx ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200 border border-transparent'} {unsavedChanges.has(quest.path) ? '!border-emerald-500/40' : ''}">
            {#if quest.data.stages?.length && getQuestTitle(quest.data.id)}
              <div class="flex items-center gap-1.5">
                <Layers size={10} class="text-purple-400 shrink-0" />
                <div class="flex-1 min-w-0">
                  <div class="truncate text-zinc-200">{getQuestTitle(quest.data.id)}</div>
                  <div class="truncate font-mono text-[9px] text-zinc-600">{quest.data.id.split(":").pop()}</div>
                </div>
              </div>
            {:else if getQuestTitle(quest.data.id)}
              <div class="flex items-center gap-1.5">
                <div class="flex-1 min-w-0">
                  <div class="truncate text-zinc-200">{getQuestTitle(quest.data.id)}</div>
                  <div class="truncate font-mono text-[9px] text-zinc-600">{quest.data.id.split(":").pop()}</div>
                </div>
              </div>
            {:else}
              <div class="flex items-center gap-1.5">
                {#if quest.data.stages?.length}<Layers size={10} class="text-purple-400 shrink-0" />{/if}
                <span class="truncate font-mono">{quest.data.id.split(":").pop()}</span>
              </div>
            {/if}
          </button>
        {/each}
      </div>
    {/each}
  </div>
</div>
