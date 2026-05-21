<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import { Map, Info } from "@lucide/svelte";
  import type { Lang } from "../lib/i18n";

  interface Props { modPath: string; lang: Lang; }
  let { modPath, lang }: Props = $props();

  let stageTypes = $state<string[]>([]);
  let puzzleMechanics = $state<string[]>([]);

  async function loadMeta() {
    try {
      stageTypes = await invoke("get_stage_types");
      puzzleMechanics = await invoke("get_puzzle_mechanics");
    } catch {}
  }

  $effect(() => { loadMeta(); });

  const stageDescriptions: Record<string, { en: string; ru: string }> = {
    combat: { en: "Spawn a boss, track HP, detect death. Stage completes when boss dies.", ru: "Спавн босса, отслеживание HP, детект смерти. Этап завершается при убийстве босса." },
    puzzle: { en: "Delegates to a registered puzzle mechanic. Stage completes when puzzle is solved.", ru: "Делегирует зарегистрированной механике. Этап завершается при решении головоломки." },
    hybrid: { en: "Boss fight + puzzle simultaneously. Completes when BOTH boss is dead AND puzzle solved.", ru: "Бой с боссом + головоломка одновременно. Завершается когда И босс мёртв И головоломка решена." },
    transition: { en: "Teleport all players to target anchor. Auto-completes immediately.", ru: "Телепортирует всех игроков к якорю. Завершается мгновенно." },
  };
</script>

<div class="h-full overflow-y-auto p-6">
  <div class="max-w-4xl">
    <h2 class="text-lg font-semibold text-zinc-100 mb-2 flex items-center gap-2">
      <Map size={20} class="text-purple-400" />
      {lang === "ru" ? "Типы этапов" : "Stage Types"}
    </h2>
    <p class="text-sm text-zinc-500 mb-6">{lang === "ru" ? "Справочник по типам этапов рейда и доступным механикам головоломок." : "Reference for raid stage types and available puzzle mechanics."}</p>

    <!-- Stage Types -->
    <div class="space-y-3 mb-8">
      {#each stageTypes as stype}
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
          <div class="flex items-center gap-2 mb-2">
            <span class="text-sm font-bold px-2 py-0.5 rounded {stype === 'combat' ? 'bg-red-500/10 text-red-400' : stype === 'puzzle' ? 'bg-emerald-500/10 text-emerald-400' : stype === 'hybrid' ? 'bg-amber-500/10 text-amber-400' : 'bg-blue-500/10 text-blue-400'}">{stype}</span>
          </div>
          <p class="text-sm text-zinc-400">{stageDescriptions[stype]?.[lang] || ""}</p>
          <div class="mt-2 text-[11px] text-zinc-600">
            {#if stype === "combat"}
              <span>Required: <code class="text-zinc-400">bossKey</code></span>
            {:else if stype === "puzzle"}
              <span>Required: <code class="text-zinc-400">puzzleMechanic</code>, <code class="text-zinc-400">config</code></span>
            {:else if stype === "hybrid"}
              <span>Optional: <code class="text-zinc-400">bossKey</code>, <code class="text-zinc-400">puzzleMechanic</code></span>
            {:else if stype === "transition"}
              <span>Required: <code class="text-zinc-400">targetAnchor</code></span>
            {/if}
          </div>
        </div>
      {/each}
    </div>

    <!-- Puzzle Mechanics Reference -->
    <h3 class="text-md font-semibold text-zinc-200 mb-3">{lang === "ru" ? "Доступные механики головоломок" : "Available Puzzle Mechanics"} ({puzzleMechanics.length})</h3>
    <div class="grid grid-cols-2 md:grid-cols-3 gap-2">
      {#each puzzleMechanics as mechanic}
        <div class="bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2">
          <span class="text-xs font-mono text-emerald-400">{mechanic}</span>
        </div>
      {/each}
    </div>
  </div>
</div>
