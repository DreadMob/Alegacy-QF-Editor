<script lang="ts">
  // Encounter HUD drawn the way the game draws it (see src/lib/encounterHud.ts for the framework sources).
  import { t, type Lang } from "../lib/i18n";
  import {
    drawEncounterHud, resolveHudTheme, sampleSnapshot, makeLangLookup, HudText, ignoredThemeKeys,
    IGNORED_ELEMENT_FIELDS, IGNORED_HUD_FIELDS, ELEMENT_FIELD_USE, ELEMENT_TYPES, THEME_RENAMED, Status,
    type HudTheme, type HudDefinition, type EncounterLike, type ElementBox,
  } from "../lib/encounterHud";

  interface Props {
    hud: HudDefinition | null | undefined;
    /** the whole encounter definition (difficulties, waves, prefix…); hud is read from `hud` */
    encounter?: EncounterLike;
    encounterId?: string;
    locPrefix?: string;
    packThemes?: Record<string, HudTheme>;
    mobNames?: Record<string, string>;
    localizationData?: Record<string, Record<string, string>>;
    lang?: Lang;
    selectedIdx?: number;
    onSelect?: (idx: number) => void;
  }

  let {
    hud, encounter, encounterId = "", locPrefix = "", packThemes = {}, mobNames = {},
    localizationData = {}, lang = "en", selectedIdx = -1, onSelect,
  }: Props = $props();

  const STATES = [
    { v: Status.Preparing, key: "hudpreview.statePreparing" },
    { v: Status.Active, key: "hudpreview.stateActive" },
    { v: Status.Completed, key: "hudpreview.stateCompleted" },
    { v: Status.Failed, key: "hudpreview.stateFailed" },
    { v: Status.Cooldown, key: "hudpreview.stateCooldown" },
  ];

  let status = $state<number>(Status.Active);
  let bossWave = $state(true);
  let challenges = $state(true);
  let players = $state(3);
  let modifier = $state("");

  let canvas = $state<HTMLCanvasElement | null>(null);
  let boxes = $state<ElementBox[]>([]);
  let size = $state({ w: 0, h: 0 });

  let def = $derived<EncounterLike>({ ...(encounter ?? {}), encounterId: encounter?.encounterId ?? encounterId, localizationPrefix: encounter?.localizationPrefix ?? locPrefix, hud: hud ?? null });
  let resolved = $derived(resolveHudTheme(hud ?? undefined, packThemes));
  let L = $derived(makeLangLookup(localizationData, lang));
  let text = $derived(new HudText(L, def));
  let snap = $derived(sampleSnapshot(def, { status, bossWave, players, challenges, modifier }));

  function mobName(code: string): string | null {
    if (mobNames[code]) return mobNames[code];
    const i = code.indexOf(":");
    const domain = i > 0 ? code.substring(0, i) : "game";
    let path = i > 0 ? code.substring(i + 1) : code;
    while (path) {
      const v = L(`${domain}:item-creature-${path}`);
      if (v) return v;
      const cut = path.lastIndexOf("-");
      if (cut <= 0) break;
      path = path.substring(0, cut);
    }
    // MobLocalizationUtils falls back to a name made from the code itself, never to "mob:<code>".
    return i > 0 ? code.substring(i + 1) : code;
  }

  $effect(() => {
    const c = canvas;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const opts = { text, mobName };
    const m = drawEncounterHud(ctx, def, resolved.theme, snap, opts, true);
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.max(1, Math.ceil(m.width * dpr));
    c.height = Math.max(1, Math.ceil(m.height * dpr));
    c.style.width = `${m.width}px`;
    c.style.height = `${m.height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, m.width, m.height);
    const r = drawEncounterHud(ctx, def, resolved.theme, snap, opts);
    boxes = r.boxes;
    size = { w: r.width, h: r.height };
  });

  function onCanvasClick(e: MouseEvent) {
    if (!canvas) return;
    const y = e.clientY - canvas.getBoundingClientRect().top;
    const hit = boxes.find((b) => y >= b.y && y < b.y + b.h);
    if (hit) onSelect?.(hit.index);
  }

  let selectedBox = $derived(boxes.find((b) => b.index === selectedIdx));
  let selectedType = $derived(hud?.elements?.[selectedIdx]?.type ?? "");
  let selectedHidden = $derived(selectedIdx >= 0 && !!hud?.elements?.[selectedIdx] && !selectedBox);

  /** Config the game does not read, listed so nobody tunes it expecting a change. */
  let ignored = $derived.by(() => {
    const out: string[] = [];
    for (const k of IGNORED_HUD_FIELDS) if (hud && k in hud) out.push(`hud.${k}`);
    if (hud?.style && !hud.theme) out.push(t("hudpreview.styleDeprecated", lang));
    (hud?.elements ?? []).forEach((el, i) => {
      const type = (el?.type ?? "").toLowerCase();
      if (type && !ELEMENT_TYPES.includes(type)) out.push(`#${i + 1} type "${el.type}" — ${t("hudpreview.unknownType", lang)}`);
      for (const k of IGNORED_ELEMENT_FIELDS) if (el && k in el) out.push(`#${i + 1} ${el.type}.${k}`);
      for (const [field, types] of Object.entries(ELEMENT_FIELD_USE))
        if (el && el[field] !== undefined && el[field] !== null && el[field] !== "" && !types.includes(type) && !(field === "fontScale" && el[field] === 1))
          out.push(`#${i + 1} ${el.type}.${field}`);
    });
    const pack = packThemes[resolved.name];
    for (const k of ignoredThemeKeys(pack)) out.push(`theme "${resolved.name}".${k}${THEME_RENAMED[k] ? ` → ${THEME_RENAMED[k]}` : ""}`);
    return out;
  });
</script>

<div class="space-y-2">
  <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] text-zinc-400">
    <label class="flex items-center gap-1">{t("hudpreview.state", lang)}
      <select bind:value={status} class="text-[10px] bg-zinc-950 border border-zinc-800 rounded px-1 py-0.5 text-zinc-200">
        {#each STATES as s}<option value={s.v}>{t(s.key, lang)}</option>{/each}
      </select>
    </label>
    <label class="flex items-center gap-1"><input type="checkbox" bind:checked={bossWave} />{t("hudpreview.bossWave", lang)}</label>
    <label class="flex items-center gap-1"><input type="checkbox" bind:checked={challenges} />{t("hudpreview.challenges", lang)}</label>
    <label class="flex items-center gap-1">{t("hudpreview.players", lang)}
      <input type="number" min="0" max="6" bind:value={players} class="w-10 text-[10px] bg-zinc-950 border border-zinc-800 rounded px-1 py-0.5 text-zinc-200" />
    </label>
    <label class="flex items-center gap-1">{t("hudpreview.modifier", lang)}
      <input type="text" bind:value={modifier} placeholder="—" class="w-28 text-[10px] bg-zinc-950 border border-zinc-800 rounded px-1 py-0.5 text-zinc-200" />
    </label>
  </div>

  {#if hud?.enabled === false}
    <div class="text-[10px] text-zinc-500 italic text-center py-6">{t("hudpreview.disabled", lang)}</div>
  {:else if status === Status.Failed}
    <div class="text-[10px] text-zinc-500 italic text-center py-6">{t("hudpreview.failedHidden", lang)}</div>
  {:else}
    <!-- dark world-ish backdrop: the panel is drawn over the game view, top-left, 10 px from the corner -->
    <div class="rounded p-[10px] overflow-x-auto" style="background: linear-gradient(160deg, #3b4a3a, #27302a 60%, #1b211d);">
      <div class="relative inline-block align-top">
        <canvas bind:this={canvas} onclick={onCanvasClick} class="block cursor-pointer"></canvas>
        {#if selectedBox}
          <div class="absolute left-0 pointer-events-none ring-2 ring-amber-400 rounded-sm" style="top: {selectedBox.y}px; height: {selectedBox.h}px; width: {size.w}px;"></div>
        {/if}
      </div>
    </div>
    {#if selectedHidden}
      <div class="text-[10px] text-amber-300/80">{t("hudpreview.selectedNotDrawn", lang).replace("{0}", selectedType)}</div>
    {/if}
    {#if !hud?.elements?.length}
      <div class="text-[10px] text-zinc-500">{t("hudpreview.fallbackLayout", lang)}</div>
    {/if}
  {/if}

  <div class="text-[10px] text-zinc-500 leading-snug space-y-0.5">
    <div>
      {t("hudpreview.theme", lang)}: <span class="font-mono text-zinc-300">{resolved.name}</span>
      — {resolved.source === "pack" ? t("hudpreview.themePack", lang) : resolved.source === "builtin" ? t("hudpreview.themeBuiltin", lang) : t("hudpreview.themeUnknown", lang)}
    </div>
    <div>{t("hudpreview.sampleNote", lang)}</div>
    <div>{t("hudpreview.approxNote", lang)}</div>
  </div>

  {#if ignored.length}
    <div class="text-[10px] border border-amber-900/60 bg-amber-950/30 rounded px-2 py-1.5">
      <div class="text-amber-300 font-semibold mb-0.5">{t("hudpreview.ignoredTitle", lang)}</div>
      <ul class="font-mono text-amber-200/80 space-y-0.5">
        {#each ignored as line}<li>{line}</li>{/each}
      </ul>
    </div>
  {/if}
</div>
