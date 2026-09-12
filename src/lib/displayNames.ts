/**
 * Resolves a human-facing display name for a content id using loaded
 * localization data. Returns "" when nothing matches — callers fall back to
 * rendering the raw id.
 *
 * Lang-key conventions observed in packs:
 *   quests:       <questId>-title / -name
 *   npcs:         nametag-<code> / npc-<code>-name
 *   entities:     item-creature-<code> / entityname-<code> / nametag-<code>
 *   items:        item-<code>-name / item-<code> / itemname-<code>
 *   achievements: ach-<bare> / ach-<bare>-title
 *   runes:        rune-<bare>-name
 *   encounters:   <nameKey field> handled by caller / encounter-<bare>-name
 *   generic:      <id> / <bare>
 */
export type DisplayNameKind =
  | "item"
  | "entity"
  | "npc"
  | "quest"
  | "encounter"
  | "achievement"
  | "rune"
  | "generic";

type LocData = Record<string, Record<string, string>> | undefined | null;

function candidates(kind: DisplayNameKind, id: string): string[] {
  const bare = id.includes(":") ? id.split(":").slice(1).join(":") : id;
  const both = [id, bare].filter((v, i, a) => a.indexOf(v) === i && v);

  const suffixes: Record<DisplayNameKind, string[]> = {
    quest: ["{v}-title", "{v}-name", "{v}"],
    npc: ["nametag-{v}", "npc-{v}-name", "{v}-nametag"],
    entity: ["item-creature-{v}", "entityname-{v}", "nametag-{v}"],
    item: ["item-{v}-name", "item-{v}", "itemname-{v}"],
    achievement: ["ach-{v}", "ach-{v}-title", "{v}-title", "{v}"],
    rune: ["rune-{v}-name", "rune-{v}"],
    encounter: ["encounter-{v}-name", "{v}-name", "{v}-title"],
    generic: ["{v}"],
  };

  const out: string[] = [];
  for (const v of both) for (const pat of suffixes[kind]) out.push(pat.replace("{v}", v));
  return out;
}

function lookup(loc: LocData, key: string, lang: string): string {
  if (!loc) return "";
  const hit = loc[lang]?.[key] ?? loc["ru"]?.[key] ?? loc["en"]?.[key];
  if (hit) return hit;
  for (const locTable of Object.values(loc)) {
    if (locTable?.[key]) return locTable[key];
  }
  return "";
}

export function resolveDisplayName(
  kind: DisplayNameKind,
  id: string | undefined | null,
  localizationData: LocData,
  lang: string,
): string {
  if (!id) return "";
  for (const key of candidates(kind, id)) {
    const hit = lookup(localizationData, key, lang);
    if (hit) return hit;
  }
  return "";
}

/** Shorthand: display name if found, otherwise the id itself. */
export function displayOrId(
  kind: DisplayNameKind,
  id: string | undefined | null,
  localizationData: LocData,
  lang: string,
): string {
  return resolveDisplayName(kind, id, localizationData, lang) || id || "";
}
