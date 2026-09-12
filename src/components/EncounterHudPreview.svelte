<script lang="ts">
  import { t, type  Lang  } from "../lib/i18n";

  interface Props {
    encounterName?: string;
    resolvedName?: string;
    mode?: string;
    bossKey?: string;
    currentWave?: number;
    totalWaves?: number;
    timeLimitMinutes?: number;
    elapsedTimeMinutes?: number;
    difficultySymbol?: string;
    difficultyName?: string;
    healthMult?: number;
    damageMult?: number;
    lang?: Lang;
  }

  let {
    encounterName = "",
    resolvedName = "",
    mode = "raid",
    bossKey = "",
    currentWave = 1,
    totalWaves = 3,
    timeLimitMinutes = 10,
    elapsedTimeMinutes = 2.5,
    difficultySymbol = "",
    difficultyName = "",
    healthMult = 1,
    damageMult = 1,
    lang = "en",
  }: Props = $props();

  let displayName = $derived(resolvedName || encounterName || "Unknown Encounter");

  let timeRemaining = $derived(Math.max(0, timeLimitMinutes - elapsedTimeMinutes));
  let timeStr = $derived.by(() => {
    const m = Math.floor(timeRemaining);
    const s = Math.round((timeRemaining - m) * 60);
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  });
  let totalTimeStr = $derived.by(() => {
    const m = Math.floor(timeLimitMinutes);
    const s = Math.round((timeLimitMinutes - m) * 60);
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  });

  let timePct = $derived(Math.min(100, Math.round((elapsedTimeMinutes / timeLimitMinutes) * 100)));
  let wavePct = $derived(totalWaves > 0 ? Math.round((currentWave / totalWaves) * 100) : 0);

  let modeColor = $derived.by(() => {
    switch (mode) {
      case "raid": return "#ef4444";
      case "boss": return "#fb923c";
      case "arena": return "#c084fc";
      case "ambient": return "#60a5fa";
      default: return "#6366f1";
    }
  });
  let modeGlow = $derived.by(() => {
    const c = modeColor;
    const h = c.replace("#", "");
    const r = parseInt(h.substring(0, 2), 16);
    const g = parseInt(h.substring(2, 4), 16);
    const b = parseInt(h.substring(4, 6), 16);
    return `rgba(${r},${g},${b},0.3)`;
  });
</script>

<div class="flex flex-col items-center gap-3 py-3">
  <!-- HUD overlay preview -->
  <div
    class="relative w-full max-w-sm rounded-lg border p-3 space-y-2"
    style="border-color: {modeColor}40; background: rgba(10,8,12,0.9); box-shadow: 0 0 16px {modeGlow};"
  >
    <!-- Top bar: encounter name + mode -->
    <div class="flex items-center gap-2">
      <span class="text-sm font-bold tracking-wide" style="color: {modeColor}; text-shadow: 0 0 6px {modeGlow};">{displayName}</span>
      {#if difficultySymbol}
        <span class="ml-auto text-xs font-bold px-1.5 py-0.5 rounded border" style="border-color: {modeColor}50; color: {modeColor}; background: {modeGlow};">{difficultySymbol}</span>
      {/if}
    </div>

    <!-- Boss/Mob name -->
    {#if bossKey}
      <div class="text-[11px] italic font-bold" style="color: #ef4444;">{bossKey}</div>
    {/if}

    <!-- Timer -->
    <div class="flex items-center gap-2">
      <span class="text-[10px] text-zinc-500">{t("encounterhudpreview.time", lang)}</span>
      <span class="text-sm font-mono font-bold text-zinc-200">{timeStr}</span>
      <span class="text-[10px] text-zinc-600">/ {totalTimeStr}</span>
    </div>
    <div class="h-1.5 rounded-full overflow-hidden bg-zinc-800">
      <div class="h-full rounded-full transition-all" style="width: {100 - timePct}%; background: {timePct > 75 ? '#ef4444' : timePct > 50 ? '#fb923c' : '#22c55e'};"></div>
    </div>

    <!-- Wave progress -->
    {#if totalWaves > 1}
      <div class="space-y-1">
        <div class="flex items-center justify-between text-[10px]">
          <span class="text-zinc-500">{t("encounterhudpreview.wave", lang)}</span>
          <span class="font-mono text-zinc-300">{currentWave} / {totalWaves}</span>
        </div>
        <div class="flex gap-1">
          {#each Array(totalWaves) as _, i}
            <div
              class="flex-1 h-2 rounded-sm"
              style="background: {i < currentWave ? modeColor : 'rgba(63,63,70,0.5)'}; {i < currentWave ? `box-shadow: 0 0 4px ${modeGlow};` : ''}"
            ></div>
          {/each}
        </div>
      </div>
    {/if}

    <!-- Difficulty stats -->
    {#if healthMult !== 1 || damageMult !== 1}
      <div class="flex items-center gap-3 pt-1 border-t border-zinc-800">
        {#if healthMult !== 1}
          <div class="flex items-center gap-1">
            <span class="text-[9px] text-zinc-500 uppercase">HP</span>
            <span class="text-[10px] font-mono font-bold text-emerald-400">×{healthMult}</span>
          </div>
        {/if}
        {#if damageMult !== 1}
          <div class="flex items-center gap-1">
            <span class="text-[9px] text-zinc-500 uppercase">DMG</span>
            <span class="text-[10px] font-mono font-bold text-red-400">×{damageMult}</span>
          </div>
        {/if}
        {#if difficultyName}
          <span class="ml-auto text-[10px] text-zinc-400 italic">{difficultyName}</span>
        {/if}
      </div>
    {/if}
  </div>
</div>
