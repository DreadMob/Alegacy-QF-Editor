<script lang="ts">
  interface HudElement {
    type: string;
    enabled?: boolean;
    textKey?: string;
    textColor?: string;
    color?: string;
    fontScale?: number;
    position?: string;
    offsetY?: number;
    offsetX?: number;
    icon?: string;
    showIf?: string;
    showLimit?: boolean;
    showTimer?: boolean;
    showStatus?: boolean;
    showProgress?: boolean;
    showAbilityCode?: boolean;
    showOnlyDuringBossWave?: boolean;
    countdown?: boolean;
    format?: string;
    softResetKey?: string;
    softResetFallback?: string;
    statusKeys?: Record<string, string>;
    statusFallbacks?: Record<string, string>;
  }

  interface HudDef {
    enabled?: boolean;
    theme?: string;
    showPlayerBoard?: boolean;
    elements?: HudElement[];
  }

  interface ThemeColors {
    bgTop?: string; bgBottom?: string; bgAlpha?: number;
    border?: string; borderAlpha?: number;
    textPrimary?: string; textSecondary?: string;
    accent?: string; accentSecondary?: string;
    danger?: string; success?: string;
    bossName?: string; barBg?: string; barFill?: string; barFillLow?: string;
    parchment?: string; challengePassed?: string; challengePending?: string;
  }

  interface ThemeFonts { label?: number; value?: number; timer?: number; bossName?: number; }
  interface ThemeLayout {
    lineHeight?: number; headerHeight?: number; barHeight?: number; barWidth?: number;
    iconSize?: number; iconGap?: number; headerGap?: number; dividerGap?: number;
    playerListGap?: number; playerRowHeight?: number;
    modifierHeight?: number; modifierGap?: number;
    tierLabelHeight?: number; tierLabelGap?: number;
    bossNameLineHeight?: number; bossNameGap?: number;
    timerLineHeight?: number; timerGap?: number;
  }

  interface Theme {
    frame?: string; frameSymbol?: string; panelWidth?: number; padding?: number;
    textShadow?: boolean; colors?: ThemeColors; fonts?: ThemeFonts; layout?: ThemeLayout;
  }

  interface Props {
    hud: HudDef;
    theme?: Theme;
    encounterId?: string;
    locPrefix?: string;
    localizationData?: Record<string, Record<string, string>>;
    lang?: string;
    selectedIdx?: number;
    onSelect?: (idx: number) => void;
  }

  let {
    hud, theme, encounterId = "", locPrefix = "",
    localizationData = {}, lang = "en",
    selectedIdx = -1, onSelect,
  }: Props = $props();

  const DEFAULT_THEME: Theme = {
    frame: "cartouche", frameSymbol: "ankh", panelWidth: 260, padding: 10, textShadow: false,
    colors: {
      bgTop: "#2E2419", bgBottom: "#1F1810", bgAlpha: 0.95,
      border: "#A86E3C", borderAlpha: 0.90,
      textPrimary: "#E9DDCE", textSecondary: "#C9B79C",
      accent: "#F0C86A", accentSecondary: "#D49D5A",
      danger: "#CD665C", success: "#6EC86E",
      bossName: "#CD665C", barBg: "#1A1208", barFill: "#C58948", barFillLow: "#CD665C",
      parchment: "#E9DDCE", challengePassed: "#6EC86E", challengePending: "#808080",
    },
    fonts: { label: 12, value: 13, timer: 14, bossName: 14 },
    layout: {
      lineHeight: 20, headerHeight: 24, barHeight: 12, barWidth: 180,
      iconSize: 14, iconGap: 6, headerGap: 6, dividerGap: 4,
      playerListGap: 8, playerRowHeight: 18,
      modifierHeight: 17, modifierGap: 4,
      tierLabelHeight: 16, tierLabelGap: 4,
      bossNameLineHeight: 16, bossNameGap: 4,
      timerLineHeight: 22, timerGap: 2,
    }
  };

  let effectiveTheme = $derived({
    ...DEFAULT_THEME,
    ...theme,
    colors: { ...DEFAULT_THEME.colors, ...theme?.colors },
    fonts: { ...DEFAULT_THEME.fonts, ...theme?.fonts },
    layout: { ...DEFAULT_THEME.layout, ...theme?.layout },
  });

  function resolveLoc(key: string): string {
    if (!key) return "";
    const bareKey = key.includes(":") ? key.substring(key.indexOf(":") + 1) : key;
    const locale = lang === "ru" ? "ru" : "en";
    const locMap = localizationData[locale];
    if (locMap) {
      if (locMap[key]) return locMap[key];
      if (locMap[bareKey]) return locMap[bareKey];
    }
    for (const loc of Object.values(localizationData)) {
      if (loc[key]) return loc[key];
      if (loc[bareKey]) return loc[bareKey];
    }
    return bareKey;
  }

  function hexToRgba(hex: string, alpha: number): string {
    const h = (hex || "#000000").replace("#", "");
    if (h.length < 6) return `rgba(0,0,0,${alpha})`;
    const r = parseInt(h.substring(0, 2), 16);
    const g = parseInt(h.substring(2, 4), 16);
    const b = parseInt(h.substring(4, 6), 16);
    return `rgba(${r},${g},${b},${alpha})`;
  }

  function elColor(el: HudElement, themeKey: string): string {
    const c = (effectiveTheme.colors as Record<string, any>)?.[themeKey];
    return String(el?.color || el?.textColor || c || "#FFFFFF");
  }

  // Sample snapshot data for preview
  const sampleSnapshot = {
    encounterId: encounterId || "encounter:preview",
    status: 2, // Active
    bossName: "Shadow Stalker",
    bossHealthPercent: 0.65,
    difficultyId: "albase:tier-tier2-name",
    modifierName: lang === "ru" ? "Стеклянная Пушка" : "Glass Cannon",
    elapsedMs: 154000,
    speedkillLimitMs: 300000,
    currentWave: 1,
    totalWaves: 3,
    aliveParticipants: 3,
    totalParticipants: 4,
    aliveMobCount: 5,
    totalMobCount: 12,
    challenges: [
      { key: "speedkill", displayName: lang === "ru" ? "Скоростное убийство" : "Speedkill", status: 1, progressCurrent: 0, progressMax: 0, abilityCode: "" },
      { key: "deathless", displayName: lang === "ru" ? "Без смертей" : "Deathless", status: 0, progressCurrent: 0, progressMax: 0, abilityCode: "" },
      { key: "nofood", displayName: lang === "ru" ? "Без еды" : "No Food", status: 3, progressCurrent: 2, progressMax: 5, abilityCode: "PD-01" },
    ],
    playerEntries: [
      { name: "Player1", damageDealt: 4520, deaths: 0, isAlive: true },
      { name: "Player2", damageDealt: 3210, deaths: 1, isAlive: true },
      { name: "Player3", damageDealt: 1890, deaths: 0, isAlive: false },
    ],
  };

  function formatTime(ms: number): string {
    const totalSec = Math.floor(ms / 1000);
    return `${Math.floor(totalSec / 60)}:${(totalSec % 60).toString().padStart(2, "0")}`;
  }

  function getChallengeStatusText(status: number, el: HudElement): string {
    const keys = el.statusKeys || {};
    const fallbacks = el.statusFallbacks || {};
    const statusMap: Record<number, [string, string, string]> = {
      0: ["active", keys.active || "", fallbacks.active || (lang === "ru" ? "активно" : "active")],
      1: ["passed", keys.passed || "", fallbacks.passed || (lang === "ru" ? "выполнено" : "passed")],
      2: ["failed", keys.failed || "", fallbacks.failed || (lang === "ru" ? "провалено" : "failed")],
      3: ["pending", keys.pending || "", fallbacks.pending || (lang === "ru" ? "ожидание" : "pending")],
    };
    const [, key, fallback] = statusMap[status] || statusMap[0];
    if (key) {
      const resolved = resolveLoc(key);
      if (resolved && resolved !== key.split(":").pop()) return resolved;
    }
    return fallback;
  }

  function getChallengeColor(status: number): string {
    if (status === 1) return effectiveTheme.colors?.challengePassed || "#22C55E";
    if (status === 2) return effectiveTheme.colors?.danger || "#EF4444";
    return effectiveTheme.colors?.challengePending || "#9CA3AF";
  }

  function shouldShow(el: HudElement): boolean {
    if (el.enabled === false) return false;
    if (!el.showIf) return true;
    for (const cond of el.showIf.split(",")) {
      const c = cond.trim().toLowerCase();
      if (c === "bosswave" && !sampleSnapshot.bossHealthPercent) return false;
      if (c === "haschallenges" && sampleSnapshot.challenges.length === 0) return false;
      if (c === "hasmodifier" && !sampleSnapshot.modifierName) return false;
      if (c === "hasboss" && !sampleSnapshot.bossName) return false;
    }
    return true;
  }

  let panelWidth = $derived(effectiveTheme.panelWidth || 260);
  let pad = $derived(effectiveTheme.padding || 10);
  let layout = $derived(effectiveTheme.layout || DEFAULT_THEME.layout!);
  let colors = $derived(effectiveTheme.colors || DEFAULT_THEME.colors!);
  let fonts = $derived(effectiveTheme.fonts || DEFAULT_THEME.fonts!);
  let hasShadow = $derived(effectiveTheme.textShadow || false);
  let textShadowStyle = $derived(hasShadow ? 'text-shadow: 1px 1px 0 rgba(0,0,0,0.8);' : '');

  let bgStyle = $derived(
    `background: linear-gradient(180deg, ${hexToRgba(colors.bgTop!, colors.bgAlpha ?? 0.95)} 0%, ${hexToRgba(colors.bgBottom!, colors.bgAlpha ?? 0.95)} 100%);` +
    `border: 1px solid ${hexToRgba(colors.border!, colors.borderAlpha ?? 0.5)};` +
    `border-radius: 6px; box-shadow: 0 4px 16px rgba(0,0,0,0.5);`
  );

  let elements = $derived(hud?.elements || []);
  let titleEl = $derived(elements.find(e => e.type === "title"));
  let diffEl = $derived(elements.find(e => e.type === "difficulty-badge"));
  let titleText = $derived.by(() => {
    if (!titleEl) return encounterId || "Encounter";
    if (titleEl.textKey === "{difficulty}") {
      return resolveLoc(sampleSnapshot.difficultyId) || "Tier II";
    }
    return resolveLoc(titleEl.textKey || "") || titleEl.textKey || encounterId || "Encounter";
  });
  let diffText = $derived(diffEl ? resolveLoc(diffEl.textKey || sampleSnapshot.difficultyId || "") || "II" : "");

  let bodyElements = $derived(elements.filter(e => e.type !== "title" && e.type !== "difficulty-badge"));
</script>

<div class="flex justify-center py-2">
  <div
    class="relative select-none"
    style="width: {panelWidth}px; {bgStyle}"
  >
    <div class="space-y-0" style="padding: {pad}px;">
      <!-- Title header -->
      {#if titleEl || diffEl}
        <div
          class="relative flex items-center rounded mb-1.5"
          style="height: {layout.headerHeight ?? 24}px; background: ${hexToRgba(colors.accentSecondary!, 0.4)}; border: 1px solid ${hexToRgba(colors.accent!, 0.5)}; border-radius: 4px;"
        >
          <div class="flex items-center justify-center" style="width: 28px; height: 100%;">
            <span style="color: {colors.accent}; font-size: 10px;">{effectiveTheme.frameSymbol || "◆"}</span>
          </div>
          <span
            class="font-bold flex-1 text-center"
            style="color: {colors.accent}; font-size: {Math.round((fonts.label ?? 12) * (titleEl?.fontScale ?? 1.2))}px; {hasShadow ? 'text-shadow: 1px 1px 0 rgba(0,0,0,0.8);' : ''}"
          >{titleText}</span>
          {#if diffText}
            <span class="text-[10px] font-bold px-1.5 py-0.5 rounded mr-1" style="color: {colors.accent}; border: 1px solid {hexToRgba(colors.accent!, 0.4)};">{diffText}</span>
          {/if}
        </div>
      {/if}

      <!-- Body elements -->
      {#each bodyElements as el, i (i)}
        {#if shouldShow(el)}
          {@const realIdx = elements.indexOf(el)}
          <div
            class="relative cursor-pointer transition-all"
            class:ring-2={selectedIdx === realIdx}
            class:ring-cyan-400={selectedIdx === realIdx}
            class:ring-offset-0={selectedIdx === realIdx}
            class:rounded={selectedIdx === realIdx}
            onclick={() => onSelect?.(realIdx)}
            role="button"
            tabindex="0"
            onkeydown={(e) => { if (e.key === 'Enter') onSelect?.(realIdx); }}
          >
            {#if el.type === "modifier"}
              <div class="flex items-center gap-1.5" style="height: {(layout.modifierHeight ?? 17) + (layout.modifierGap ?? 4)}px;">
                <svg width="10" height="10" viewBox="0 0 10 10" style="margin-top: -2px;">
                  <polygon points="5,0 10,5 5,10 0,5" fill="{elColor(el, 'accentSecondary')}" opacity="0.9" />
                </svg>
                <span class="font-bold truncate" style="color: {elColor(el, 'accentSecondary')}; opacity: 0.9; font-size: {fonts.label ?? 12}px; {textShadowStyle}">{sampleSnapshot.modifierName}</span>
              </div>

            {:else if el.type === "tier-label"}
              <div class="font-bold" style="color: {elColor(el, 'textSecondary')}; opacity: 0.9; font-size: 13px; height: {(layout.tierLabelHeight ?? 16) + (layout.tierLabelGap ?? 4)}px; {textShadowStyle}">
                {resolveLoc(sampleSnapshot.difficultyId) || "Tier II"}
              </div>

            {:else if el.type === "boss-name"}
              <div class="flex items-center" style="min-height: {(layout.bossNameLineHeight ?? 16) + (layout.bossNameGap ?? 4)}px;">
                {#if el.icon}
                  <span class="mr-1.5" style="color: {elColor(el, 'bossName')}; font-size: 14px;">{el.icon === "tombstone" ? "⚰" : "◆"}</span>
                {/if}
                <span class="italic font-bold flex-1" style="color: {elColor(el, 'bossName')}; opacity: 0.95; font-size: {fonts.bossName ?? 14}px; {textShadowStyle}">{sampleSnapshot.bossName}</span>
                {#if el.showTimer}
                  <span class="font-bold font-mono" style="color: {colors.textPrimary}; font-size: {fonts.timer ?? 14}px; {textShadowStyle}">{formatTime(sampleSnapshot.elapsedMs)}</span>
                {/if}
              </div>

            {:else if el.type === "fight-timer"}
              <div class="font-bold font-mono" style="color: {elColor(el, 'textPrimary')}; opacity: 0.95; font-size: {fonts.timer ?? 14}px; height: {(layout.timerLineHeight ?? 22) + (layout.timerGap ?? 2)}px; {textShadowStyle}">
                {formatTime(sampleSnapshot.elapsedMs)}{#if el.showLimit}/{formatTime(sampleSnapshot.speedkillLimitMs)}{/if}
              </div>

            {:else if el.type === "boss-health-bar"}
              <div style="height: {(layout.lineHeight ?? 20) + (layout.barHeight ?? 12) + 4}px;">
                <div class="flex items-center mb-1">
                  {#if el.icon || effectiveTheme.frameSymbol}
                    <span class="mr-1.5" style="color: {colors.accent}; font-size: 12px;">{el.icon || effectiveTheme.frameSymbol || "◆"}</span>
                  {/if}
                  <span class="font-bold" style="color: {colors.accent}; font-size: 13px; {textShadowStyle}">{sampleSnapshot.bossName}</span>
                </div>
                <div class="flex items-center gap-2">
                  <div class="rounded-full overflow-hidden" style="width: {Math.min(layout.barWidth ?? 180, panelWidth - pad * 2 - 40)}px; height: {layout.barHeight ?? 12}px; background: {colors.barBg};">
                    <div class="h-full rounded-full" style="width: {sampleSnapshot.bossHealthPercent * 100}%; background: {sampleSnapshot.bossHealthPercent < 0.25 ? colors.barFillLow : colors.barFill};"></div>
                  </div>
                  <span style="color: {colors.parchment}; font-size: 11px;">{Math.round(sampleSnapshot.bossHealthPercent * 100)}%</span>
                </div>
              </div>

            {:else if el.type === "challenge-list"}
              <div class="space-y-0">
                {#each sampleSnapshot.challenges as ch}
                  <div class="flex items-center" style="height: {(layout.lineHeight ?? 20) * (el.fontScale ?? 1)}px;">
                    <span class="mr-1.5" style="color: {getChallengeColor(ch.status)}; font-size: 12px;">
                      {ch.status === 1 ? "✓" : ch.status === 2 ? "✗" : ch.status === 3 ? "○" : "●"}
                    </span>
                    <span style="color: {colors.parchment}; font-size: {Math.round(13 * (el.fontScale ?? 1))}px; {textShadowStyle}">{ch.displayName}</span>
                    {#if el.showStatus !== false}
                      <span class="ml-2" style="color: {getChallengeColor(ch.status)}; font-size: {Math.round(13 * (el.fontScale ?? 1))}px;">— {getChallengeStatusText(ch.status, el)}</span>
                    {/if}
                    {#if el.showProgress && ch.progressMax > 0}
                      <span class="ml-1" style="color: {getChallengeColor(ch.status)}; font-size: 11px;">({ch.progressCurrent}/{ch.progressMax})</span>
                    {/if}
                    {#if el.showAbilityCode && ch.abilityCode}
                      <span class="ml-1" style="color: {colors.textSecondary}; font-size: 10px;">({ch.abilityCode})</span>
                    {/if}
                  </div>
                {/each}
              </div>

            {:else if el.type === "wave-counter"}
              <div style="color: {elColor(el, 'textPrimary')}; font-size: {Math.round((fonts.value ?? 13) * (el.fontScale ?? 1))}px; height: {(layout.lineHeight ?? 20) * (el.fontScale ?? 1)}px; {textShadowStyle}">
                {lang === "ru" ? "Волна" : "Wave"} {sampleSnapshot.currentWave + 1}/{sampleSnapshot.totalWaves}
              </div>

            {:else if el.type === "alive-players"}
              <div style="color: {elColor(el, 'textPrimary')}; font-size: {Math.round((fonts.value ?? 13) * (el.fontScale ?? 1))}px; height: {(layout.lineHeight ?? 20) * (el.fontScale ?? 1)}px; {textShadowStyle}">
                {sampleSnapshot.aliveParticipants}/{sampleSnapshot.totalParticipants} {lang === "ru" ? "живы" : "alive"}
              </div>

            {:else if el.type === "timer"}
              <div class="font-mono" style="color: {elColor(el, 'textPrimary')}; font-size: {Math.round((fonts.timer ?? 14) * (el.fontScale ?? 1))}px; height: {(layout.lineHeight ?? 20) * (el.fontScale ?? 1)}px; {textShadowStyle}">
                {el.countdown ? formatTime(Math.max(0, (sampleSnapshot.speedkillLimitMs) - sampleSnapshot.elapsedMs)) : formatTime(sampleSnapshot.elapsedMs)}
              </div>

            {:else if el.type === "mob-counter"}
              <div style="color: {elColor(el, 'textPrimary')}; font-size: {Math.round((fonts.value ?? 13) * (el.fontScale ?? 1))}px; height: {(layout.lineHeight ?? 20) * (el.fontScale ?? 1)}px; {textShadowStyle}">
                {sampleSnapshot.aliveMobCount} {lang === "ru" ? "мобов" : "mobs"}
              </div>

            {:else if el.type === "custom-text"}
              <div style="color: {elColor(el, 'textPrimary')}; font-size: {Math.round((fonts.value ?? 13) * (el.fontScale ?? 1))}px; height: {(layout.lineHeight ?? 20) * (el.fontScale ?? 1)}px; {textShadowStyle}">
                {el.textKey ? resolveLoc(el.textKey) : el.format || "Custom text"}
              </div>

            {:else if el.type === "difficulty-badge"}
              <!-- handled in header -->
            {:else}
              <div class="text-zinc-500 text-[10px] italic" style="height: {(layout.lineHeight ?? 20) * (el.fontScale ?? 1)}px;">
                [{el.type}]
              </div>
            {/if}
          </div>

          <!-- Divider between groups -->
          {#if i < bodyElements.length - 1 && el.type !== "modifier" && el.type !== "tier-label" && el.type !== "boss-name" && el.type !== "fight-timer"}
            <div style="height: 1px; background: {hexToRgba(colors.accentSecondary!, 0.5)}; margin: {(layout.dividerGap ?? 4) / 2}px 0;"></div>
          {/if}
        {/if}
      {/each}

      <!-- Player board -->
      {#if hud?.showPlayerBoard && sampleSnapshot.playerEntries.length > 0}
        <div style="height: 1px; background: {hexToRgba(colors.accentSecondary!, 0.5)}; margin: {(layout.dividerGap ?? 4)}px 0;"></div>
        <div class="space-y-0.5">
          {#each sampleSnapshot.playerEntries as pe}
            <div class="flex items-center text-[10px]" style="height: {(layout.playerRowHeight ?? 18)}px;">
              <span class="flex-1 truncate" style="color: {colors.textPrimary};">{pe.name}</span>
              <span style="color: {colors.accent}; width: 55px; text-align: right;">{pe.damageDealt.toLocaleString()}</span>
              <span style="color: {pe.deaths > 0 ? colors.danger : colors.textSecondary}; width: 45px; text-align: right;">{pe.deaths}†</span>
              <span style="color: {pe.isAlive ? colors.success : colors.danger}; width: 12px; text-align: center;">{pe.isAlive ? "●" : "○"}</span>
            </div>
          {/each}
        </div>
      {/if}
    </div>
  </div>
</div>
