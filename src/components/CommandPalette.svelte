<script lang="ts">
  import { Search, Sword, Skull, ScrollText, Target, Gem, Users, Flame, Star, Languages, ArrowRight } from "@lucide/svelte";
  import { api } from "../lib/fileService";
  import { type Lang } from "../lib/i18n";

  type View = "welcome" | "items" | "bosses" | "quests" | "bosshunt" | "quality" | "npcs" | "trials" | "reputation" | "localization" | "configs" | "patchnotes" | "achievements" | "shops" | "world-events" | "progression" | "display";

  interface Props {
    open: boolean;
    modPath: string;
    lang: Lang;
    onNavigate: (view: View, filter?: string) => void;
    onClose: () => void;
  }

  let { open, modPath, lang, onNavigate, onClose }: Props = $props();

  interface SearchResult {
    id: string;
    label: string;
    type: "item" | "boss" | "quest" | "bosshunt" | "npc" | "trial" | "localization";
    category?: string;
    view: View;
  }

  let query = $state("");
  let results = $state<SearchResult[]>([]);
  let selectedIdx = $state(0);
  let allEntities = $state<SearchResult[]>([]);
  let indexed = $state(false);
  let inputEl: HTMLInputElement | undefined = $state();

  let filteredResults = $derived.by(() => {
    if (!query.trim()) return allEntities.slice(0, 20);
    const q = query.toLowerCase();
    const matched = allEntities.filter(r =>
      r.id.toLowerCase().includes(q) ||
      r.label.toLowerCase().includes(q) ||
      (r.category && r.category.toLowerCase().includes(q))
    );
    return matched.slice(0, 30);
  });

  async function buildIndex() {
    if (!modPath || indexed) return;
    const entities: SearchResult[] = [];

    try {
      const [items, bosses, quests, bossHunts, npcs, trials] = await Promise.all([
        api.loadItems(modPath).catch(() => []),
        api.loadBosses(modPath).catch(() => []),
        api.loadQuests(modPath).catch(() => []),
        api.loadBossHunts(modPath).catch(() => []),
        api.loadNpcs(modPath).catch(() => []),
        api.loadHollowTrials(modPath).catch(() => []),
      ]);

      for (const i of items) {
        const name = i.item?.name ? stripHtml(i.item.name) : "";
        entities.push({ id: i.item?.id || "", label: name, type: "item", category: i.folder, view: "items" });
      }
      for (const b of bosses) {
        const code = b.data?.code || "";
        entities.push({ id: code, label: code, type: "boss", view: "bosses" });
      }
      for (const q of quests) {
        const id = q.data?.id || "";
        entities.push({ id, label: id, type: "quest", category: q.category, view: "quests" });
      }
      for (const bh of bossHunts) {
        const key = bh.data?.bossKey || "";
        entities.push({ id: key, label: key, type: "bosshunt", view: "bosshunt" });
      }
      for (const n of npcs) {
        const code = n.code || "";
        entities.push({ id: code, label: code, type: "npc", view: "npcs" });
      }
      for (const t of trials) {
        const key = t.data?.trialKey || "";
        entities.push({ id: key, label: key, type: "trial", view: "trials" });
      }
    } catch {}

    allEntities = entities;
    indexed = true;
  }

  function stripHtml(s: string): string {
    return s.replace(/<[^>]*>/g, "");
  }

  function getIcon(type: string) {
    switch (type) {
      case "item": return Sword;
      case "boss": return Skull;
      case "quest": return ScrollText;
      case "bosshunt": return Target;
      case "npc": return Users;
      case "trial": return Flame;
      default: return Search;
    }
  }

  function getTypeLabel(type: string): string {
    const labels: Record<string, Record<string, string>> = {
      item: { ru: "Предмет", en: "Item" },
      boss: { ru: "Босс", en: "Boss" },
      quest: { ru: "Квест", en: "Quest" },
      bosshunt: { ru: "Босс-хант", en: "Boss Hunt" },
      npc: { ru: "NPC", en: "NPC" },
      trial: { ru: "Испытание", en: "Trial" },
    };
    return labels[type]?.[lang] || type;
  }

  function select(result: SearchResult) {
    onNavigate(result.view, result.id);
    close();
  }

  function close() {
    query = "";
    selectedIdx = 0;
    onClose();
  }

  function handleKeydown(e: KeyboardEvent) {
    if (e.key === "Escape") { close(); return; }
    if (e.key === "ArrowDown") { e.preventDefault(); selectedIdx = Math.min(selectedIdx + 1, filteredResults.length - 1); return; }
    if (e.key === "ArrowUp") { e.preventDefault(); selectedIdx = Math.max(selectedIdx - 1, 0); return; }
    if (e.key === "Enter" && filteredResults[selectedIdx]) { select(filteredResults[selectedIdx]); return; }
  }

  $effect(() => {
    if (open && modPath) {
      buildIndex();
      // Focus input after render
      setTimeout(() => inputEl?.focus(), 50);
    }
  });

  $effect(() => {
    // Reset selection when query changes
    if (query !== undefined) selectedIdx = 0;
  });
</script>

{#if open}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <div class="fixed inset-0 z-50 flex items-start justify-center pt-[15vh]" onclick={close}>
    <div class="absolute inset-0 bg-black/60 backdrop-blur-sm"></div>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <div class="relative w-[560px] max-h-[60vh] bg-zinc-900 border border-zinc-700 rounded-xl shadow-2xl overflow-hidden flex flex-col" onclick={(e) => e.stopPropagation()}>
      <!-- Search input -->
      <div class="flex items-center gap-3 px-4 py-3 border-b border-zinc-800">
        <Search size={16} class="text-zinc-500 shrink-0" />
        <input
          bind:this={inputEl}
          type="text"
          bind:value={query}
          onkeydown={handleKeydown}
          placeholder={lang === "ru" ? "Поиск по ID, имени, коду..." : "Search by ID, name, code..."}
          class="flex-1 bg-transparent border-none text-sm text-zinc-200 placeholder:text-zinc-600 focus:outline-none focus:ring-0"
        />
        <kbd class="text-[10px] text-zinc-600 bg-zinc-800 px-1.5 py-0.5 rounded border border-zinc-700">ESC</kbd>
      </div>

      <!-- Results -->
      <div class="flex-1 overflow-y-auto max-h-[400px]">
        {#if filteredResults.length === 0}
          <div class="px-4 py-8 text-center text-zinc-600 text-sm">
            {lang === "ru" ? "Ничего не найдено" : "No results"}
          </div>
        {:else}
          <div class="py-1">
            {#each filteredResults as result, idx}
              <!-- svelte-ignore a11y_no_static_element_interactions -->
              <!-- svelte-ignore a11y_click_events_have_key_events -->
              <div
                onclick={() => select(result)}
                onmouseenter={() => selectedIdx = idx}
                class="flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors {idx === selectedIdx ? 'bg-zinc-800' : 'hover:bg-zinc-800/50'}"
              >
                <svelte:component this={getIcon(result.type)} size={14} class="shrink-0 {idx === selectedIdx ? 'text-blue-400' : 'text-zinc-500'}" />
                <div class="flex-1 min-w-0">
                  <div class="text-sm text-zinc-200 truncate font-mono">{result.id}</div>
                  {#if result.label && result.label !== result.id}
                    <div class="text-[11px] text-zinc-500 truncate">{result.label}</div>
                  {/if}
                </div>
                <div class="flex items-center gap-2 shrink-0">
                  {#if result.category}
                    <span class="text-[10px] text-zinc-600 bg-zinc-800 px-1.5 py-0.5 rounded">{result.category}</span>
                  {/if}
                  <span class="text-[10px] text-zinc-500">{getTypeLabel(result.type)}</span>
                </div>
                {#if idx === selectedIdx}
                  <ArrowRight size={12} class="text-zinc-600 shrink-0" />
                {/if}
              </div>
            {/each}
          </div>
        {/if}
      </div>

      <!-- Footer -->
      <div class="px-4 py-2 border-t border-zinc-800 flex items-center gap-4 text-[10px] text-zinc-600">
        <span><kbd class="bg-zinc-800 px-1 py-0.5 rounded border border-zinc-700">↑↓</kbd> {lang === "ru" ? "навигация" : "navigate"}</span>
        <span><kbd class="bg-zinc-800 px-1 py-0.5 rounded border border-zinc-700">Enter</kbd> {lang === "ru" ? "открыть" : "open"}</span>
        <span class="ml-auto">{allEntities.length} {lang === "ru" ? "сущностей" : "entities"}</span>
      </div>
    </div>
  </div>
{/if}
