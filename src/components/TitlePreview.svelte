<script lang="ts">
  import type { Lang } from "../lib/i18n";

  interface Props {
    icon?: string;
    colorHex?: string;
    titleKey?: string;
    resolvedName?: string;
    category?: string;
    size?: "sm" | "md" | "lg";
  }

  let { icon = "⭐", colorHex = "#ffffff", titleKey = "", resolvedName = "", category = "", size = "md" }: Props = $props();

  let displayName = $derived(resolvedName || titleKey || "Unknown Title");

  let rgba = $derived.by(() => {
    const h = (colorHex || "#ffffff").replace("#", "");
    if (h.length < 6) return "rgba(255,255,255,1)";
    const r = parseInt(h.substring(0, 2), 16);
    const g = parseInt(h.substring(2, 4), 16);
    const b = parseInt(h.substring(4, 6), 16);
    return `rgba(${r},${g},${b},1)`;
  });

  let glowColor = $derived.by(() => {
    const h = (colorHex || "#ffffff").replace("#", "");
    if (h.length < 6) return "rgba(255,255,255,0.3)";
    const r = parseInt(h.substring(0, 2), 16);
    const g = parseInt(h.substring(2, 4), 16);
    const b = parseInt(h.substring(4, 6), 16);
    return `rgba(${r},${g},${b},0.35)`;
  });

  let sizeClass = $derived(size === "sm" ? "text-sm" : size === "lg" ? "text-lg" : "text-base");
  let iconSize = $derived(size === "sm" ? "text-base" : size === "lg" ? "text-2xl" : "text-xl");
</script>

<div class="flex flex-col items-center gap-2 py-3">
  <!-- In-game title badge -->
  <div
    class="relative inline-flex items-center gap-2 px-4 py-1.5 rounded-md border"
    style="border-color: {rgba}; background: linear-gradient(135deg, {glowColor} 0%, rgba(15,18,20,0.9) 100%); box-shadow: 0 0 12px {glowColor}, inset 0 1px 0 rgba(255,255,255,0.05);"
  >
    <span class={iconSize} style="color: {rgba}; text-shadow: 0 0 8px {glowColor};">{icon || "⭐"}</span>
    <span class="{sizeClass} font-bold tracking-wide" style="color: {rgba}; text-shadow: 0 0 6px {glowColor};">{displayName}</span>
  </div>

  <!-- Category tag -->
  {#if category}
    <div class="text-[10px] text-zinc-500 uppercase tracking-wider font-semibold">{category}</div>
  {/if}

  <!-- Color swatch -->
  <div class="flex items-center gap-1.5 mt-1">
    <div class="w-4 h-4 rounded border border-zinc-700" style="background: {colorHex || '#ffffff'};"></div>
    <span class="text-[9px] font-mono text-zinc-600">{colorHex || "#ffffff"}</span>
  </div>
</div>
