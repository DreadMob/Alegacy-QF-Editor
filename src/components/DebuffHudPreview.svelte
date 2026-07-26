<script lang="ts">
  interface Props {
    hudColor?: string;
    hudIcon?: string;
    hudName?: string;
    debuffNameKey?: string;
    hudDurationSec?: number;
    hideFromHud?: boolean;
    resolvedName?: string;
  }
  let { hudColor = "#FF6B35", hudIcon = "", hudName = "", debuffNameKey = "", hudDurationSec = 3, hideFromHud = false, resolvedName = "" }: Props = $props();

  let displayName = $derived(hudName || resolvedName || debuffNameKey || "Unknown");
  let progress = $state(50);

  function rgba(hex: string, alpha: number): string {
    const h = (hex || "#000").replace("#", "");
    if (h.length < 6) return `rgba(0,0,0,${alpha})`;
    const r = parseInt(h.substring(0, 2), 16);
    const g = parseInt(h.substring(2, 4), 16);
    const b = parseInt(h.substring(4, 6), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }
</script>

{#if !hideFromHud}
  <div class="flex flex-col items-center gap-2 py-2">
    <div class="relative" style="width: 56px; height: 56px;">
      <!-- Dark circle background -->
      <div class="absolute inset-0 rounded-full" style="background: rgba(10, 8, 12, 0.85);"></div>
      <!-- Colored border ring -->
      <div class="absolute inset-0 rounded-full border-2" style="border-color: {rgba(hudColor, 0.9)};"></div>
      <!-- Radial progress overlay (conic gradient) -->
      <div
        class="absolute inset-0 rounded-full"
        style="background: conic-gradient(from -90deg, {rgba(hudColor, 0.25)} {progress * 3.6}deg, transparent {progress * 3.6}deg);"
      ></div>
      <!-- Icon/symbol in center -->
      <div class="absolute inset-0 flex items-center justify-center">
        {#if hudIcon}
          <span class="text-lg" style="color: {rgba(hudColor, 0.95)};">{hudIcon}</span>
        {:else}
          <span class="text-[10px] font-bold" style="color: {rgba(hudColor, 0.95)};">?</span>
        {/if}
      </div>
      <!-- Stack count badge (bottom-right) -->
      <div class="absolute -bottom-0.5 -right-0.5 text-[9px] font-bold px-1 rounded" style="background: rgba(10, 8, 12, 0.9); color: {rgba(hudColor, 0.9)}; border: 1px solid {rgba(hudColor, 0.4)};">
        II
      </div>
    </div>
    <!-- Name tooltip -->
    <div class="text-[10px] text-zinc-400 text-center max-w-[120px] truncate" title={displayName}>
      {displayName}
    </div>
    <div class="text-[8px] text-zinc-600">{hudDurationSec}s</div>
  </div>
{:else}
  <div class="text-[10px] text-zinc-600 italic py-4 text-center">
    Hidden from HUD
  </div>
{/if}
