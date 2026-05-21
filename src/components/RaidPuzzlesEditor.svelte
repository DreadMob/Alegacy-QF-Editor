<script lang="ts">
  import { invoke } from "@tauri-apps/api/core";
  import { Puzzle } from "@lucide/svelte";
  import type { Lang } from "../lib/i18n";

  interface Props { modPath: string; lang: Lang; }
  let { modPath, lang }: Props = $props();

  const puzzleInfo: Record<string, { name_ru: string; name_en: string; desc_ru: string; desc_en: string; modes?: string[]; config_keys: string[] }> = {
    simultaneous_levers: { name_ru: "Одновременные рычаги", name_en: "Simultaneous Levers", desc_ru: "Дёрни все рычаги в течение N секунд.", desc_en: "Pull all levers within N seconds.", config_keys: ["leverCount", "timeWindowSeconds", "rounds"] },
    chain_reaction: { name_ru: "Цепная реакция", name_en: "Chain Reaction", desc_ru: "Активируй блоки по цепочке пока заряд не погас.", desc_en: "Activate blocks in chain before charge fades.", config_keys: ["chainLength", "chargeWindowSeconds", "maxAttempts"] },
    gauntlet_run: { name_ru: "Забег", name_en: "Gauntlet Run", desc_ru: "Пройди все чекпоинты за отведённое время.", desc_en: "Hit all checkpoints within the time limit.", config_keys: ["timeLimitSeconds", "checkpointCount", "requiredCompletions"] },
    sequence_input: { name_ru: "Последовательность", name_en: "Sequence Input", desc_ru: "Универсальная механика последовательностей. Режим определяет поведение.", desc_en: "Unified sequence mechanic. Mode determines behavior.", modes: ["watch_repeat", "ordered_input", "timed_stop"], config_keys: ["mode", "blockCount", "initialLength", "maxRounds", "displayTimePerBlock", "inputTimeLimitSeconds", "splitAmongPlayers", "timerSpeed", "tolerance"] },
    cooperative: { name_ru: "Кооперативная", name_en: "Cooperative", desc_ru: "Механики требующие координации между игроками.", desc_en: "Mechanics requiring player coordination.", modes: ["charge_relay", "soulbind", "sacrifice"], config_keys: ["mode", "buffDurationSeconds", "requiredRelays", "explosionDamage", "tetherRange", "breakDamage", "activationPlates", "timeLimitSeconds", "damagePerSecond", "secondsToComplete"] },
    maze: { name_ru: "Лабиринт", name_en: "Maze", desc_ru: "Процедурно генерируемый лабиринт. Неправильный поворот = урон.", desc_en: "Procedurally generated maze. Wrong turn = damage.", config_keys: ["width", "height", "timeLimitSeconds", "wrongTurnDamage"] },
    rhythm: { name_ru: "Ритм", name_en: "Rhythm", desc_ru: "Нажимай блоки в такт с ритмом. Промах = штраф.", desc_en: "Hit blocks in time with the beat. Miss = penalty.", config_keys: ["bpm", "beatsPerPhrase", "phrases", "timingWindowSeconds", "blockCount"] },
    echo_chamber: { name_ru: "Эхо-камера", name_en: "Echo Chamber", desc_ru: "Повтори последовательность ДЕЙСТВИЙ: прыжок, присесть, удар, ПКМ.", desc_en: "Reproduce a sequence of ACTIONS: jump, sneak, attack, interact.", config_keys: ["actions", "sequenceLength", "maxRounds", "timeLimitPerRoundSeconds", "growPerRound"] },
    corruption_purge: { name_ru: "Очищение порчи", name_en: "Corruption Purge", desc_ru: "Порча распространяется по сетке блоков. Очищай быстрее чем она растёт. Не дай достичь алтаря!", desc_en: "Corruption spreads across block grid. Cleanse faster than it grows. Don't let it reach the altar!", config_keys: ["gridSize", "spreadIntervalSeconds", "initialCorruptedCount", "maxCorruptionPercent", "altarIndex", "timeLimitSeconds"] },
    signal_relay: { name_ru: "Сигнальная цепочка", name_en: "Signal Relay", desc_ru: "Сигнал появляется у первого игрока. Передай его по цепочке — каждый видит только свой блок.", desc_en: "Signal appears at first player. Relay it through the chain — each sees only their block.", config_keys: ["chainLength", "symbolCount", "rounds", "timeLimitPerRoundSeconds", "signalsPerRound"] },
    weight_balance: { name_ru: "Весы", name_en: "Weight Balance", desc_ru: "Перераспредели предметы по пьедесталам чтобы вес был равным. Точный вес скрыт — только подсказки.", desc_en: "Redistribute items across pedestals for equal weight. Exact weight hidden — only hints.", config_keys: ["pedestalCount", "itemWeights", "tolerance", "timeLimitSeconds", "showExactWeights"] },
    chain: { name_ru: "Цепочка пазлов", name_en: "Puzzle Chain", desc_ru: "Мета-механика: несколько мини-пазлов подряд в одном стейдже.", desc_en: "Meta-mechanic: multiple mini-puzzles in sequence within one stage.", config_keys: ["puzzles[]"] },
  };

  const modifierInfo: Record<string, { name_ru: string; name_en: string; desc_ru: string; desc_en: string }> = {
    speed_up: { name_ru: "Ускорение", name_en: "Speed Up", desc_ru: "Каждый раунд -15% времени (мин 40%)", desc_en: "Each round -15% time (min 40%)" },
    mirrored: { name_ru: "Зеркало", name_en: "Mirrored", desc_ru: "Последовательности задом наперёд", desc_en: "Sequences reversed" },
    rotating: { name_ru: "Вращение", name_en: "Rotating", desc_ru: "Индексы блоков сдвигаются каждый раунд", desc_en: "Block indices shift each round" },
    cursed_hands: { name_ru: "Проклятые руки", name_en: "Cursed Hands", desc_ru: "3 сек кулдаун после ошибки", desc_en: "3s cooldown after failure" },
    fog_of_war: { name_ru: "Туман войны", name_en: "Fog of War", desc_ru: "Блоки реагируют только в радиусе 5 блоков", desc_en: "Blocks respond only within 5 blocks" },
    darkness: { name_ru: "Тьма", name_en: "Darkness", desc_ru: "Затемнение экрана", desc_en: "Screen darkening" },
  };
</script>

<div class="h-full overflow-y-auto p-6">
  <div class="max-w-5xl">
    <h2 class="text-lg font-semibold text-zinc-100 mb-2 flex items-center gap-2">
      <Puzzle size={20} class="text-purple-400" />
      {lang === "ru" ? "Механики головоломок" : "Puzzle Mechanics"}
    </h2>
    <p class="text-sm text-zinc-500 mb-6">{lang === "ru" ? "11 механик + 6 модификаторов. Все используют typed state и IBlockInteractable." : "11 mechanics + 6 modifiers. All use typed state and IBlockInteractable."}</p>

    <div class="space-y-3 mb-8">
      {#each Object.entries(puzzleInfo) as [id, info]}
        <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
          <div class="flex items-start justify-between">
            <div>
              <div class="flex items-center gap-2 mb-1">
                <code class="text-xs font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">{id}</code>
                <span class="text-sm font-medium text-zinc-200">{lang === "ru" ? info.name_ru : info.name_en}</span>
              </div>
              <p class="text-sm text-zinc-400 mt-1">{lang === "ru" ? info.desc_ru : info.desc_en}</p>
              {#if info.modes}
                <div class="mt-2 flex gap-1.5">
                  <span class="text-[10px] text-zinc-500">Modes:</span>
                  {#each info.modes as mode}
                    <span class="text-[10px] font-mono bg-purple-500/10 text-purple-400 px-1.5 py-0.5 rounded">{mode}</span>
                  {/each}
                </div>
              {/if}
            </div>
          </div>
          <div class="mt-3 flex flex-wrap gap-1.5">
            {#each info.config_keys as key}
              <span class="text-[10px] font-mono bg-zinc-800 text-zinc-500 px-2 py-0.5 rounded">{key}</span>
            {/each}
          </div>
        </div>
      {/each}
    </div>

    <!-- Modifiers -->
    <h3 class="text-md font-semibold text-zinc-200 mb-3">{lang === "ru" ? "Модификаторы" : "Modifiers"}</h3>
    <p class="text-sm text-zinc-500 mb-4">{lang === "ru" ? "Комбинируются с любой механикой через \"modifiers\": [...]" : "Combine with any mechanic via \"modifiers\": [...]"}</p>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-2 mb-8">
      {#each Object.entries(modifierInfo) as [id, info]}
        <div class="bg-zinc-900 border border-zinc-800 rounded-md px-4 py-3">
          <div class="flex items-center gap-2 mb-1">
            <code class="text-[11px] font-mono text-amber-400">{id}</code>
            <span class="text-xs text-zinc-300">{lang === "ru" ? info.name_ru : info.name_en}</span>
          </div>
          <p class="text-[11px] text-zinc-500">{lang === "ru" ? info.desc_ru : info.desc_en}</p>
        </div>
      {/each}
    </div>

    <!-- Enhancement Systems -->
    <h3 class="text-md font-semibold text-zinc-200 mb-3">{lang === "ru" ? "Системы улучшения" : "Enhancement Systems"}</h3>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
      <div class="bg-zinc-900 border border-zinc-800 rounded-md px-4 py-3">
        <span class="text-xs font-medium text-blue-400">Player Roles</span>
        <p class="text-[11px] text-zinc-500 mt-1">{lang === "ru" ? "observer / executor / guide — заставляет общаться" : "observer / executor / guide — forces communication"}</p>
      </div>
      <div class="bg-zinc-900 border border-zinc-800 rounded-md px-4 py-3">
        <span class="text-xs font-medium text-blue-400">Adaptive Difficulty</span>
        <p class="text-[11px] text-zinc-500 mt-1">{lang === "ru" ? "Автоподстройка: 2+ фейла = легче, 2+ быстрых = сложнее" : "Auto-adjust: 2+ fails = easier, 2+ fast = harder"}</p>
      </div>
      <div class="bg-zinc-900 border border-zinc-800 rounded-md px-4 py-3">
        <span class="text-xs font-medium text-blue-400">Anti-Cheese</span>
        <p class="text-[11px] text-zinc-500 mt-1">{lang === "ru" ? "Кулдаун, рандомизация, one-shot блоки" : "Cooldown, randomization, one-shot blocks"}</p>
      </div>
      <div class="bg-zinc-900 border border-zinc-800 rounded-md px-4 py-3">
        <span class="text-xs font-medium text-blue-400">Puzzle Chain</span>
        <p class="text-[11px] text-zinc-500 mt-1">{lang === "ru" ? "Несколько мини-пазлов подряд в одном стейдже" : "Multiple mini-puzzles in sequence in one stage"}</p>
      </div>
    </div>
  </div>
</div>
