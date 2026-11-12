// Encounter HUD as the game draws it: a Canvas 2D port of the framework's Cairo code.
// Sources (Alegacy-Quest-Framework/src/Systems/EncounterEngine/ and ArcanumLib/src/Gui/Hud/):
//   EncounterHudPanel.cs (layout, measure, dividers, colour keys), EncounterHudPanel.Elements.cs (header, player board,
//   fallback), EncounterHudPanel.Frames.cs (frames), Renderers/EncounterHudRenderers.cs (elements),
//   EncounterHudTextResolver.cs (texts, showIf), EncounterHudTheme.cs + HudThemeResolver.cs (themes).
// Live values (boss HP, timers, players, challenges) are not known to the editor: callers build a sample snapshot.

export type HudColorKey =
  | "bgTop" | "bgBottom" | "border" | "textPrimary" | "textSecondary" | "accent" | "accentSecondary"
  | "danger" | "success" | "title" | "barBg" | "barFill" | "barFillLow" | "parchment" | "pending";

export interface HudThemeColors { [k: string]: string | number | undefined; bgAlpha?: number; borderAlpha?: number }
export interface HudThemeFonts { label?: number; value?: number; timer?: number; title?: number; [k: string]: unknown }
export interface HudThemeLayout { [k: string]: number | undefined }
export interface HudTheme {
  frame?: string; frameSymbol?: string; hideCornerSymbols?: boolean;
  panelWidth?: number; maxPanelWidth?: number; padding?: number; textShadow?: boolean;
  colors?: HudThemeColors; fonts?: HudThemeFonts; layout?: HudThemeLayout;
  [k: string]: unknown;
}

/** Fields of a theme the game reads (HudTheme / HudThemeColors / HudThemeFonts / HudThemeLayout). */
export const THEME_FIELDS = ["frame", "frameSymbol", "hideCornerSymbols", "panelWidth", "maxPanelWidth", "padding", "textShadow", "colors", "fonts", "layout"];
export const THEME_COLOR_FIELDS = ["bgTop", "bgBottom", "bgAlpha", "border", "borderAlpha", "textPrimary", "textSecondary", "accent", "accentSecondary", "danger", "success", "barBg", "barFill", "barFillLow", "parchment", "title", "pending"];
export const THEME_FONT_FIELDS = ["label", "value", "timer", "title"];
export const THEME_LAYOUT_FIELDS = ["lineHeight", "headerHeight", "barHeight", "barWidth", "iconSize", "iconGap", "headerGap", "dividerGap", "playerListGap", "playerRowHeight", "modifierHeight", "modifierGap", "tierLabelHeight", "tierLabelGap", "titleLineHeight", "titleGap", "timerLineHeight", "timerGap", "challengeRowHeight", "playerBoardMaxColumns"];
/** Old names the game no longer reads, with the field that replaced them. */
export const THEME_RENAMED: Record<string, string> = {
  "colors.bossName": "colors.title", "colors.challengePassed": "colors.success", "colors.challengePending": "colors.pending",
  "fonts.bossName": "fonts.title", "layout.bossNameLineHeight": "layout.titleLineHeight", "layout.bossNameGap": "layout.titleGap",
};

/** Theme keys the game ignores (unknown or renamed), as "colors.bossName"-style paths. */
export function ignoredThemeKeys(theme: HudTheme | undefined): string[] {
  if (!theme || typeof theme !== "object") return [];
  const out: string[] = [];
  for (const k of Object.keys(theme)) if (!THEME_FIELDS.includes(k)) out.push(k);
  const sub: [string, string[]][] = [["colors", THEME_COLOR_FIELDS], ["fonts", THEME_FONT_FIELDS], ["layout", THEME_LAYOUT_FIELDS]];
  for (const [group, known] of sub) {
    const v = theme[group];
    if (v && typeof v === "object") for (const k of Object.keys(v)) if (!known.includes(k)) out.push(`${group}.${k}`);
  }
  return out;
}

const LAYOUT_DEFAULT: Required<Record<string, number>> = {
  lineHeight: 20, headerHeight: 24, barHeight: 12, barWidth: 180, iconSize: 14, iconGap: 6, headerGap: 6, dividerGap: 4,
  playerListGap: 8, playerRowHeight: 18, modifierHeight: 17, modifierGap: 4, tierLabelHeight: 16, tierLabelGap: 4,
  titleLineHeight: 16, titleGap: 4, timerLineHeight: 22, timerGap: 2, challengeRowHeight: 18, playerBoardMaxColumns: 2,
};

// EncounterHudTheme.CreateDefault / CreateBone / CreateVoid. Their `layout` is an empty HudThemeLayout.
export const BUILTIN_THEMES: Record<string, HudTheme> = {
  default: {
    frame: "cartouche", frameSymbol: "ankh", panelWidth: 260, maxPanelWidth: 600, padding: 10, textShadow: false,
    colors: { bgTop: "#2E2419", bgBottom: "#1F1810", bgAlpha: 0.95, border: "#A86E3C", borderAlpha: 0.90, textPrimary: "#E9DDCE", textSecondary: "#C9B79C", accent: "#F0C86A", accentSecondary: "#D49D5A", danger: "#CD665C", success: "#6EC86E", title: "#CD665C", barBg: "#1A1208", barFill: "#C58948", barFillLow: "#CD665C", parchment: "#E9DDCE", pending: "#808080" },
    fonts: { label: 12, value: 13, timer: 14, title: 14 }, layout: {},
  },
  bone: {
    frame: "bone", frameSymbol: "crossbone", panelWidth: 260, maxPanelWidth: 600, padding: 10, textShadow: false,
    colors: { bgTop: "#1A1817", bgBottom: "#3C3834", bgAlpha: 0.93, border: "#8A8278", borderAlpha: 0.90, textPrimary: "#F2EBE0", textSecondary: "#C8BFB2", accent: "#F2EBE0", accentSecondary: "#C8BFB2", danger: "#B83D3D", success: "#6EC86E", title: "#B83D3D", barBg: "#1A1208", barFill: "#C8BFB2", barFillLow: "#B83D3D", parchment: "#F2EBE0", pending: "#808080" },
    fonts: { label: 12, value: 13, timer: 14, title: 14 }, layout: {},
  },
  void: {
    frame: "glass", frameSymbol: "void", panelWidth: 380, maxPanelWidth: 800, padding: 10, textShadow: true,
    colors: { bgTop: "#000000", bgBottom: "#000000", bgAlpha: 0.70, border: "#FF6B35", borderAlpha: 0.34, textPrimary: "#E5E7EB", textSecondary: "#9CA3AF", accent: "#FF6B35", accentSecondary: "#3B82F6", danger: "#EF4444", success: "#22C55E", title: "#EF4444", barBg: "#1A1208", barFill: "#C58948", barFillLow: "#CD665C", parchment: "#E5E7EB", pending: "#9CA3AF" },
    fonts: { label: 12, value: 13, timer: 14, title: 14 }, layout: {},
  },
};

function builtIn(name: string): HudTheme | null {
  const n = name.toLowerCase();
  if (n === "default" || n === "gold") return BUILTIN_THEMES.default;
  return BUILTIN_THEMES[n] ?? null;
}

function pick<T>(over: T | undefined | null, base: T | undefined): T | undefined { return over ?? base; }

function mergeTheme(base: HudTheme, over: HudTheme): HudTheme {
  const out: HudTheme = {};
  for (const k of ["frame", "frameSymbol", "hideCornerSymbols", "panelWidth", "maxPanelWidth", "padding", "textShadow"])
    out[k] = pick(over[k], base[k]);
  const colors: HudThemeColors = {};
  for (const k of THEME_COLOR_FIELDS) colors[k] = pick(over.colors?.[k], base.colors?.[k]);
  out.colors = base.colors ? colors : over.colors;
  const fonts: HudThemeFonts = {};
  for (const k of THEME_FONT_FIELDS) fonts[k] = pick(over.fonts?.[k] as number, base.fonts?.[k] as number);
  out.fonts = base.fonts ? fonts : over.fonts;
  // HudThemeLayout.Merge falls back to the layout defaults for every field when an overlay layout exists.
  if (base.layout && over.layout) {
    const layout: HudThemeLayout = {};
    for (const k of THEME_LAYOUT_FIELDS) layout[k] = over.layout[k] ?? base.layout[k] ?? LAYOUT_DEFAULT[k];
    out.layout = layout;
  } else out.layout = base.layout ?? over.layout;
  return out;
}

export interface ResolvedTheme { theme: HudTheme; name: string; source: "pack" | "builtin" | "unknown" }

/**
 * EncounterHud.ResolveTheme + HudThemeResolver.Resolve: name = hud.theme → hud.style → "default"; a pack theme
 * (config/gui/hud-themes.json, exact name) or a built-in (default/gold/bone/void, any case); a pack theme with a
 * built-in name is merged over that built-in; everything is merged over the default. An unknown name gives the default.
 */
export function resolveHudTheme(hud: { theme?: string; style?: string } | undefined, packThemes: Record<string, HudTheme>): ResolvedTheme {
  const name = (hud?.theme && hud.theme.trim()) || (hud?.style && hud.style.trim()) || "default";
  const base = BUILTIN_THEMES.default;
  let overlay: HudTheme | null = packThemes[name] ?? null;
  const source: ResolvedTheme["source"] = overlay ? "pack" : builtIn(name) ? "builtin" : "unknown";
  if (!overlay) overlay = builtIn(name);
  if (!overlay) return { theme: base, name, source };
  const b = builtIn(name);
  if (b && overlay !== b) overlay = mergeTheme(b, overlay);
  return { theme: mergeTheme(base, overlay), name, source };
}

// ── Snapshot ──

export const Status = { Idle: 0, Active: 1, Cooldown: 2, Completed: 3, Failed: 4, Preparing: 5 } as const;
export const Challenge = { OnTrack: 0, Failed: 1, PendingEnd: 2, Passed: 3 } as const;

export interface HudChallenge { key: string; displayName?: string; status: number; progressCurrent?: number; progressMax?: number; abilityCode?: string; failureReason?: string }
export interface HudPlayer { name: string; kills: number; deaths: number; damageDealt: number; isAlive: boolean; secondChanceUsed: boolean }
export interface HudSnapshot {
  encounterId: string; status: number; passive?: boolean;
  currentWave: number; totalWaves: number; difficultyId?: string | null;
  elapsedMs: number; timeLimitMs: number; speedkillLimitMs: number; cooldownRemainingMs: number;
  aliveMobCount: number; totalMobCount: number; killedMobCount: number;
  bossWave: boolean; bossHealthPercent: number; bossName?: string | null; bossPhaseKey?: string | null;
  secondaryBossWave?: boolean; secondaryBossHealthPercent?: number; secondaryBossName?: string | null;
  aliveParticipants: number; totalParticipants: number;
  playerEntries?: HudPlayer[] | null; challenges?: HudChallenge[] | null; modifierName?: string | null;
}

export interface HudElement {
  type?: string; enabled?: boolean; textKey?: string; format?: string; fontScale?: number; icon?: string;
  textColor?: string; color?: string; iconColor?: string; showBar?: boolean; showIf?: string;
  showOnlyDuringBossWave?: boolean; countdown?: boolean; showElapsed?: boolean; elapsedTextKey?: string; elapsedFormat?: string;
  showLimit?: boolean; softResetKey?: string; softResetFallback?: string; showTimer?: boolean; italic?: boolean;
  showStatus?: boolean; showProgress?: boolean; showAbilityCode?: boolean;
  statusKeys?: Record<string, string>; statusFallbacks?: Record<string, string>;
  [k: string]: unknown;
}
export interface HudDefinition {
  enabled?: boolean; theme?: string; style?: string; panelWidth?: number; maxPanelWidth?: number;
  showPlayerBoard?: boolean; playerBoardPosition?: string; elements?: HudElement[]; [k: string]: unknown;
}
export interface EncounterLike { encounterId?: string; localizationPrefix?: string; mode?: { localizationPrefix?: string; [k: string]: unknown } | null; difficulties?: Record<string, { nameKey?: string }>; endlessMode?: boolean; endlessPool?: { difficulties?: Record<string, { nameKey?: string }>; baseDifficultyNameKey?: string }; hud?: HudDefinition | null; [k: string]: unknown }

/** Element fields the game never reads for any element type. */
export const IGNORED_ELEMENT_FIELDS = ["position", "offsetX", "offsetY"];
/** HUD-level fields the game never reads (only `style` as a deprecated fallback for `theme`). */
export const IGNORED_HUD_FIELDS = ["layout"];

/** Element types with their own renderer or a text in EncounterHudTextResolver. Any other type draws an empty 0.3-line gap. */
export const ELEMENT_TYPES = ["title", "difficulty-badge", "modifier", "tier-label", "boss-name", "boss-phase", "fight-timer", "boss-health-bar", "challenge-list", "wave-counter", "kill-counter", "mob-counter", "timer", "alive-players", "custom-text"];

/** Which element types read which type-specific field (EncounterHudTextResolver + renderers). */
export const ELEMENT_FIELD_USE: Record<string, string[]> = {
  textKey: ["title", "custom-text", "timer"],
  format: ["wave-counter", "kill-counter", "mob-counter", "alive-players", "timer", "fight-timer", "boss-phase", "custom-text"],
  icon: ["boss-name", "boss-health-bar", "wave-counter", "kill-counter", "mob-counter", "timer", "alive-players", "custom-text", "boss-phase"],
  iconColor: ["wave-counter", "kill-counter", "mob-counter", "timer", "alive-players", "custom-text", "boss-phase"],
  showBar: ["wave-counter", "kill-counter", "mob-counter", "timer", "alive-players", "custom-text", "boss-phase"],
  fontScale: ["challenge-list", "wave-counter", "kill-counter", "mob-counter", "timer", "alive-players", "custom-text", "boss-phase"],
  textColor: ["modifier", "tier-label", "boss-name", "fight-timer", "wave-counter", "kill-counter", "mob-counter", "timer", "alive-players", "custom-text", "boss-phase"],
};

/** showIf conditions EncounterHudTextResolver.EvaluateShowIf knows; anything else counts as true. */
export const SHOW_IF_CONDITIONS = ["bossWave", "hasChallenges", "hasModifier", "hasBoss", "passive", "active", "hasCooldown"];

export function evaluateShowIf(showIf: string | undefined, s: HudSnapshot): boolean {
  if (!showIf || !showIf.trim()) return true;
  for (const raw of showIf.split(",")) {
    const c = raw.trim().toLowerCase();
    const ok =
      c === "bosswave" ? s.bossWave :
      c === "haschallenges" ? (s.challenges?.length ?? 0) > 0 :
      c === "hasmodifier" ? !!s.modifierName?.trim() :
      c === "hasboss" ? s.bossHealthPercent > 0 || !!s.bossName :
      c === "passive" ? !!s.passive :
      c === "active" ? !s.passive :
      c === "hascooldown" ? s.cooldownRemainingMs > 0 || s.status === Status.Cooldown :
      true;
    if (!ok) return false;
  }
  return true;
}

// ── Texts ──

/** Lang lookup: returns null when the key is missing (the game would then print the key itself). */
export type LangLookup = (key: string) => string | null;

/** Framework strings the HUD falls back to (resources/assets/alegacyvsquest/lang/{en,ru}.json). */
export const FRAMEWORK_HUD_LANG: Record<string, Record<string, string>> = {
  en: { "alegacyvsquest:encounter-hud-available": "available", "alegacyvsquest:encounter-hud-wave-counter": "Wave {0}/{1}", "alegacyvsquest:encounter-hud-wave-single": "Wave {0}", "alegacyvsquest:encounter-hud-boss": "Boss", "alegacyvsquest:encounter-hud-alive": "Alive: {0}/{1}", "alegacyvsquest:encounter-hud-mobs": "Mobs: {0}", "alegacyvsquest:encounter-hud-kill-counter": "Killed: {0}/{1}", "alegacyvsquest:encounter-hud-preparing": "Preparing", "alegacyvsquest:encounter-hud-softreset": "The creature retreated", "alegacyvsquest:encounter-hud-completed": "Completed", "alegacyvsquest:encounter-hud-elapsed": "Elapsed", "alegacyvsquest:encounter-hud-no-quest": "The air is still..." },
  ru: { "alegacyvsquest:encounter-hud-available": "доступно", "alegacyvsquest:encounter-hud-wave-counter": "Волна {0}/{1}", "alegacyvsquest:encounter-hud-wave-single": "Волна {0}", "alegacyvsquest:encounter-hud-boss": "Босс", "alegacyvsquest:encounter-hud-alive": "Живых: {0}/{1}", "alegacyvsquest:encounter-hud-mobs": "Мобов: {0}", "alegacyvsquest:encounter-hud-kill-counter": "Убито: {0}/{1}", "alegacyvsquest:encounter-hud-preparing": "Подготовка", "alegacyvsquest:encounter-hud-softreset": "Существо отступило", "alegacyvsquest:encounter-hud-completed": "Завершено", "alegacyvsquest:encounter-hud-elapsed": "Прошло", "alegacyvsquest:encounter-hud-no-quest": "Воздух неподвижен..." },
};

/**
 * Lookup over the pack's lang files (keys stored without the domain) plus the framework HUD strings.
 * A key without a domain is a game-domain key in VS, which pack files cannot supply, so it is missing.
 */
export function makeLangLookup(localizationData: Record<string, Record<string, string>>, locale: string): LangLookup {
  return (key: string) => {
    if (!key) return null;
    const fw = FRAMEWORK_HUD_LANG[locale]?.[key] ?? FRAMEWORK_HUD_LANG.en[key];
    if (fw) return fw;
    const i = key.indexOf(":");
    if (i <= 0) return null;
    const bare = key.substring(i + 1);
    const maps = [localizationData[locale], ...Object.values(localizationData)].filter(Boolean) as Record<string, string>[];
    for (const m of maps) {
      if (m[key]) return m[key];
      if (m[bare]) return m[bare];
    }
    return null;
  };
}

/** .NET composite format: {0}, {1:00}, {0:D2}, {1:0.#} (enough for the HUD's formats). Throws like FormatException on bad braces. */
export function netFormat(format: string, ...args: unknown[]): string {
  let out = "";
  for (let i = 0; i < format.length; i++) {
    const ch = format[i];
    if (ch === "{") {
      if (format[i + 1] === "{") { out += "{"; i++; continue; }
      const end = format.indexOf("}", i);
      if (end < 0) throw new Error("format");
      const spec = format.substring(i + 1, end);
      const [idxStr, fmt] = spec.split(":");
      const idx = Number(idxStr);
      if (!Number.isInteger(idx) || idx < 0 || idx >= args.length) throw new Error("format");
      out += formatValue(args[idx], fmt);
      i = end;
    } else if (ch === "}") {
      if (format[i + 1] === "}") { out += "}"; i++; continue; }
      throw new Error("format");
    } else out += ch;
  }
  return out;
}

function formatValue(v: unknown, fmt?: string): string {
  if (fmt == null || typeof v !== "number") return String(v ?? "");
  const d = /^D(\d+)$/i.exec(fmt);
  if (d) return Math.trunc(v).toString().padStart(Number(d[1]), "0");
  if (/^0+$/.test(fmt)) return Math.round(v).toString().padStart(fmt.length, "0");
  const f = /^0\.(#+|0+)$/.exec(fmt);
  if (f) { const s = v.toFixed(f[1].length); return f[1][0] === "#" ? s.replace(/\.?0+$/, "") : s; }
  return String(v);
}

function safeFormat(format: string | null | undefined, ...args: unknown[]): string {
  if (!format) return "";
  if (args.length === 0) return format;
  try { return netFormat(format, ...args); } catch { return format; }
}

export class HudText {
  constructor(private L: LangLookup, private def: EncounterLike) {}
  get locPrefix(): string { return (this.def.mode?.localizationPrefix?.trim() ? this.def.mode.localizationPrefix : this.def.localizationPrefix) ?? ""; }
  /** LocalizationUtils.GetSafe: the key itself when missing. */
  getSafe(key: string | null | undefined): string { if (!key) return ""; return this.L(key) ?? key; }
  private missing(result: string, key: string) {
    if (!result.trim()) return true;
    if (result.toLowerCase() === key.toLowerCase()) return true;
    return result.toLowerCase().startsWith(key.toLowerCase() + ":") || (result.includes(":") && result.trim().toLowerCase() === key.toLowerCase());
  }
  private hudKey(suffix: string) { return this.locPrefix ? `${this.locPrefix}-${suffix}` : suffix; }
  private format(format: string | undefined, suffix: string): string {
    if (format && !format.includes(":")) return format;
    const key = format ? format : this.hudKey(suffix);
    const resolved = this.getSafe(key);
    if (!resolved.trim() || this.missing(resolved, key)) return format ?? key ?? "";
    return resolved;
  }
  private stateLabel(suffix: string): string {
    const pk = this.hudKey(suffix);
    const pv = this.getSafe(pk);
    if (pv.trim() && !this.missing(pv, pk)) return pv;
    const fk = `alegacyvsquest:encounter-${suffix}`;
    const fv = this.getSafe(fk);
    if (fv.trim() && !this.missing(fv, fk)) return fv;
    return "";
  }
  private localizedStatus(key: string | undefined, fallback: string | undefined): string {
    if (!key?.trim()) return fallback ?? "";
    const r = this.getSafe(key);
    if (!r.trim() || this.missing(r, key)) return fallback ?? "";
    return r;
  }
  /** HudTextResolver.Resolve for a label drawn by the panel ("mob:" codes, lang keys, "a — b"). */
  resolveHud(text: string | null | undefined, mobName: (code: string) => string | null): string {
    if (!text?.trim()) return text ?? "";
    if (text.toLowerCase().startsWith("mob:")) {
      const code = text.substring(4);
      const n = code ? mobName(code) : null;
      return n && n.toLowerCase() !== code.toLowerCase() ? n : text;
    }
    if (text.includes("—")) return text.split("—").map((p) => p.trim()).map((p) => (p.includes(":") ? this.getSafe(p) : p)).join(" — ");
    if (text.includes(":")) { const v = this.L(text); return v && v.toLowerCase() !== text.toLowerCase() ? v : text; }
    return text;
  }
  tierLabel(s: HudSnapshot): string {
    if (!s.difficultyId?.trim()) return "";
    return s.difficultyId.includes(":") ? this.getSafe(s.difficultyId) : s.difficultyId;
  }
  private fmtMmSs(ms: number) { const t = Math.floor(ms / 1000); return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; }
  private cooldown(format: string | undefined, ms: number) {
    const t = Math.floor(ms / 1000), hr = Math.floor(t / 3600), min = Math.floor((t % 3600) / 60), sec = t % 60;
    const f = format?.trim() ? format : "{0}:{1:00}";
    return hr > 0 ? safeFormat(f, hr, min) : safeFormat(f, min, sec);
  }
  challengeStatus(status: number, el: HudElement): string {
    const name = status === Challenge.Passed ? "passed" : status === Challenge.Failed ? "failed" : status === Challenge.PendingEnd ? "pending" : "active";
    return this.localizedStatus(el.statusKeys?.[name], el.statusFallbacks?.[name]);
  }
  /** EncounterHudTextResolver.ResolveElementText. */
  element(el: HudElement, s: HudSnapshot): string {
    const def = this.def;
    switch ((el.type ?? "").toLowerCase()) {
      case "title": {
        if (!el.textKey) return s.encounterId;
        if (el.textKey.toLowerCase() === "{difficulty}") return this.tierLabel(s);
        const loc = this.getSafe(el.textKey);
        return loc.includes("{0}") ? safeFormat(loc, this.tierLabel(s)) : loc;
      }
      case "wave-counter":
        if (s.totalWaves > 0) return safeFormat(this.format(el.format, "hud-wave-counter"), s.currentWave + 1, s.totalWaves);
        return safeFormat(this.singleWaveFormat(el.format), s.currentWave + 1);
      case "boss-health-bar":
        if (el.showOnlyDuringBossWave && !s.bossWave) return "";
        if (s.bossHealthPercent <= 0 && !s.bossName) return "";
        return s.bossName ? s.bossName : this.stateLabel("hud-boss");
      case "timer": return this.timer(el, s);
      case "fight-timer": {
        if (s.status === Status.Preparing) return el.showLimit && s.speedkillLimitMs > 0 ? `--:--/${this.fmtMmSs(s.speedkillLimitMs)}` : "--:--";
        if (s.status === Status.Cooldown) {
          if (s.cooldownRemainingMs > 0) return this.cooldown(el.format, s.cooldownRemainingMs);
          if (el.softResetKey?.trim() || el.softResetFallback?.trim()) return this.localizedStatus(el.softResetKey, el.softResetFallback);
          return this.stateLabel("hud-softreset");
        }
        const cur = this.fmtMmSs(Math.max(0, s.elapsedMs));
        return !el.showLimit || s.speedkillLimitMs <= 0 ? cur : `${cur}/${this.fmtMmSs(s.speedkillLimitMs)}`;
      }
      case "alive-players": {
        if (s.playerEntries) {
          if (def.hud?.showPlayerBoard === true) return "";
          const seen = new Set<string>(); const names: string[] = [];
          for (const e of s.playerEntries) if (e?.isAlive && e.name?.trim() && !seen.has(e.name.toLowerCase())) { seen.add(e.name.toLowerCase()); names.push(e.name); }
          if (names.length) return names.join(", ");
        }
        return safeFormat(this.format(el.format, "hud-alive"), s.aliveParticipants, s.totalParticipants);
      }
      case "difficulty-badge": return this.difficultyBadge(s);
      case "mob-counter": return safeFormat(this.format(el.format, "hud-mobs"), s.aliveMobCount);
      case "kill-counter": return safeFormat(this.format(el.format, "hud-kill-counter"), Math.max(0, s.killedMobCount), s.totalMobCount);
      case "custom-text": return !el.textKey ? (el.format ?? "") : this.getSafe(el.textKey);
      case "modifier": return s.modifierName ?? "";
      case "tier-label": return this.tierLabel(s);
      case "boss-name": return s.bossName ?? "";
      case "boss-phase": return !s.bossPhaseKey?.trim() ? "" : safeFormat(this.format(el.format, "hud-boss-phase"), this.getSafe(s.bossPhaseKey));
      default: return "";
    }
  }
  private singleWaveFormat(format: string | undefined): string {
    if (format) { const r = this.format(format, "hud-wave-single"); if (!r.includes("{1")) return r; }
    const pk = this.hudKey("hud-wave-single"); const pv = this.getSafe(pk);
    if (pv.trim() && !this.missing(pv, pk)) return pv;
    const fk = "alegacyvsquest:encounter-hud-wave-single"; const fv = this.getSafe(fk);
    if (fv.trim() && !this.missing(fv, fk)) return fv;
    return "{0}";
  }
  private timer(el: HudElement, s: HudSnapshot): string {
    if (s.status === Status.Preparing) {
      const lim = s.timeLimitMs > 0 ? s.timeLimitMs : s.speedkillLimitMs;
      if (lim > 0) {
        const t = Math.floor(Math.max(0, lim - s.elapsedMs) / 1000);
        const time = safeFormat(el.format ?? "{0}:{1:00}", Math.floor(t / 60), t % 60);
        return `${this.stateLabel("hud-preparing") || "Preparing"}: ${time}`;
      }
      return this.stateLabel("hud-preparing") || "--:--";
    }
    if (s.status === Status.Cooldown) {
      if (s.cooldownRemainingMs > 0) return this.cooldown(el.format, s.cooldownRemainingMs);
      const a = this.stateLabel("hud-available"); if (a) return a;
    }
    if (s.status === Status.Completed) { const d = this.stateLabel("hud-completed"); if (d) return d; }
    const limit = s.timeLimitMs > 0 ? s.timeLimitMs : s.speedkillLimitMs;
    let ms = s.elapsedMs;
    if (el.countdown && limit > 0) ms = limit - s.elapsedMs;
    const t = Math.floor(Math.max(0, ms) / 1000);
    const time = safeFormat(el.format ?? "{0}:{1:00}", Math.floor(t / 60), t % 60);
    if (s.status === Status.Active && el.countdown && limit > 0) {
      const rem = (el.textKey?.trim() ? this.getSafe(el.textKey) : this.stateLabel("hud-remaining")) || "Remaining";
      return `${rem}: ${time}`;
    }
    return time;
  }
  private difficultyBadge(s: HudSnapshot): string {
    const def = this.def, id = s.difficultyId;
    if (!id) return "";
    const d = def.difficulties?.[id]; if (d?.nameKey) return this.getSafe(d.nameKey);
    const e = def.endlessPool?.difficulties?.[id]; if (e?.nameKey) return this.getSafe(e.nameKey);
    if (def.endlessMode && def.endlessPool?.baseDifficultyNameKey?.trim() && id.toLowerCase() === "endless") {
      const b = this.getSafe(def.endlessPool.baseDifficultyNameKey);
      if (b.trim() && b !== def.endlessPool.baseDifficultyNameKey) return b;
    }
    if (id.includes(":")) { const r = this.getSafe(id); if (r.trim() && r !== id) return r; }
    return id;
  }
}

// ── Drawing ──

type RGBA = { r: number; g: number; b: number; a: number };
function parseHex(hex: unknown): RGBA | null {
  if (typeof hex !== "string") return null;
  let h = hex.trim().replace(/^#/, "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  // RGBA.ParseHexColor: only #RGB and #RRGGBB, always opaque.
  if (!/^[0-9a-f]{6}$/i.test(h)) return null;
  const n = (i: number) => parseInt(h.substring(i, i + 2), 16) / 255;
  return { r: n(0), g: n(2), b: n(4), a: 1 };
}
const css = (c: RGBA, a = c.a) => `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`;
const withA = (c: RGBA, a: number): RGBA => ({ ...c, a });
const lerp = (a: RGBA, b: RGBA, t: number): RGBA => { t = Math.max(0, Math.min(1, t)); return { r: a.r + (b.r - a.r) * t, g: a.g + (b.g - a.g) * t, b: a.b + (b.b - a.b) * t, a: a.a + (b.a - a.a) * t }; };

/** Vector icons registered under "encounter:<name>" (src/Gui/Icons/Encounters). The editor draws stand-in glyphs for them. */
export const ENCOUNTER_ICONS: Record<string, string> = {
  ankh: "☥", "alive-players": "☥", eye: "◉", "eye-of-horus": "◉", boss: "◉", skull: "☠", crossbone: "☠", "tiny-crossbone": "✕",
  scarab: "✦", "mob-counter": "✦", pyramid: "▲", "wave-counter": "▲", blades: "⚔", "crossed-blades": "⚔", "kill-counter": "⚔",
  sun: "☀", "sun-disk": "☀", timer: "☀", hourglass: "⧗", "sand-timer": "⧗", void: "◎", rift: "◎", tombstone: "∩", grave: "∩",
  coffin: "⬮", sarcophagus: "⬮", crescent: "☾", moon: "☾", procession: "⋯",
};

export interface DrawOptions {
  text: HudText;
  /** Display name for a creature code ("mob:<code>" boss names). */
  mobName: (code: string) => string | null;
  font?: string;
}
export interface ElementBox { index: number; y: number; h: number }
export interface DrawResult { width: number; height: number; boxes: ElementBox[]; usedFallback: boolean }

class Painter {
  t: HudTheme; L: Required<Record<string, number>>; font: string;
  constructor(public ctx: CanvasRenderingContext2D, theme: HudTheme, public o: DrawOptions, public s: HudSnapshot, public def: EncounterLike) {
    this.t = theme;
    const l = theme.layout ?? {};
    this.L = Object.fromEntries(THEME_LAYOUT_FIELDS.map((k) => [k, (l[k] as number | undefined) ?? LAYOUT_DEFAULT[k]])) as Required<Record<string, number>>;
    this.font = o.font ?? "sans-serif";
  }
  color(key: HudColorKey | string, alpha = 1): RGBA {
    const c = parseHex(this.t.colors?.[key]) ?? parseHex(BUILTIN_THEMES.default.colors?.[key]);
    return c ? withA(c, alpha) : { r: 1, g: 1, b: 1, a: alpha };
  }
  textColor(el: HudElement | null, key: string): RGBA { return parseHex(el?.color ?? el?.textColor) ?? this.color(key); }
  fontSize(key: "label" | "value" | "timer" | "title"): number { return (this.t.fonts?.[key] as number | undefined) ?? ({ label: 12, value: 13, timer: 14, title: 14 })[key]; }
  setFont(size: number, bold = false, italic = false) { this.ctx.font = `${italic ? "italic " : ""}${bold ? "bold " : ""}${size}px ${this.font}`; }
  ext(text: string) {
    const m = this.ctx.measureText(text);
    const xb = -m.actualBoundingBoxLeft, w = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
    return { xBearing: xb, width: w, yBearing: -m.actualBoundingBoxAscent, height: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent };
  }
  fillText(text: string, x: number, y: number, c: RGBA) { this.ctx.fillStyle = css(c); this.ctx.fillText(text, x, y); }
  drawText(text: string, x: number, y: number, c: RGBA) {
    if (this.t.textShadow) this.fillText(text, x + 1, y + 1, { r: 0, g: 0, b: 0, a: 0.8 });
    this.fillText(text, x, y, c);
  }
  rr(x: number, y: number, w: number, h: number, r: number) {
    const ctx = this.ctx; r = Math.min(r, Math.min(w, h) / 2);
    ctx.beginPath();
    if (r <= 0.5) { ctx.rect(x, y, w, h); return; }
    ctx.arc(x + w - r, y + r, r, -Math.PI / 2, 0); ctx.arc(x + w - r, y + h - r, r, 0, Math.PI / 2);
    ctx.arc(x + r, y + h - r, r, Math.PI / 2, Math.PI); ctx.arc(x + r, y + r, r, Math.PI, Math.PI * 1.5); ctx.closePath();
  }
  fillRR(x: number, y: number, w: number, h: number, r: number, c: RGBA) { this.rr(x, y, w, h, r); this.ctx.fillStyle = css(c); this.ctx.fill(); }
  gradRR(x: number, y: number, w: number, h: number, r: number, top: RGBA, bottom: RGBA) {
    const g = this.ctx.createLinearGradient(x, y, x, y + h); g.addColorStop(0, css(top)); g.addColorStop(1, css(bottom));
    this.rr(x, y, w, h, r); this.ctx.fillStyle = g; this.ctx.fill();
  }
  strokeRR(x: number, y: number, w: number, h: number, r: number, c: RGBA, lw: number) { this.rr(x, y, w, h, r); this.ctx.strokeStyle = css(c); this.ctx.lineWidth = lw; this.ctx.stroke(); }
  circle(cx: number, cy: number, r: number, c: RGBA) { this.ctx.beginPath(); this.ctx.arc(cx, cy, r, 0, Math.PI * 2); this.ctx.fillStyle = css(c); this.ctx.fill(); }
  /** CustomIconRegistry.TryDraw("encounter:" + name): false (nothing drawn) when no such icon exists. */
  icon(name: string | undefined, cx: number, cy: number, sz: number, c: RGBA): boolean {
    const glyph = name ? ENCOUNTER_ICONS[name.toLowerCase()] : undefined;
    if (!glyph) return false;
    this.glyph(glyph, cx, cy, sz, c);
    return true;
  }
  glyph(glyph: string, cx: number, cy: number, sz: number, c: RGBA) {
    const ctx = this.ctx; ctx.save(); ctx.font = `${Math.max(4, sz * 1.1)}px ${this.font}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillStyle = css(c); ctx.fillText(glyph, cx, cy); ctx.restore();
  }
  divider(x: number, y: number, w: number) {
    const ctx = this.ctx, c = withA(this.color("accentSecondary"), 0.5), cx = x + w / 2, symW = 12;
    ctx.strokeStyle = css(c); ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(cx - symW, y); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx + symW, y); ctx.lineTo(x + w, y); ctx.stroke();
    const sym = (this.t.frameSymbol ?? "ankh").toLowerCase();
    if (sym === "crescent" || sym === "moon") this.glyph("☾", cx, y, 9, withA(this.color("accent"), 0.8));
    else if (sym === "crossbone") this.glyph("✕", cx, y, 10, withA(this.color("accentSecondary"), 0.7));
    else this.glyph("☥", cx, y, 8, withA(this.color("accentSecondary"), 0.7));
  }
}

const NO_DIVIDER = ["modifier", "tier-label", "boss-name", "boss-phase", "fight-timer"];
const PL = { dmg: 40, deaths: 20, kills: 20, sc: 18, padX: 8, gap: 4 };

function playerCols(p: Painter, s: HudSnapshot) {
  p.setFont(12);
  const es = s.playerEntries ?? [];
  const any = { dmg: es.some((e) => e?.damageDealt > 0), deaths: es.some((e) => e?.deaths > 0), kills: es.some((e) => e?.kills > 0), sc: es.some((e) => e?.secondChanceUsed) };
  const w = (t: string) => { const e = p.ext(t); return e.xBearing + e.width; };
  let md = 0, mde = 0, mk = 0, ms = 0;
  for (const e of es) {
    if (!e) continue;
    if (any.dmg) md = Math.max(md, w(Math.round(e.damageDealt).toFixed(0)));
    if (any.deaths) mde = Math.max(mde, w(String(e.deaths)));
    if (any.kills) mk = Math.max(mk, w(String(e.kills)));
    if (any.sc) ms = Math.max(ms, w("❤"));
  }
  return {
    any,
    dmg: any.dmg ? Math.max(PL.dmg, md + PL.gap) : 0, deaths: any.deaths ? Math.max(PL.deaths, mde + PL.gap) : 0,
    kills: any.kills ? Math.max(PL.kills, mk + PL.gap) : 0, sc: any.sc ? Math.max(PL.sc, ms + PL.gap) : 0,
  };
}
function playerColWidth(p: Painter, s: HudSnapshot): number {
  if (!s.playerEntries?.length) return 0;
  const c = playerCols(p, s);
  p.setFont(12);
  let mn = 0;
  for (const e of s.playerEntries) if (e?.name) { const x = p.ext(e.name); mn = Math.max(mn, x.xBearing + x.width); }
  return PL.padX * 2 + p.L.iconSize + p.L.iconGap + 2 + mn + c.dmg + c.deaths + c.kills + c.sc;
}
function damageColumnCenter(p: Painter, x: number, w: number, s: HudSnapshot): number {
  const c = playerCols(p, s), right = x + w - PL.padX;
  const deathsRight = c.any.kills ? right - c.kills : right;
  const dmgRight = c.any.deaths ? deathsRight - c.deaths : deathsRight;
  if (c.any.dmg) return dmgRight - c.dmg / 2;
  if (c.any.deaths) return deathsRight - c.deaths / 2;
  if (c.any.kills) return right - c.kills / 2;
  return x + w - PL.padX - PL.dmg / 2;
}

function countLines(text: string | null | undefined) { if (!text?.trim()) return 1; return Math.max(1, text.split("\n").filter((l) => l.trim()).length); }

/** Height of an element (the renderers' MeasureHeight). */
function measureEl(p: Painter, el: HudElement, type: string): number {
  const s = p.s, L = p.L, fs = el.fontScale ?? 1;
  switch (type) {
    case "modifier": return !s.modifierName?.trim() ? 0 : countLines(s.modifierName) * L.modifierHeight + L.modifierGap;
    case "tier-label": return !s.difficultyId?.trim() ? 0 : L.tierLabelHeight + L.tierLabelGap;
    case "boss-name": return !s.bossName?.trim() ? 0 : countLines(s.bossName) * L.titleLineHeight + L.titleGap;
    case "fight-timer": { const t = p.o.text.element(el, s); return !t.trim() ? 0 : countLines(t) * L.timerLineHeight + L.timerGap; }
    case "challenge-list": { const n = s.challenges?.length ?? 0; return n === 0 ? 0 : n * (L.challengeRowHeight ?? L.lineHeight) * fs; }
    case "boss-health-bar": {
      if ((el.showOnlyDuringBossWave && !s.bossWave) || s.bossHealthPercent <= 0) return 0;
      let h = L.lineHeight + L.barHeight + 4;
      if (s.secondaryBossWave && (s.secondaryBossHealthPercent ?? 0) > 0) h += L.lineHeight + L.barHeight + 4;
      return h;
    }
    default: {
      const lh = L.lineHeight * fs;
      if (type === "difficulty-badge") return lh;
      return p.o.text.element(el, s) ? lh : lh * 0.3;
    }
  }
}

/** Minimum content width of an element (the renderers' MeasureMinWidth), drawn at GUI scale 1. */
function minWidthEl(p: Painter, el: HudElement, type: string): number {
  const s = p.s, L = p.L, fs = el.fontScale ?? 1, T = p.o.text;
  const w = (t: string) => { const e = p.ext(t); return e.xBearing + e.width; };
  const hasIcon = (t: string) => !!el.icon?.trim() || !!ENCOUNTER_ICONS[t];
  switch (type) {
    case "modifier": {
      if (!s.modifierName?.trim()) return 0;
      p.setFont(13); let m = 0;
      for (const l of s.modifierName.split("\n")) if (l.trim()) m = Math.max(m, w(T.resolveHud(l.trim(), p.o.mobName)));
      return 10 + L.iconGap + m + 6;
    }
    case "tier-label": { if (!s.difficultyId?.trim()) return 0; p.setFont(13, true); return w(T.tierLabel(s)) + 6; }
    case "boss-name": {
      if (!s.bossName?.trim()) return 0;
      p.setFont(p.fontSize("title"), true, true); let m = 0;
      for (const l of s.bossName.split("\n")) if (l.trim()) m = Math.max(m, w(l.trim()));
      let bw = L.iconSize + L.iconGap + m + 6;
      if (el.showTimer) { p.setFont(p.fontSize("timer"), true); bw = Math.max(bw, w("99:99") + 24); }
      return bw;
    }
    case "challenge-list": {
      if (!s.challenges?.length) return 0;
      p.setFont(13 * fs); let m = 0;
      for (const ch of s.challenges) {
        const label = T.resolveHud(ch.displayName?.trim() ? ch.displayName : ch.key, p.o.mobName);
        const st = challengeStatusText(p, ch, el);
        m = Math.max(m, w(label) + (st ? 8 + w(st) : 0));
      }
      return L.iconSize + L.iconGap + m + 6;
    }
    case "boss-health-bar": {
      if ((el.showOnlyDuringBossWave && !s.bossWave) || s.bossHealthPercent <= 0) return 0;
      p.setFont(13, true); const nw = w(s.bossName?.trim() ? s.bossName : "Boss");
      p.setFont(11); const pw = w("100%");
      return Math.max(2 + L.barWidth + 6 + pw + 6, L.iconSize + L.iconGap + nw + pw + 6);
    }
    case "fight-timer": case "timer": {
      const iconW = hasIcon(type) ? L.iconSize + L.iconGap + 2 : 0;
      if (type === "fight-timer") p.setFont(p.fontSize("timer"), true); else p.setFont(13 * fs);
      let m = 0;
      for (const c of timerCandidates()) { const t = T.element(el, { ...s, ...c }); for (const l of t.split("\n")) if (l.trim()) m = Math.max(m, w(l.trim())); }
      let ew = 0;
      if (el.showElapsed) {
        const time = formatTimeMs(35999000, el.elapsedFormat);
        const label = el.elapsedTextKey?.trim() ? (p.o.text.getSafe(el.elapsedTextKey)) : "";
        ew = w(label.trim() ? `${label}: ${time}` : time);
      }
      return iconW + m + (el.showBar ? 8 + 40 + 4 + ew + 6 : 8 + ew + 6);
    }
    default: {
      const t = T.element(el, s); if (!t) return 0;
      const iconW = hasIcon(type) ? L.iconSize + L.iconGap + 2 : 0;
      p.setFont(13 * fs); let m = 0;
      for (const l of t.split("\n")) if (l.trim()) m = Math.max(m, w(l.trim()));
      return iconW + m + (el.showBar ? 64 : 6);
    }
  }
}

function timerCandidates(): Partial<HudSnapshot>[] {
  return [
    { status: Status.Active, elapsedMs: 5999000, speedkillLimitMs: 0, timeLimitMs: 0, cooldownRemainingMs: 0 },
    { status: Status.Active, elapsedMs: 5999000, speedkillLimitMs: 5999000, timeLimitMs: 0, cooldownRemainingMs: 0 },
    { status: Status.Preparing, elapsedMs: 0, timeLimitMs: 5999000, speedkillLimitMs: 5999000, cooldownRemainingMs: 0 },
    { status: Status.Cooldown, cooldownRemainingMs: 3599000, elapsedMs: 0, timeLimitMs: 0, speedkillLimitMs: 0 },
    { status: Status.Completed, elapsedMs: 0, timeLimitMs: 0, speedkillLimitMs: 0, cooldownRemainingMs: 0 },
  ];
}

export function formatTimeMs(ms: number, format?: string): string {
  ms = Math.max(0, ms);
  const t = Math.floor(ms / 1000); let min = Math.floor(t / 60); const sec = t % 60;
  const f = format?.trim() ? format : "{0}:{1:00}";
  try {
    if (f.includes("{2")) { const hr = Math.floor(min / 60); min %= 60; return netFormat(f, hr, min, sec); }
    return netFormat(f, min, sec);
  } catch { return `${min}:${String(sec).padStart(2, "0")}`; }
}

function challengeStatusText(p: Painter, ch: HudChallenge, el: HudElement): string {
  const showStatus = el.showStatus ?? true, showProgress = el.showProgress ?? true, showCode = el.showAbilityCode ?? true;
  let st = showStatus ? "— " + p.o.text.challengeStatus(ch.status, el) : "";
  if (showProgress && (ch.progressMax ?? 0) > 0) st += ` (${ch.progressCurrent ?? 0}/${ch.progressMax})`;
  if (ch.status === Challenge.Failed && ch.failureReason?.trim()) {
    const r = p.o.text.resolveHud(ch.failureReason, p.o.mobName);
    if (r !== ch.failureReason) st += ` (${r})`;
  }
  if (showCode && ch.abilityCode?.trim()) st += `  (${ch.abilityCode})`;
  return st;
}

function headerTexts(p: Painter, els: HudElement[]) {
  let title: string | null = null, diff: string | null = null;
  for (const el of els) {
    if (!el || el.enabled === false || !evaluateShowIf(el.showIf, p.s)) continue;
    const t = (el.type ?? "").toLowerCase();
    if (t === "title" && !title) title = p.o.text.element(el, p.s) || null;
    else if (t === "difficulty-badge" && !diff) diff = p.o.text.element(el, p.s) || null;
  }
  return { title, diff };
}

/** Panel size, EncounterHudPanel.Measure. */
function measure(p: Painter): { width: number; height: number; rightBoard: boolean; cols: number } {
  const hud = p.def.hud, s = p.s, L = p.L;
  const pad = p.t.padding ?? 10;
  const minW = hud?.panelWidth ?? p.t.panelWidth ?? 260;
  let maxW = hud?.maxPanelWidth ?? p.t.maxPanelWidth ?? 600;
  if (maxW < minW) maxW = minW;
  const els = hud?.elements ?? [];
  const { title, diff } = els.length ? headerTexts(p, els) : { title: null, diff: null };
  const headerH = title || diff ? L.headerHeight + L.headerGap : 0;
  const n = s.playerEntries?.length ?? 0;
  const board = n > 0 && hud?.showPlayerBoard === true;
  const colW = board ? playerColWidth(p, s) : 0;
  let elH = 0, elMin = 0;
  if (!els.length) {
    elH = L.headerHeight + L.headerGap + L.lineHeight;
    p.setFont(15, true); elMin = p.ext(p.o.text.resolveHud(s.bossName ?? s.encounterId ?? "?", p.o.mobName)).width + 30;
    if (s.modifierName?.trim()) {
      elH += countLines(s.modifierName) * L.lineHeight; p.setFont(13);
      for (const l of s.modifierName.split("\n")) if (l.trim()) elMin = Math.max(elMin, p.ext(p.o.text.resolveHud(l.trim(), p.o.mobName)).width);
    }
    const chN = s.challenges?.length ?? 0;
    elH += chN > 0 ? L.dividerGap + chN * L.lineHeight : L.lineHeight * 2;
    p.setFont(13); elMin = Math.max(elMin, p.ext("0:00").width);
  } else {
    let needDiv = false, prevBar = false;
    for (const el of els) {
      if (!el || el.enabled === false || !evaluateShowIf(el.showIf, s)) continue;
      const type = (el.type ?? "").toLowerCase();
      if (type === "title" || type === "difficulty-badge") continue;
      const h = measureEl(p, el, type);
      if (h <= 0) continue;
      if (needDiv && !NO_DIVIDER.includes(type) && !prevBar) { elH += L.dividerGap; needDiv = false; }
      elH += h; needDiv = !NO_DIVIDER.includes(type); prevBar = !!el.showBar;
    }
    if (title || diff) {
      p.setFont(15, true); const tw = title ? (() => { const e = p.ext(title); return e.xBearing + e.width; })() : 0;
      p.setFont(11, true); const bw = diff ? p.ext(diff).width + 16 : 0;
      elMin = Math.max(elMin, tw + bw + 28 + 6);
    }
    for (const el of els) {
      if (!el || el.enabled === false || !evaluateShowIf(el.showIf, s)) continue;
      const type = (el.type ?? "").toLowerCase();
      if (type === "title" || type === "difficulty-badge") continue;
      elMin = Math.max(elMin, minWidthEl(p, el, type));
    }
  }
  let panelW = minW, totalH = pad * 2 + headerH + elH, rightBoard = false, cols = 1;
  if (board) {
    rightBoard = (hud?.playerBoardPosition ?? "").toLowerCase() === "right";
    if (rightBoard) {
      const minLeft = Math.max(130, elMin), tent = pad * 2 + minLeft + L.playerListGap + colW;
      if (tent > maxW) rightBoard = false;
      else {
        const extra = Math.max(0, Math.floor((maxW - tent) / Math.max(1, colW)));
        cols = Math.max(1, Math.min(n, 1 + extra));
        panelW = Math.max(minW, pad * 2 + minLeft + L.playerListGap + cols * colW);
        totalH = pad * 2 + headerH + Math.max(elH, Math.ceil(n / cols) * L.playerRowHeight);
      }
    }
    if (!rightBoard) {
      const cap = Math.max(1, L.playerBoardMaxColumns ?? 2);
      const maxCols = Math.min(cap, Math.max(1, Math.floor((maxW - pad * 2) / Math.max(1, colW))));
      cols = Math.min(maxCols, Math.max(1, n));
      panelW = Math.min(Math.max(minW, pad * 2 + Math.max(elMin, cols * colW)), maxW);
      let fc = Math.min(cap, Math.min(maxCols, Math.max(1, Math.floor((panelW - pad * 2) / Math.max(1, colW)))));
      fc = Math.min(fc, Math.max(1, n));
      totalH = pad * 2 + headerH + elH + L.playerListGap + Math.ceil(n / fc) * L.playerRowHeight;
    }
  } else {
    panelW = Math.min(Math.max(minW, pad * 2 + elMin), maxW);
  }
  return { width: Math.ceil(panelW), height: Math.ceil(totalH), rightBoard, cols };
}

function drawBackground(p: Painter, W: number, H: number) {
  const ctx = p.ctx, frame = (p.t.frame ?? "cartouche").toLowerCase(), r = 8;
  // DrawSoftShadow: only the inner of its two steps has alpha (0.45·¼); it lies mostly outside the surface.
  p.fillRR(-3, -3, W + 6, H + 6, r + 3, { r: 0, g: 0, b: 0, a: 0.1125 });
  const highlight = (alpha: number) => {
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`; ctx.lineWidth = 1; ctx.beginPath();
    ctx.arc(r, r, r, Math.PI, Math.PI * 1.5); ctx.arc(W - r, r, r, Math.PI * 1.5, Math.PI * 2); ctx.stroke();
  };
  const sym = (p.t.frameSymbol ?? (frame === "bone" ? "crossbone" : frame === "glass" ? "void" : frame === "lunar" ? "crescent" : "ankh")).toLowerCase();
  const hide = p.t.hideCornerSymbols === true || sym === "none";
  if (frame === "none") return;
  if (frame === "glass") {
    const a = (p.t.colors?.bgAlpha as number | undefined) ?? 0.95;
    p.gradRR(0, 0, W, H, 5, p.color("bgTop", a + 0.12), p.color("bgBottom", a));
    p.strokeRR(0.75, 0.75, W - 1.5, H - 1.5, 5, p.color("border", (p.t.colors?.borderAlpha as number | undefined) ?? 0.9), 1.2);
    p.strokeRR(1.5, 1.5, W - 3, H - 3, 4, { r: 1, g: 1, b: 1, a: 0.05 }, 1);
    if (!hide) p.icon(sym, W - 5, 5, 6, withA(p.color("accent"), 0.5));
    return;
  }
  if (frame === "lunar") {
    p.gradRR(0, 0, W, H, r, p.color("bgTop"), p.color("bgBottom"));
    const star = p.color("accent"); let seed = 0x9e3779b9 >>> 0; const count = Math.floor((W * H) / (14 * 14));
    const next = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return (seed >>> 8) / 16777216; };
    for (let i = 0; i < count; i++) { const fx = next(); let fy = next(); const fa = next(); fy *= fy; p.circle(4 + fx * (W - 8), 4 + fy * (H - 8), 0.45 + fa * 0.6, withA(star, 0.1 + fa * 0.3)); }
    p.strokeRR(0.5, 0.5, W - 1, H - 1, r, p.color("border", (p.t.colors?.borderAlpha as number | undefined) ?? 0.9), 1.6);
    p.strokeRR(3, 3, W - 6, H - 6, r - 2, withA(p.color("accentSecondary"), 0.35), 0.8);
    highlight(0.08);
    if (!hide) { const c = withA(p.color("accent"), 0.75), pos = 2.5 + 3.5; p.icon(sym, pos, pos, 7, c); p.icon(sym, W - pos, pos, 7, c); }
    return;
  }
  const bone = frame === "bone";
  p.gradRR(0, 0, W, H, r, p.color("bgTop"), p.color("bgBottom"));
  p.strokeRR(0.5, 0.5, W - 1, H - 1, r, p.color("accentSecondary", bone ? 0.9 : 0.95), 2);
  p.strokeRR(3, 3, W - 6, H - 6, r - 2, withA(p.color("accent"), 0.5), 0.8);
  highlight(bone ? 0.08 : 0.1);
  if (hide) return;
  const pos = 2 + 3;
  for (const [x, y] of [[pos, pos], [W - pos, pos], [pos, H - pos], [W - pos, H - pos]]) {
    if (bone) p.glyph("✕", x, y, 6, p.color("accent"));
    else p.icon(sym, x, y, 6, withA(p.color("accent"), 0.5));
  }
}

function drawHeader(p: Painter, x: number, y: number, w: number, rawTitle: string, rawDiff: string | null) {
  const ctx = p.ctx, T = p.o.text, h = p.L.headerHeight;
  const text = T.resolveHud(rawTitle, p.o.mobName), diff = rawDiff ? T.resolveHud(rawDiff, p.o.mobName) : "";
  const accent = p.color("accent"), acc2 = p.color("accentSecondary");
  p.gradRR(x, y, w, h, 4, withA(acc2, 0.55), withA(acc2, 0.35));
  p.strokeRR(x + 0.5, y + 0.5, w - 1, h - 1, 4, withA(accent, 0.6), 0.8);
  p.icon((p.t.frameSymbol ?? "ankh").toLowerCase(), x + 14, y + h / 2, 8, accent);
  let badgeW = 0;
  if (diff) { p.setFont(11, true); badgeW = p.ext(diff).width + 16; }
  p.setFont(15, true);
  const e = p.ext(text);
  let tx = x + (w - e.width) / 2;
  if (tx < x + 28) tx = x + 28;
  if (diff) { const maxX = x + w - badgeW - 6 - e.width; if (tx > maxX) tx = maxX; }
  p.fillText(text, tx, y + (h - e.height) / 2 - e.yBearing, p.color("parchment"));
  if (diff) {
    p.setFont(11, true); const d = p.ext(diff);
    const bw = d.width + 16, bh = d.height + 6, bx = x + w - bw - 6, by = y + (h - bh) / 2;
    p.fillRR(bx, by, bw, bh, 4, withA(accent, 0.25));
    p.strokeRR(bx + 0.5, by + 0.5, bw - 1, bh - 1, 4, withA(accent, 0.8), 1);
    p.fillText(diff, bx + 8, by + (bh - d.height) / 2 - d.yBearing, p.color("parchment"));
  }
  void ctx;
}

function drawLine(p: Painter, el: HudElement, type: string, text: string, x: number, y: number, w: number) {
  const s = p.s, L = p.L, fs = el.fontScale ?? 1, iconSz = L.iconSize;
  const iconCy = y + (L.lineHeight * fs) / 2;
  const icon = el.icon?.toLowerCase() ?? type;
  const accent = p.color("accent");
  let iconColor = p.color("accentSecondary"), textColor = p.textColor(el, "textSecondary");
  let fill = 0, barColor = accent, drawElapsed = false;
  if (type === "wave-counter" && s.totalWaves > 0) { iconColor = accent; fill = (s.currentWave + 1) / s.totalWaves; }
  else if (type === "kill-counter") { if (s.totalMobCount > 0) fill = Math.max(0, s.killedMobCount) / s.totalMobCount; barColor = p.color("success"); }
  else if (type === "timer") {
    iconColor = accent; let limit = 0, rem = 0;
    if (s.status === Status.Preparing) { limit = s.timeLimitMs; rem = limit - s.elapsedMs; }
    else if (s.status === Status.Active) { limit = s.timeLimitMs > 0 ? s.timeLimitMs : s.speedkillLimitMs; rem = limit - s.elapsedMs; }
    else if (s.status === Status.Cooldown) { limit = Math.max(1, s.cooldownRemainingMs); rem = s.cooldownRemainingMs; }
    if (limit > 0) {
      const left = Math.max(0, Math.min(1, rem / limit));
      fill = el.countdown ? left : 1 - left;
      barColor = s.status === Status.Cooldown ? p.color("textSecondary") : left > 0.5 ? p.color("success") : left > 0.25 ? p.color("accent") : p.color("danger");
      textColor = barColor;
      drawElapsed = !!el.showElapsed;
    }
  }
  const ic = parseHex(el.iconColor); if (ic) iconColor = ic;
  let tx = x;
  if (p.icon(icon, x + iconSz / 2 + 2, iconCy, iconSz, iconColor)) tx = x + iconSz + L.iconGap + 2;
  p.setFont(13 * fs);
  const e = p.ext(text);
  p.fillText(text, tx, iconCy - e.height / 2 - e.yBearing, textColor);
  let elapsedFull = "", ew = 0;
  if (drawElapsed) {
    const time = formatTimeMs(s.elapsedMs, el.elapsedFormat);
    const label = el.elapsedTextKey?.trim() ? p.o.text.getSafe(el.elapsedTextKey) : "";
    elapsedFull = label.trim() ? `${label}: ${time}` : time;
    const ee = p.ext(elapsedFull); ew = ee.xBearing + ee.width;
  }
  let barEnd = x + w - 6;
  if (drawElapsed && ew > 0) barEnd -= ew + 4;
  if (el.showBar) {
    const bs = tx + e.xBearing + e.width + 8;
    if (barEnd - bs > 40) {
      const by = iconCy + 3, bw = barEnd - bs;
      p.fillRR(bs, by - 2, bw, 4, 2, withA(p.color("barBg"), 0.85));
      if (bw * fill > 0) p.fillRR(bs, by - 2, bw * fill, 4, 2, withA(barColor, 0.95));
    }
  }
  if (elapsedFull) {
    const ee = p.ext(elapsedFull);
    p.fillText(elapsedFull, x + w - 6 - (ee.xBearing + ee.width), iconCy - ee.height / 2 - ee.yBearing, withA(p.textColor(el, "textSecondary"), 0.95));
  }
}

function drawElement(p: Painter, el: HudElement, type: string, x: number, y: number, w: number): number {
  const s = p.s, L = p.L, T = p.o.text, mob = p.o.mobName;
  switch (type) {
    case "modifier": {
      if (!s.modifierName?.trim()) return 0;
      const c = withA(p.textColor(el, "accentSecondary"), 0.9), isz = 10, cx = x + isz / 2, tx = x + isz + L.iconGap;
      p.setFont(13); let n = 0;
      for (const raw of s.modifierName.split("\n")) {
        const line = raw.trim(); if (!line) continue;
        const ly = y + 10 + n * L.modifierHeight, ctx = p.ctx;
        ctx.beginPath(); ctx.moveTo(cx, ly - 4 - isz / 2); ctx.lineTo(cx + isz / 2, ly - 4); ctx.lineTo(cx, ly - 4 + isz / 2); ctx.lineTo(cx - isz / 2, ly - 4); ctx.closePath();
        ctx.fillStyle = css(c); ctx.fill();
        p.drawText(T.resolveHud(line, mob), tx, ly, c); n++;
      }
      return n * L.modifierHeight + L.modifierGap;
    }
    case "tier-label": {
      if (!s.difficultyId?.trim()) return 0;
      p.setFont(13, true); p.drawText(T.tierLabel(s), x, y + 12, withA(p.textColor(el, "textSecondary"), 0.9));
      return L.tierLabelHeight + L.tierLabelGap;
    }
    case "boss-name": {
      if (!s.bossName?.trim()) return 0;
      p.setFont(p.fontSize("title"), true, el.italic ?? true);
      const c = withA(p.textColor(el, "title"), 0.95);
      let tx = x;
      if (el.icon?.trim() && p.icon(el.icon, x + L.iconSize / 2 + 2, y + 8, L.iconSize, c)) tx = x + L.iconSize + L.iconGap + 2;
      let dy = 0;
      for (const raw of s.bossName.split("\n")) { if (!raw.trim()) continue; p.drawText(T.resolveHud(raw.trim(), mob), tx, y + dy + 12, c); dy += L.titleLineHeight; }
      if (el.showTimer && (s.status === Status.Active || s.status === Status.Completed)) {
        const ms = s.elapsedMs, txt = `${Math.floor(ms / 60000)}:${String(Math.floor((ms % 60000) / 1000)).padStart(2, "0")}`;
        const tc = withA(p.textColor(el, s.status === Status.Completed ? "accent" : "textPrimary"), 0.95);
        const center = damageColumnCenter(p, x, w, s);
        p.setFont(p.fontSize("timer"), true); const e = p.ext(txt);
        p.drawText(txt, center - e.width / 2 - e.xBearing, y + 12, tc);
      }
      return dy + L.titleGap;
    }
    case "fight-timer": {
      let c = withA(p.textColor(el, "textPrimary"), 0.95);
      if (s.status === Status.Cooldown) c = withA(p.textColor(el, "danger"), 0.9);
      else if (s.status === Status.Completed) c = withA(p.textColor(el, "accent"), 0.95);
      const text = T.element({ type: "fight-timer", showLimit: el.showLimit, softResetKey: el.softResetKey, softResetFallback: el.softResetFallback }, s);
      p.setFont(p.fontSize("timer"), true); let dy = 0;
      for (const l of text.split("\n")) { if (!l.trim()) continue; p.drawText(l, x, y + dy + 12, c); dy += L.timerLineHeight; }
      return dy + L.timerGap;
    }
    case "challenge-list": {
      if (!s.challenges?.length) return 0;
      const fs = el.fontScale ?? 1, isz = L.iconSize, rowH = (L.challengeRowHeight ?? L.lineHeight) * fs; let drawn = 0;
      const col = (st: number, forText: boolean) => st === Challenge.Passed ? p.color("success") : st === Challenge.Failed ? p.color("danger") : st === Challenge.PendingEnd ? p.color("pending") : forText ? p.color("textSecondary") : p.color("accent");
      for (const ch of s.challenges) {
        const ry = y + drawn, base = ry + rowH / 2;
        const label = T.resolveHud(ch.displayName?.trim() ? ch.displayName : ch.key, mob);
        const st = challengeStatusText(p, ch, el);
        p.glyph(ch.status === Challenge.Failed ? "✕" : "◆", x + isz / 2 + 2, base, isz * 0.8, col(ch.status, false));
        p.setFont(13 * fs);
        const tx = x + isz + L.iconGap + 2, ne = p.ext(label);
        p.fillText(label, tx, base - ne.height / 2 - ne.yBearing, p.color("parchment"));
        if (st) { const se = p.ext(st); p.fillText(st, tx + ne.width + 8, base - se.height / 2 - se.yBearing, col(ch.status, true)); }
        drawn += rowH;
      }
      return drawn;
    }
    case "boss-health-bar": {
      if ((el.showOnlyDuringBossWave && !s.bossWave) || s.bossHealthPercent <= 0) return 0;
      const bar = (name: string | null | undefined, pct: number, yOff: number) => {
        const nm = name?.trim() ? T.resolveHud(name, mob) : "Boss";
        const accent = p.color("accent");
        const icon = el.icon?.toLowerCase() ?? (p.t.frameSymbol ?? "ankh").toLowerCase();
        const has = p.icon(icon, x + L.iconSize / 2 + 2, y + yOff + 12, L.iconSize / 2, accent);
        const tx = has ? x + L.iconSize + L.iconGap + 2 : x;
        p.setFont(13, true); p.fillText(nm, tx, y + yOff + 7, accent);
        const bx = x + 2, by = y + yOff + 20, bw = Math.min(L.barWidth, w - 4), bh = L.barHeight;
        p.fillRR(bx, by, bw, bh, 3, p.color("barBg"));
        p.strokeRR(bx + 0.5, by + 0.5, bw - 1, bh - 1, 3, withA(p.color("accentSecondary"), 0.7), 1);
        if (bw * pct > 0) { const fc = lerp(p.color("success"), p.color("danger"), 1 - pct); p.gradRR(bx, by, bw * pct, bh, 3, fc, withA(fc, 0.7)); }
        p.setFont(11); const pt = `${Math.trunc(pct * 100)}%`, pe = p.ext(pt);
        p.fillText(pt, bx + bw + 6, by + (bh - pe.height) / 2 - pe.yBearing, p.color("parchment"));
      };
      bar(s.bossName, s.bossHealthPercent, 0);
      let h = L.lineHeight + L.barHeight + 4;
      if (s.secondaryBossWave && (s.secondaryBossHealthPercent ?? 0) > 0) { bar(s.secondaryBossName, s.secondaryBossHealthPercent!, h); h += L.lineHeight + L.barHeight + 4; }
      return h;
    }
    default: {
      const fs = el.fontScale ?? 1;
      if (type === "difficulty-badge") return L.lineHeight * fs;
      const text = T.element(el, s);
      if (!text) return L.lineHeight * 0.3 * fs;
      drawLine(p, el, type, text, x, y, w);
      return L.lineHeight * fs;
    }
  }
}

function drawPlayers(p: Painter, x: number, y: number, w: number) {
  const s = p.s, es = s.playerEntries ?? []; if (!es.length) return;
  const L = p.L, rowH = L.playerRowHeight, isz = L.iconSize, c = playerCols(p, s);
  const need = playerColWidth(p, s);
  const cols = Math.min(Math.min(Math.max(1, Math.floor(w / Math.max(1, need))), L.playerBoardMaxColumns ?? 2), Math.max(1, es.length));
  const colW = w / Math.max(1, cols);
  const accent = p.color("accent"), parch = p.color("parchment"), danger = p.color("danger"), alive = p.color("success");
  es.forEach((e, i) => {
    if (!e) return;
    const cx = x + (i % cols) * colW, ry = y + Math.floor(i / cols) * rowH, cy = ry + rowH / 2;
    p.circle(cx + PL.padX + isz / 2 + 2, cy, isz * 0.4, e.isAlive ? alive : danger);
    p.setFont(12);
    const nameX = cx + PL.padX + isz + L.iconGap + 2;
    const cw = colW - PL.padX * 2 - isz - L.iconGap - 2 - c.kills - c.deaths - c.dmg - c.sc;
    let name = e.name ?? ""; let ne = p.ext(name);
    if (ne.width > cw && name.length > 2) { while (name.length > 2 && p.ext(name + "…").width > cw) name = name.slice(0, -1); name += "…"; ne = p.ext(name); }
    const mid = (t: ReturnType<Painter["ext"]>) => cy - t.yBearing - t.height / 2;
    p.fillText(name, nameX, mid(ne), parch);
    let right = cx + colW - PL.padX; const scRight = right;
    if (c.any.sc) right -= c.sc;
    const killsRight = right, deathsRight = c.any.kills ? killsRight - c.kills : right, dmgRight = c.any.deaths ? deathsRight - c.deaths : deathsRight;
    const put = (t: string, r: number, col: RGBA) => { const te = p.ext(t); p.fillText(t, r - (te.xBearing + te.width), mid(te), col); };
    if (c.any.sc && e.secondChanceUsed) put("❤", scRight, danger);
    if (c.any.kills) put(String(e.kills), killsRight, accent);
    if (c.any.deaths) put(String(e.deaths), deathsRight, danger);
    if (c.any.dmg) put(Math.round(e.damageDealt).toFixed(0), dmgRight, accent);
  });
}

function drawFallback(p: Painter, x: number, y: number, w: number): number {
  const s = p.s, L = p.L;
  drawHeader(p, x, y, w, s.bossName ?? s.encounterId ?? "?", s.difficultyId ?? null);
  y += L.headerHeight + L.headerGap;
  if (s.modifierName?.trim()) {
    p.setFont(13);
    for (const l of s.modifierName.split("\n")) { if (!l.trim()) continue; p.drawText(p.o.text.resolveHud(l.trim(), p.o.mobName), x, y + 12, p.color("accentSecondary", 0.9)); y += L.lineHeight; }
  }
  let ms = s.elapsedMs; const limit = s.timeLimitMs > 0 ? s.timeLimitMs : s.speedkillLimitMs;
  if (limit > 0) ms = Math.max(0, limit - ms);
  const t = Math.floor(Math.max(0, ms) / 1000);
  const line = (text: string, type: string) => {
    const cy = y + L.lineHeight / 2; let tx = x;
    if (p.icon(type, x + L.iconSize / 2 + 2, cy, L.iconSize, p.color("accentSecondary"))) tx = x + L.iconSize + L.iconGap + 2;
    p.setFont(13); const e = p.ext(text); p.fillText(text, tx, cy - e.height / 2 - e.yBearing, p.color("textSecondary"));
  };
  line(`${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`, "timer"); y += L.lineHeight;
  if (s.challenges?.length) { p.divider(x, y, w); y += L.dividerGap; y += drawElement(p, { type: "challenge-list", fontScale: 1 }, "challenge-list", x, y, w); }
  else {
    line(`Wave ${s.currentWave + 1}/${s.totalWaves}`, "wave-counter"); y += L.lineHeight;
    line(`Killed: ${Math.max(0, s.killedMobCount)}/${s.totalMobCount}`, "kill-counter"); y += L.lineHeight;
  }
  return y;
}

/**
 * Draws the panel into `ctx` (sized by the caller from the returned size: call once with `measureOnly`, size the
 * canvas, call again). Returns the y-range of every drawn element for click selection.
 */
export function drawEncounterHud(ctx: CanvasRenderingContext2D, def: EncounterLike, theme: HudTheme, s: HudSnapshot, o: DrawOptions, measureOnly = false): DrawResult {
  const p = new Painter(ctx, theme, o, s, def);
  const hud = def.hud;
  if (hud?.enabled === false) return { width: 0, height: 0, boxes: [], usedFallback: false };
  const m = measure(p);
  if (measureOnly) return { width: m.width, height: m.height, boxes: [], usedFallback: !hud?.elements?.length };
  const W = m.width, H = m.height, pad = theme.padding ?? 10, L = p.L;
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  drawBackground(p, W, H);
  const x = pad; let y = pad; const w = W - pad * 2;
  const els = hud?.elements ?? [];
  const board = hud?.showPlayerBoard === true && (s.playerEntries?.length ?? 0) > 0;
  const boxes: ElementBox[] = [];
  if (!els.length) {
    y = drawFallback(p, x, y, w);
    if (board) { p.divider(x, y + 2, w); y += L.playerListGap; drawPlayers(p, x, y, w); }
    return { width: W, height: H, boxes, usedFallback: true };
  }
  const { title, diff } = headerTexts(p, els);
  if (title || diff) {
    drawHeader(p, x, y, w, title ?? s.encounterId, diff);
    els.forEach((el, i) => { const t = (el?.type ?? "").toLowerCase(); if ((t === "title" || t === "difficulty-badge") && el.enabled !== false && evaluateShowIf(el.showIf, s)) boxes.push({ index: i, y, h: L.headerHeight }); });
    y += L.headerHeight + L.headerGap;
  }
  const column = (cx: number, cy: number, cw: number) => {
    let needDiv = false, prevBar = false;
    els.forEach((el, i) => {
      if (!el || el.enabled === false || !evaluateShowIf(el.showIf, s)) return;
      const type = (el.type ?? "").toLowerCase();
      if (type === "title" || type === "difficulty-badge") return;
      // DrawElementsColumn draws the element first, then the divider at the element's own top, then adds dividerGap
      // below: the divider line runs through the top of the element and the gap ends up under it.
      const drawn = drawElement(p, el, type, cx, cy, cw);
      if (drawn <= 0) return;
      boxes.push({ index: i, y: cy, h: drawn });
      if (needDiv && !NO_DIVIDER.includes(type) && !prevBar) { p.divider(cx, cy, cw); cy += L.dividerGap; }
      cy += drawn; needDiv = !NO_DIVIDER.includes(type); prevBar = !!el.showBar;
    });
    return cy;
  };
  if (m.rightBoard) {
    const gap = L.playerListGap, colW = playerColWidth(p, s);
    const rightCols = Math.max(1, Math.floor((w * 0.45) / Math.max(1, colW)));
    const rightW = rightCols * Math.max(1, colW), leftW = w - rightW - gap;
    if (leftW >= 130) { column(x, y, leftW); drawPlayers(p, x + leftW + gap, y, rightW); return { width: W, height: H, boxes, usedFallback: false }; }
  }
  y = column(x, y, w);
  if (board) { p.divider(x, y + 2, w); y += L.playerListGap; drawPlayers(p, x, y, w); }
  return { width: W, height: H, boxes, usedFallback: false };
}

// ── Sample snapshot ──

export interface SampleOptions { status: number; bossWave: boolean; players: number; challenges: boolean; modifier: string; passive?: boolean }

function firstBossCode(def: Record<string, unknown>): string | null {
  const mode = def.mode as { bosses?: { entityCode?: string }[] } | undefined;
  if (mode?.bosses?.[0]?.entityCode) return mode.bosses[0].entityCode;
  const scan = (waves: unknown) => Array.isArray(waves) ? (waves as { boss?: { entityCode?: string } }[]).find((w) => w?.boss?.entityCode)?.boss?.entityCode ?? null : null;
  const direct = scan(def.waves); if (direct) return direct;
  for (const d of Object.values((def.difficulties as Record<string, { waves?: unknown }>) ?? {})) { const c = scan(d?.waves); if (c) return c; }
  return null;
}

/** A snapshot with placeholder live values, shaped by what the encounter config defines. */
export function sampleSnapshot(def: EncounterLike, o: SampleOptions): HudSnapshot {
  const diffs = Object.keys(def.difficulties ?? {});
  const diff = diffs.length ? (def.difficulties as Record<string, { waves?: unknown[]; timeLimitMinutes?: number }>)[diffs[0]] : undefined;
  const waves = Array.isArray(diff?.waves) ? diff!.waves!.length : Array.isArray(def.waves) ? (def.waves as unknown[]).length : 0;
  const timeLimitMin = (diff?.timeLimitMinutes ?? (def.timeLimitMinutes as number | undefined)) ?? 0;
  const boss = firstBossCode(def as Record<string, unknown>);
  // What the server puts into the snapshot per state: before the start nothing is spawned yet and challenges
  // are pending (EncounterFightSubsystem.Hud: !Started -> PendingEnd); after the end the boss and mobs are gone
  // and every challenge is decided.
  const preparing = o.status === Status.Preparing;
  const active = o.status === Status.Active;
  const over = o.status === Status.Completed || o.status === Status.Cooldown || o.status === Status.Failed;
  const fighting = active && o.bossWave;
  const names = ["Player1", "Player2", "Player3", "Player4", "Player5", "Player6"];
  const players: HudPlayer[] = names.slice(0, o.players).map((name, i) => preparing
    ? { name, kills: 0, deaths: 0, damageDealt: 0, isAlive: true, secondChanceUsed: false }
    : { name, kills: [3, 1, 0, 2, 0, 1][i], deaths: [0, 1, 0, 0, 2, 0][i], damageDealt: [4520, 3210, 1890, 950, 410, 120][i], isAlive: over ? true : i !== 2, secondChanceUsed: i === 1 });
  const ch = (onTrack: number, pending: number): number =>
    preparing ? Challenge.PendingEnd : over ? (o.status === Status.Failed ? Challenge.Failed : Challenge.Passed) : active ? onTrack : pending;
  return {
    encounterId: def.encounterId || "encounter", status: o.status, passive: o.passive ?? false,
    currentWave: preparing ? 0 : over ? Math.max(0, waves - 1) : Math.min(1, Math.max(0, waves - 1)), totalWaves: waves,
    difficultyId: diffs[0] ?? null,
    elapsedMs: preparing ? 4000 : o.status === Status.Completed ? 412000 : 154000,
    timeLimitMs: preparing ? (((def.preparationSeconds as number | undefined) ?? 0) * 1000) : timeLimitMin * 60000,
    speedkillLimitMs: o.challenges ? 300000 : 0,
    cooldownRemainingMs: o.status === Status.Cooldown ? (((def.cooldownMinutes as number | undefined) ?? 0) * 60000 || 0) : 0,
    aliveMobCount: active ? 5 : 0, totalMobCount: preparing ? 0 : 12, killedMobCount: preparing ? 0 : over ? 12 : 7,
    bossWave: fighting, bossHealthPercent: fighting ? 0.65 : 0, bossName: fighting && boss ? `mob:${boss}` : null,
    aliveParticipants: preparing || over ? o.players : Math.max(0, o.players - (o.players > 2 ? 1 : 0)), totalParticipants: o.players,
    playerEntries: o.players > 0 ? players : null,
    challenges: o.challenges ? [
      { key: "speedkill", displayName: "Speedkill", status: ch(Challenge.OnTrack, Challenge.OnTrack) },
      { key: "deathless", displayName: "Deathless", status: preparing ? Challenge.PendingEnd : Challenge.Failed },
      { key: "enragebeat", displayName: "Enrage beat", status: ch(Challenge.PendingEnd, Challenge.PendingEnd), progressCurrent: over ? 5 : preparing ? 0 : 2, progressMax: 5 },
    ] : [],
    modifierName: o.modifier || null,
  };
}
