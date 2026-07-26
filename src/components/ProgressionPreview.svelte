<script lang="ts">
  import type { Lang } from "../lib/i18n";

  interface Props {
    definitionId?: string;
    stepSize?: number;
    maxSteps?: number;
    formula?: string;
    bonusesPerStep?: Record<string, number>;
    currentStep?: number;
    lang?: Lang;
  }

  let {
    definitionId = "",
    stepSize = 1,
    maxSteps = 10,
    formula = "linear",
    bonusesPerStep = {},
    currentStep = 3,
    lang = "en",
  }: Props = $props();

  let steps = $derived.by(() => {
    const arr: { step: number; value: number; isCurrent: boolean; isPast: boolean }[] = [];
    for (let i = 0; i < Math.min(maxSteps, 20); i++) {
      const step = i + 1;
      let value: number;
      if (formula === "exponential") {
        value = stepSize * Math.pow(2, i);
      } else {
        value = stepSize * step;
      }
      arr.push({
        step,
        value,
        isCurrent: step === currentStep,
        isPast: step < currentStep,
      });
    }
    return arr;
  });

  let bonusKeys = $derived(Object.keys(bonusesPerStep));

  function formatValue(v: number): string {
    if (v >= 1000000) return `${(v / 1000000).toFixed(1)}M`;
    if (v >= 1000) return `${(v / 1000).toFixed(1)}K`;
    return v.toString();
  }
</script>

<div class="flex flex-col gap-3 py-3">
  <!-- Progression bar visualization -->
  <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-3 space-y-2">
    <div class="flex items-center justify-between">
      <span class="text-xs font-bold text-emerald-400 font-mono">{definitionId || "progression"}</span>
      <span class="text-[10px] text-zinc-500">{formula} · {stepSize}×{maxSteps}</span>
    </div>

    <!-- Step bars -->
    <div class="flex items-end gap-1 h-20">
      {#each steps as s}
        <div class="flex-1 flex flex-col items-center gap-0.5">
          <!-- Bar -->
          <div
            class="w-full rounded-t-sm transition-all"
            style="height: {Math.max(4, Math.min(100, (s.value / steps[steps.length - 1].value) * 60))}px; background: {s.isPast ? '#22c55e' : s.isCurrent ? '#fbbf24' : '#3f3f46'}; {s.isCurrent ? 'box-shadow: 0 0 8px rgba(251,191,36,0.4);' : ''}"
          ></div>
          <!-- Step number -->
          <span class="text-[8px] {s.isCurrent ? 'text-amber-400 font-bold' : s.isPast ? 'text-emerald-500' : 'text-zinc-600'}">{s.step}</span>
        </div>
      {/each}
    </div>

    <!-- Current step indicator -->
    <div class="flex items-center justify-between text-[10px]">
      <span class="text-zinc-500">{lang === "ru" ? "Текущий шаг" : "Current step"}</span>
      <span class="font-mono text-amber-400 font-bold">{currentStep} / {maxSteps}</span>
    </div>
  </div>

  <!-- Bonus preview per step -->
  {#if bonusKeys.length > 0}
    <div class="bg-zinc-900/50 border border-zinc-800 rounded-lg p-3 space-y-2">
      <div class="text-[10px] text-zinc-500 uppercase font-semibold">{lang === "ru" ? "Бонусы по шагам" : "Bonuses per step"}</div>
      <div class="overflow-x-auto">
        <table class="w-full text-[10px]">
          <thead>
            <tr class="border-b border-zinc-800">
              <th class="text-left py-1 px-2 text-zinc-500 font-semibold">Step</th>
              {#each bonusKeys as bk}
                <th class="text-right py-1 px-2 text-zinc-500 font-mono">{bk}</th>
              {/each}
            </tr>
          </thead>
          <tbody>
            {#each steps as s}
              <tr class="border-b border-zinc-800/50 {s.isCurrent ? 'bg-amber-500/5' : ''}">
                <td class="py-1 px-2 font-mono {s.isCurrent ? 'text-amber-400 font-bold' : s.isPast ? 'text-emerald-500' : 'text-zinc-400'}">{s.step}</td>
                {#each bonusKeys as bk}
                  <td class="py-1 px-2 text-right font-mono {s.isPast ? 'text-emerald-400' : 'text-zinc-300'}">
                    +{formatValue((bonusesPerStep[bk] || 0) * s.step)}
                  </td>
                {/each}
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    </div>
  {/if}
</div>
