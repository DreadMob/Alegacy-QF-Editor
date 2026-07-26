<script lang="ts">
  interface Props {
    color?: string;
    backgroundColor?: string;
    nameLangKey?: string;
    resolvedName?: string;
    renderRange?: number;
  }
  let { color = "#FFFFFF", backgroundColor = "#000000", nameLangKey = "", resolvedName = "", renderRange = 60 }: Props = $props();

  let displayName = $derived(resolvedName || nameLangKey || "Boss Name");

  function rgba(hex: string, alpha: number): string {
    const h = (hex || "#000").replace("#", "");
    if (h.length < 6) return `rgba(0,0,0,${alpha})`;
    const r = parseInt(h.substring(0, 2), 16);
    const g = parseInt(h.substring(2, 4), 16);
    const b = parseInt(h.substring(4, 6), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }
</script>

<div class="flex flex-col items-center gap-2 py-3">
  <!-- Name tag floating above (simulated) -->
  <div class="relative">
    <!-- Shadow/glow -->
    <div class="absolute inset-0 rounded blur-sm opacity-50" style="background: {rgba(backgroundColor, 0.6)};"></div>
    <!-- Name plate -->
    <div
      class="relative px-3 py-1 rounded text-sm font-bold"
      style="background: {rgba(backgroundColor, 0.85)}; color: {color}; border: 1px solid {rgba(color, 0.3)}; text-shadow: 0 1px 2px rgba(0,0,0,0.8);"
    >
      {displayName}
    </div>
  </div>
  <!-- Entity placeholder -->
  <div class="w-12 h-16 rounded-t-full bg-zinc-700 border border-zinc-600 flex items-center justify-center">
    <span class="text-[8px] text-zinc-500">entity</span>
  </div>
  <!-- Render range indicator -->
  <div class="text-[9px] text-zinc-600">Visible at {renderRange} blocks</div>
</div>
