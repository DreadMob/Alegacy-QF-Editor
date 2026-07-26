<script lang="ts">
  interface Props { theme: any; }
  let { theme }: Props = $props();

  function hex(key: string, fallback: string = "#000000"): string {
    return theme?.[key] || fallback;
  }
  function num(key: string, fallback: number = 0): number {
    return theme?.[key] ?? fallback;
  }
  function rgba(key: string, alpha: number): string {
    const h = hex(key, "#000000").replace("#", "");
    if (h.length < 6) return `rgba(0,0,0,${alpha})`;
    const r = parseInt(h.substring(0, 2), 16);
    const g = parseInt(h.substring(2, 4), 16);
    const b = parseInt(h.substring(4, 6), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }
</script>

<div class="space-y-4">
  <!-- Dialog Preview -->
  <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
    <div class="text-xs text-zinc-400 mb-3 font-semibold">Dialog Preview</div>
    <div class="flex justify-center py-4">
      <div
        class="relative overflow-hidden"
        style="width: 320px; border-radius: {num("BorderRadius", 8)}px; border: {num("BorderWidth", 2)}px solid {rgba("BorderColor", num("BorderAlpha", 0.55))}; background: linear-gradient(180deg, {rgba("BgTop", num("BgAlpha", 0.95))} 0%, {rgba("BgBottom", num("BgAlpha", 0.95))} 100%); box-shadow: 0 4px 24px rgba(0,0,0,0.5);"
      >
        <!-- Header -->
        <div class="px-4 py-3 border-b" style="border-color: {rgba("BorderColor", 0.2)};">
          <div class="text-sm font-bold" style="color: {hex("PrimaryAccent")}">Quest Dialog Title</div>
          <div class="text-[10px] mt-0.5" style="color: {hex("TextSecondary")}">NPC subtitle line</div>
        </div>
        <!-- Body -->
        <div class="px-4 py-3 space-y-2">
          <div class="text-xs" style="color: {hex("TextPrimary")}">Main content text goes here. This is what the player reads.</div>
          <div class="text-[10px]" style="color: {hex("TextMuted")}">Empty state / muted text</div>
          <div class="text-[10px]" style="color: {hex("TextDark")}">Locked / unavailable text</div>
          <!-- Accents -->
          <div class="flex gap-2 pt-2">
            <span class="text-[10px] font-bold px-2 py-0.5 rounded" style="color: {hex("PrimaryAccent")}; border: 1px solid {rgba("PrimaryAccent", 0.4)};">Accent</span>
            <span class="text-[10px] font-bold px-2 py-0.5 rounded" style="color: {hex("SecondaryAccent")}; border: 1px solid {rgba("SecondaryAccent", 0.4)};">Info</span>
            <span class="text-[10px] font-bold px-2 py-0.5 rounded" style="color: {hex("Success")}; border: 1px solid {rgba("Success", 0.4)};">Passed</span>
            <span class="text-[10px] font-bold px-2 py-0.5 rounded" style="color: {hex("Danger")}; border: 1px solid {rgba("Danger", 0.4)};">Failed</span>
          </div>
          <!-- Currency line -->
          <div class="flex items-center gap-2 pt-2 border-t" style="border-color: {rgba("ShopSeparator", 0.3)};">
            <span class="text-[10px]" style="color: {hex("TextSecondary")}">Cost:</span>
            <span class="text-xs font-bold" style="color: {hex("CurrencyColor")}">150 shards</span>
            <span class="text-[10px]" style="color: {hex("CostCannotBuy")}">(insufficient)</span>
          </div>
        </div>
        <!-- Buttons -->
        <div class="px-4 py-3 flex gap-2 border-t" style="border-color: {rgba("BorderColor", 0.2)};">
          <button class="text-[10px] px-3 py-1 rounded font-semibold" style="background: {rgba("PrimaryAccent", 0.15)}; color: {hex("PrimaryAccent")}; border: 1px solid {rgba("PrimaryAccent", 0.4)};">Accept</button>
          <button class="text-[10px] px-3 py-1 rounded" style="color: {hex("TextSecondary")}; border: 1px solid {rgba("TextSecondary", 0.3)};">Decline</button>
        </div>
      </div>
    </div>
  </div>

  <!-- HUD Preview -->
  <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
    <div class="text-xs text-zinc-400 mb-3 font-semibold">HUD Preview</div>
    <div class="flex justify-start py-2">
      <div
        class="px-3 py-2 space-y-1"
        style="width: 240px; border-radius: 5px; background: {rgba("HudBg", num("HudBgAlpha", 0.7))}; border: 1px solid {rgba("HudBorder", 0.34)};"
      >
        <!-- Quest label -->
        <div class="text-[11px] font-bold" style="color: {hex("PrimaryAccent")}">Trial of the Void</div>
        <!-- Boss name -->
        <div class="text-[11px] italic font-bold" style="color: {hex("Danger")}">Shadow Stalker II</div>
        <!-- Timer -->
        <div class="text-sm font-mono" style="color: {hex("TextPrimary")}">02:34 / 05:00</div>
        <!-- Challenge lines -->
        <div class="flex justify-between text-[10px]" style="color: {hex("TextPrimary")}">
          <span>Speedkill</span>
          <span style="color: {hex("Success")}">— Passed</span>
        </div>
        <div class="flex justify-between text-[10px]" style="color: {hex("TextPrimary")}">
          <span>Deathless</span>
          <span style="color: {hex("Danger")}">— Failed</span>
        </div>
        <div class="flex justify-between text-[10px]" style="color: {hex("TextPrimary")}">
          <span>No Food</span>
          <span style="color: {hex("TextSecondary")}">— Active</span>
        </div>
        <!-- Progress bar -->
        <div class="pt-1">
          <div class="h-1 rounded-full overflow-hidden" style="background: {hex("PityBarBg")}">
            <div class="h-full rounded-full" style="width: 65%; background: {hex("HudProgressGreen")};"></div>
          </div>
        </div>
      </div>
    </div>
  </div>

  <!-- Color Swatches -->
  <div class="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
    <div class="text-xs text-zinc-400 mb-3 font-semibold">Color Palette</div>
    <div class="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 gap-2">
      {#each ["PrimaryAccent", "SecondaryAccent", "CurrencyColor", "Success", "Danger", "Warning", "Gold", "TextPrimary", "TextSecondary", "TextMuted", "TextDark", "TextDim", "TextWhite", "BgTop", "BgBottom", "BorderColor", "ShopSeparator", "PoolPreview", "QualityPreview", "CostCanBuy", "CostCannotBuy", "PityBarBg", "HudBg", "HudBorder", "HudProgressGreen", "HudProgressYellow", "HudProgressRed", "HudLabel", "HudValue"] as key}
      <div class="flex flex-col items-center gap-1">
        <div class="w-full h-8 rounded border border-zinc-700" style="background: {hex(key, '#000')};"></div>
        <span class="text-[8px] text-zinc-500 font-mono truncate w-full text-center">{key}</span>
      </div>
      {/each}
    </div>
  </div>
</div>
