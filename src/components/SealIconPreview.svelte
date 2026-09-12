<script lang="ts">
  // Seal icon preview rendered as SVG, mimicking the Cairo-drawn seal icons from the game.
  // Based on PlayerProfileDrawing.SealIcon.cs and individual icon drawing functions.

  interface Props {
    sealIcon?: string;
    size?: number;
    selected?: boolean;
    onclick?: () => void;
  }

  let { sealIcon = "diamond", size = 64, selected = false, onclick }: Props = $props();

  // Normalize icon code
  let iconCode = $derived((sealIcon || "diamond").trim().toLowerCase());

  // Known seal icon types
  export const SEAL_ICONS = [
    { code: "sword", label: "Sword" },
    { code: "crown", label: "Crown" },
    { code: "flame", label: "Flame" },
    { code: "shield", label: "Shield" },
    { code: "oath", label: "Oath" },
    { code: "scroll", label: "Scroll" },
    { code: "diamond", label: "Diamond" },
  ];

  // SVG viewBox is 0 0 100 100, center at 50,50
  // Seal frame: outer diamond at s=42.5 (0.85*50), inner diamond at s=31 (0.62*50)
  const cx = 50;
  const cy = 50;
  const outerS = 42.5;
  const innerS = 31;
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
<div
  class="seal-preview {selected ? 'selected' : ''}"
  style="width: {size}px; height: {size}px;"
  {onclick}
  role={onclick ? "button" : undefined}
  tabindex={onclick ? 0 : undefined}
  onkeydown={onclick ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onclick(); } } : undefined}
>
  <svg viewBox="0 0 100 100" width={size} height={size} class="seal-svg">
    <defs>
      <linearGradient id="seal-silver" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#ebeef0" />
        <stop offset="35%" stop-color="#b8c0cc" />
        <stop offset="65%" stop-color="#8c94a6" />
        <stop offset="100%" stop-color="#e0e4ed" />
      </linearGradient>
      <clipPath id="seal-clip">
        <polygon points="{cx},{cy - innerS} {cx + innerS},{cy} {cx},{cy + innerS} {cx - innerS},{cy}" />
      </clipPath>
    </defs>

    <!-- Outer diamond (silver frame) -->
    <polygon
      points="{cx},{cy - outerS} {cx + outerS},{cy} {cx},{cy + outerS} {cx - outerS},{cy}"
      fill="url(#seal-silver)"
      stroke="#f2f4f8"
      stroke-width="2.5"
      stroke-opacity="0.9"
    />

    <!-- Inner diamond (dark background) -->
    <polygon
      points="{cx},{cy - innerS} {cx + innerS},{cy} {cx},{cy + innerS} {cx - innerS},{cy}"
      fill="#0f1214"
      fill-opacity="0.88"
      stroke="#bfc5d9"
      stroke-width="1"
      stroke-opacity="0.6"
    />

    <!-- Icon (clipped to inner diamond) -->
    <g clip-path="url(#seal-clip)" fill="#f2f4f8" fill-opacity="0.95">
      {#if iconCode === "sword"}
        <!-- SwordDown: pommel at top, blade pointing down -->
        <g stroke-linecap="round" stroke-linejoin="round">
          <!-- Blade -->
          <polygon
            points="{cx - 4.55},{cy - 5} {cx - 8.5},{cy - 9} {cx},{cy + 27.5} {cx + 8.5},{cy - 9} {cx + 4.55},{cy - 5}"
            fill="#f2f4f8"
          />
          <!-- Blade center line -->
          <line x1={cx} y1={cy - 5} x2={cx} y2={cy + 27.5} stroke="#b8c0cc" stroke-width="1" />
          <!-- Guard -->
          <line x1={cx - 14} y1={cy - 9} x2={cx + 14} y2={cy - 9} stroke="#8c94a6" stroke-width="4.5" />
          <!-- Guard dots -->
          <circle cx={cx - 14} cy={cy - 9} r="2.75" fill="#8c94a6" />
          <circle cx={cx + 14} cy={cy - 9} r="2.75" fill="#8c94a6" />
          <!-- Handle -->
          <polygon
            points="{cx - 4.4},{cy - 10} {cx - 3.6},{cy - 25} {cx + 3.6},{cy - 25} {cx + 4.4},{cy - 10}"
            fill="#594838"
          />
          <!-- Handle grip lines -->
          <line x1={cx - 3.2} y1={cy - 12.5} x2={cx + 3.2} y2={cy - 12.5} stroke="#332b22" stroke-width="0.75" />
          <line x1={cx - 3.2} y1={cy - 15} x2={cx + 3.2} y2={cy - 15} stroke="#332b22" stroke-width="0.75" />
          <line x1={cx - 3.2} y1={cy - 17.5} x2={cx + 3.2} y2={cy - 17.5} stroke="#332b22" stroke-width="0.75" />
          <!-- Pommel -->
          <circle cx={cx} cy={cy - 30} r="3.5" fill="#8c94a6" />
        </g>
      {:else if iconCode === "crown"}
        <!-- Crown -->
        <polygon
          points="{cx - 35},{cy + 10.5} {cx - 21},{cy - 17.5} {cx - 7},{cy + 7} {cx},{cy - 24.5} {cx + 7},{cy + 7} {cx + 21},{cy - 17.5} {cx + 35},{cy + 10.5} {cx + 28},{cy + 21} {cx - 28},{cy + 21}"
          fill="#f2f4f8"
        />
      {:else if iconCode === "flame"}
        <!-- Flame: outline + inner fill + golden dot -->
        <g stroke-linecap="round" stroke-linejoin="round">
          <path
            d="M {cx} {cy + 19.25} C {cx + 15.75} {cy + 15.75} {cx + 19.25} {cy - 1.75} {cx} {cy - 22.75} C {cx - 19.25} {cy - 1.75} {cx - 15.75} {cy + 15.75} {cx} {cy + 19.25} Z"
            fill="none"
            stroke="#f2f4f8"
            stroke-width="2.8"
          />
          <path
            d="M {cx} {cy + 12.25} C {cx + 8.75} {cy + 8.75} {cx + 10.5} {cy} {cx} {cy - 12.25} C {cx - 10.5} {cy} {cx - 8.75} {cy + 8.75} {cx} {cy + 12.25} Z"
            fill="#f2f4f8"
            fill-opacity="0.55"
          />
          <circle cx={cx} cy={cy - 1.75} r="4.2" fill="#f3d173" fill-opacity="0.85" />
        </g>
      {:else if iconCode === "shield" || iconCode === "oath"}
        <!-- OathSeal: shield shape with cross -->
        <g stroke-linecap="round" stroke-linejoin="round">
          <path
            d="M {cx} {cy - 15.75} L {cx + 16.8} {cy - 10.95} L {cx + 16.8} {cy + 1.75} C {cx + 16.8} {cy + 14.7} {cx} {cy + 18.2} {cx} {cy + 18.2} C {cx} {cy + 18.2} {cx - 16.8} {cy + 14.7} {cx - 16.8} {cy + 1.75} L {cx - 16.8} {cy - 10.95} Z"
            fill="#f2f4f8"
            stroke="#b8c0cc"
            stroke-width="2.45"
          />
          <!-- Cross -->
          <line x1={cx} y1={cy - 5.25} x2={cx} y2={cy + 5.25} stroke="#3a4554" stroke-width="2.1" />
          <line x1={cx - 4.2} y1={cy} x2={cx + 4.2} y2={cy} stroke="#3a4554" stroke-width="2.1" />
        </g>
      {:else if iconCode === "scroll"}
        <!-- Scroll: two vertical lines, three horizontal lines, ellipses at top/bottom -->
        <g stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="#f2f4f8" stroke-width="3.15">
          <!-- Left edge -->
          <line x1={cx - 8.75} y1={cy - 14.7} x2={cx - 8.75} y2={cy + 14.7} />
          <!-- Right edge -->
          <line x1={cx + 8.75} y1={cy - 14.7} x2={cx + 8.75} y2={cy + 14.7} />
          <!-- Text lines -->
          <line x1={cx - 5.6} y1={cy - 5.6} x2={cx + 5.6} y2={cy - 5.6} />
          <line x1={cx - 5.6} y1={cy} x2={cx + 5.6} y2={cy} />
          <line x1={cx - 5.6} y1={cy + 5.6} x2={cx + 5.6} y2={cy + 5.6} />
          <!-- Top roll (ellipse) -->
          <ellipse cx={cx} cy={cy - 14.7} rx="5.95" ry="4.55" />
          <!-- Bottom roll (ellipse) -->
          <ellipse cx={cx} cy={cy + 14.7} rx="5.95" ry="4.55" />
        </g>
      {:else}
        <!-- Diamond (default) -->
        <polygon
          points="{cx},{cy - 22.75} {cx + 22.75},{cy} {cx},{cy + 22.75} {cx - 22.75},{cy}"
          fill="#f2f4f8"
        />
        <circle cx={cx} cy={cy} r="6.3" fill="#f2d199" fill-opacity="0.5" />
      {/if}
    </g>
  </svg>
</div>

<style>
  .seal-preview {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: default;
    transition: all 0.15s;
    border-radius: 6px;
    padding: 2px;
  }
  .seal-preview.selected {
    background: rgba(245, 158, 11, 0.1);
    border: 1px solid rgba(245, 158, 11, 0.3);
    padding: 1px;
  }
  .seal-preview[role="button"] {
    cursor: pointer;
    border: 1px solid transparent;
  }
  .seal-preview[role="button"]:hover {
    background: rgba(255, 255, 255, 0.05);
    border-color: rgba(255, 255, 255, 0.1);
  }
  .seal-svg {
    display: block;
  }
</style>
