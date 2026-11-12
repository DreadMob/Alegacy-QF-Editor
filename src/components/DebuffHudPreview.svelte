<script lang="ts">
  // One icon of the status-effect HUD as the game draws it for a boss-ability stage.
  // Framework: Entity/Behavior/Boss/AbilityHelpers/BossAbilityBase.Hud.cs (RegisterStageHud: which stage fields are sent),
  // Systems/StatusEffects/StatusEffectHud.cs (70 px icons, at most 4 rows, panel at 10,260),
  // StatusEffectHud.Drawing.cs (circle, duration ring, icon lookup, stacks), StatusEffectHud.Hud.cs (hover tooltip).
  import { t, type Lang } from "../lib/i18n";
  import { STATUS_ICON_KEYS } from "../lib/statusEffectIcons";

  interface Props {
    hudColor?: string;
    hudIcon?: string;
    hudName?: string;
    debuffNameKey?: string;
    hudDurationSec?: number;
    hideFromHud?: boolean;
    /** behavior code of the ability (e.g. "bosscursestack"); picks the framework's vector icon */
    abilityCode?: string;
    lang?: Lang;
  }
  let { hudColor = "", hudIcon = "", hudName, debuffNameKey = "", hudDurationSec, hideFromHud = false, abilityCode = "", lang = "en" }: Props = $props();

  const SIZE = 70;
  const R = SIZE / 2 - 1;
  const RING = R + 3;
  // A sample moment: half of the duration left.
  const LEFT = 0.5;

  // RGBA/HexToColor: a bad or empty colour becomes #A68CFA.
  let color = $derived(/^#[0-9a-f]{6}/i.test(hudColor) ? hudColor.substring(0, 7) : "");
  let shown = $derived(color || "#A68CFA");
  let duration = $derived(Math.max(0.1, hudDurationSec ?? 3));
  let code = $derived((abilityCode || "").toLowerCase());
  // hudIcon "domain:path/file" is an image; otherwise bossdebufficons.json, then the vector icon "vsquest:<code>",
  // then the hudIcon text if it is plain ASCII, then a warning triangle.
  let isImage = $derived(!!hudIcon && hudIcon.includes(":") && hudIcon.includes("/"));
  let hasVector = $derived(!!code && STATUS_ICON_KEYS.has(code));
  let asciiText = $derived(!!hudIcon && [...hudIcon].every((c) => c >= " " && c <= "~"));
  let iconKind = $derived(isImage ? "image" : hasVector ? "vector" : asciiText ? "text" : "triangle");
  // hudIcon text is drawn only when nothing above matched and it is plain ASCII.
  let hudIconUnused = $derived(!!hudIcon && !isImage && (hasVector || !asciiText));

  let slug = $derived(code.replace(/boss/g, "").trim());
  // ResolveStageDisplayName: debuffNameKey, else "<prefix>-<slug>" with the client prefix alegacyvsquest:boss-debuff.
  let nameKey = $derived(debuffNameKey || (slug ? `alegacyvsquest:boss-debuff-${slug}` : ""));

  function arc(cx: number, cy: number, r: number, from: number, to: number) {
    const x1 = cx + r * Math.cos(from), y1 = cy + r * Math.sin(from), x2 = cx + r * Math.cos(to), y2 = cy + r * Math.sin(to);
    return `M ${x1} ${y1} A ${r} ${r} 0 ${to - from > Math.PI ? 1 : 0} 1 ${x2} ${y2}`;
  }
  const C = SIZE / 2 + 6;
</script>

{#if hideFromHud}
  <div class="text-[10px] text-zinc-500 italic py-3 text-center max-w-[240px]">{t("debuffhud.hidden", lang)}</div>
{:else}
  <div class="flex items-start gap-3 py-2">
    <svg width={SIZE + 12} height={SIZE + 12} viewBox="0 0 {SIZE + 12} {SIZE + 12}" class="flex-shrink-0">
      {#if iconKind !== "image"}
        <circle cx={C} cy={C} r={R} fill="rgba(26,20,31,0.85)" />
        <circle cx={C} cy={C} r={RING} fill="none" stroke="rgba(255,255,255,0.16)" stroke-width="3.5" />
        <path d={arc(C, C, RING, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * LEFT)} fill="none" stroke={shown} stroke-opacity="0.95" stroke-width="4.5" stroke-linecap="round" />
        <circle cx={C} cy={C} r={R} fill="none" stroke={shown} stroke-opacity="0.7" stroke-width="2" />
      {/if}
      {#if iconKind === "image"}
        <rect x="6" y="6" width={SIZE} height={SIZE} rx={SIZE / 2} fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.25)" stroke-dasharray="4 3" />
        <text x={C} y={C + 4} text-anchor="middle" font-size="10" fill="#d4d4d8">{t("debuffhud.image", lang)}</text>
        <text x="9" y="22" font-size="16" font-weight="bold" fill="white" fill-opacity="0.95">{Math.ceil(duration * LEFT)}</text>
      {:else if iconKind === "vector"}
        <text x={C} y={C + 4} text-anchor="middle" font-size="10" fill="white" fill-opacity="0.95">vsquest:{code}</text>
      {:else if iconKind === "text"}
        <text x={C} y={C + R * 0.36} text-anchor="middle" font-size={R * 1.1} font-weight="bold" fill="white" fill-opacity="0.95">{hudIcon}</text>
      {:else}
        <g fill="none" stroke="white" stroke-opacity="0.95" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
          <path d="M {C} {C - R * 0.294} L {C + R * 0.273} {C + R * 0.21} L {C - R * 0.273} {C + R * 0.21} Z" />
          <path d="M {C} {C - R * 0.084} L {C} {C + R * 0.021}" />
        </g>
        <circle cx={C} cy={C + R * 0.105} r={R * 0.047} fill="white" />
      {/if}
    </svg>
    <div class="text-[10px] leading-snug space-y-1 min-w-0">
      <div class="rounded bg-zinc-900 border border-zinc-700 px-2 py-1">
        <div class="text-zinc-500 text-[9px] uppercase">{t("debuffhud.tooltip", lang)}</div>
        <div class="font-bold font-mono break-all" style="color: {color || '#D8B4FE'}">{nameKey || "Boss Ability"}</div>
        <div class="text-zinc-400">{t("debuffhud.remaining", lang).replace("{0}", String(Math.ceil(duration * LEFT)))}</div>
      </div>
      <div class="text-zinc-500">{t("debuffhud.nameNote", lang)}</div>
      {#if !color}<div class="text-zinc-500">{t("debuffhud.colorDefault", lang)}</div>{/if}
      <div class="text-zinc-500">{t("debuffhud.durationNote", lang).replace("{0}", String(duration))}</div>
      {#if iconKind === "vector"}<div class="text-zinc-500">{t("debuffhud.vectorNote", lang)}</div>{/if}
      {#if hudName}<div class="text-amber-300/80">{t("debuffhud.hudNameIgnored", lang)}</div>{/if}
      {#if hudIconUnused}<div class="text-amber-300/80">{t(hasVector ? "debuffhud.iconByVector" : "debuffhud.nonAscii", lang).replace("{0}", hudIcon)}</div>{/if}
      <div class="text-zinc-600">{t("debuffhud.layoutNote", lang)}</div>
    </div>
  </div>
{/if}
