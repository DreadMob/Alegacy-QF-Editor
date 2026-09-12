<script lang="ts">
  import { t, type  Lang  } from "../lib/i18n";

  interface Props {
    icon?: string;
    title?: string;
    resolvedTitle?: string;
    description?: string;
    resolvedDescription?: string;
    rarity?: number;
    secret?: boolean;
    unlocked?: boolean;
    progress?: number;
    threshold?: number;
    lang?: Lang;
  }

  let {
    icon = "⭐",
    title = "",
    resolvedTitle = "",
    description = "",
    resolvedDescription = "",
    rarity = 0,
    secret = false,
    unlocked = false,
    progress = 0,
    threshold = 0,
    lang = "en",
  }: Props = $props();

  let displayTitle = $derived(resolvedTitle || title || "Untitled Achievement");
  let displayDesc = $derived(resolvedDescription || description || "");

  let rarityConfig = $derived.by(() => {
    const configs = [
      { label: "C", color: "#9ca3af", glow: "rgba(156,163,175,0.2)", bg: "rgba(156,163,175,0.08)" },
      { label: "U", color: "#60a5fa", glow: "rgba(96,165,250,0.25)", bg: "rgba(96,165,250,0.1)" },
      { label: "R", color: "#c084fc", glow: "rgba(192,132,252,0.3)", bg: "rgba(192,132,252,0.12)" },
      { label: "E", color: "#fb923c", glow: "rgba(251,146,60,0.35)", bg: "rgba(251,146,60,0.15)" },
      { label: "L", color: "#ef4444", glow: "rgba(239,68,68,0.4)", bg: "rgba(239,68,68,0.18)" },
    ];
    return configs[rarity] || configs[0];
  });

  let progressPct = $derived.by(() => {
    if (!threshold || threshold === 0) return unlocked ? 100 : 0;
    return Math.min(100, Math.round((progress / threshold) * 100));
  });
</script>

<div class="flex justify-center py-3">
  <div
    class="relative w-full max-w-sm rounded-lg border overflow-hidden transition-all"
    style="border-color: {rarityConfig.color}40; background: linear-gradient(135deg, {rarityConfig.bg} 0%, rgba(15,18,20,0.95) 60%); box-shadow: 0 2px 12px {rarityConfig.glow};"
  >
    <!-- Rarity accent bar -->
    <div class="h-0.5 w-full" style="background: linear-gradient(90deg, transparent, {rarityConfig.color}, transparent);"></div>

    <div class="flex items-start gap-3 p-3">
      <!-- Icon -->
      <div
        class="shrink-0 w-12 h-12 rounded-md flex items-center justify-center text-2xl border"
        style="border-color: {rarityConfig.color}30; background: {rarityConfig.bg};"
      >
        {#if secret && !unlocked}
          <span class="text-zinc-600">🔒</span>
        {:else}
          <span style="text-shadow: 0 0 8px {rarityConfig.glow};">{icon || "⭐"}</span>
        {/if}
      </div>

      <!-- Content -->
      <div class="flex-1 min-w-0 space-y-1">
        <div class="flex items-center gap-2">
          <span class="text-sm font-bold truncate" style="color: {unlocked ? rarityConfig.color : '#a1a1aa'};">
            {#if secret && !unlocked}
              {t("achievementcardpreview.hiddenAchievement", lang)}
            {:else}
              {displayTitle}
            {/if}
          </span>
          {#if rarity > 0}
            <span
              class="shrink-0 text-[9px] font-bold w-5 h-5 rounded flex items-center justify-center border"
              style="color: {rarityConfig.color}; border-color: {rarityConfig.color}50; background: {rarityConfig.bg};"
            >
              {rarityConfig.label}
            </span>
          {/if}
        </div>

        {#if displayDesc && !(secret && !unlocked)}
          <div class="text-[11px] text-zinc-400 leading-snug line-clamp-2">{displayDesc}</div>
        {/if}

        <!-- Progress bar -->
        {#if threshold > 0 || unlocked}
          <div class="pt-1">
            <div class="flex items-center justify-between text-[9px] mb-0.5">
              <span class="text-zinc-500">{unlocked ? (t("achievementcardpreview.unlocked", lang)) : (t("achievementcardpreview.progress", lang))}</span>
              <span class="font-mono text-zinc-400">{progress}/{threshold}</span>
            </div>
            <div class="h-1.5 rounded-full overflow-hidden bg-zinc-800">
              <div
                class="h-full rounded-full transition-all duration-500"
                style="width: {progressPct}%; background: {unlocked ? rarityConfig.color : 'linear-gradient(90deg, #6366f1, #818cf8)'};"
              ></div>
            </div>
          </div>
        {/if}
      </div>
    </div>

    <!-- Unlocked shimmer -->
    {#if unlocked}
      <div
        class="absolute inset-0 pointer-events-none opacity-20"
        style="background: linear-gradient(120deg, transparent 30%, {rarityConfig.glow} 50%, transparent 70%);"
      ></div>
    {/if}
  </div>
</div>
