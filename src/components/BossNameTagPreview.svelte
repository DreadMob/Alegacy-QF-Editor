<script lang="ts">
  // The boss name tag as EntityBehaviorBossNameTag draws it (Alegacy-Quest-Framework/src/Entity/Behavior/Boss/Things/):
  // a text texture over the boss's head, white medium font tinted by `color`, background `backgroundColor` at
  // `backgroundOpacity`, 3 px padding, black 2 px border at 50 %, shrinking with distance (scale capped at 1).
  import { t, type Lang } from "../lib/i18n";

  interface Props {
    color?: string;
    backgroundColor?: string;
    backgroundOpacity?: number;
    nameLangKey?: string;
    name?: string;
    resolvedName?: string;
    renderRange?: number;
    showOnlyWhenTargeted?: boolean;
    lang?: Lang;
  }
  let { color, backgroundColor, backgroundOpacity, nameLangKey = "", name = "", resolvedName = "", renderRange, showOnlyWhenTargeted = false, lang = "en" }: Props = $props();

  function hex(h: string | undefined): string | null {
    const m = /^#?([0-9a-f]{6})$/i.exec((h ?? "").trim());
    return m ? `#${m[1]}` : null;
  }
  function rgba(h: string, a: number) {
    const n = (i: number) => parseInt(h.substring(1 + i, 3 + i), 16);
    return `rgba(${n(0)},${n(2)},${n(4)},${a})`;
  }

  // attributes["color"].AsString("#ff0000"); an unparsable colour falls back to white.
  let textColor = $derived(color === undefined ? "#ff0000" : hex(color) ?? "#ffffff");
  let bg = $derived(hex(backgroundColor ?? "#000000") ?? "#000000");
  let bgAlpha = $derived(backgroundOpacity ?? 0.35);
  let range = $derived(renderRange ?? 80);
  // nameLangKey wins (its translation, else the key itself), then the plain `name`; nothing → no tag at all.
  let text = $derived(nameLangKey ? (resolvedName || nameLangKey) : name);
</script>

<div class="flex flex-col items-center gap-2 py-3">
  {#if text}
    <div
      class="px-[3px] py-[3px] rounded-[1px] text-base leading-tight"
      style="background: {rgba(bg, bgAlpha)}; color: {textColor}; border: 2px solid rgba(0,0,0,0.5);"
    >{text}</div>
  {:else}
    <div class="text-[10px] text-zinc-500 italic">{t("nametag.noText", lang)}</div>
  {/if}
  <div class="w-12 h-16 rounded-t-full bg-zinc-700 border border-zinc-600"></div>
  <div class="text-[9px] text-zinc-500 text-center max-w-[260px] leading-snug">
    {t("nametag.range", lang).replace("{0}", String(range))}{#if showOnlyWhenTargeted} · {t("nametag.targeted", lang)}{/if}
    <br />{t("nametag.suffixNote", lang)}
  </div>
</div>
