// What input a quest action / action-objective arg gets. The framework names the args (QuestActionArgs,
// ActionObjectiveArgs) but does not type them, so the kind comes from the name, with per-id overrides
// where one name means different things. A value the kind cannot show (a placeholder, an alternative
// arg form) always falls back to a plain text box, so nothing is lost.
import { ACTION_ARG_SIGNATURES, ACTION_OBJECTIVE_SIGNATURES, FRAMEWORK_OBJECTIVE_IDS } from "./generated/frameworkCatalog";
import { argName } from "./questEditorHelpers";
import type { PackIds } from "./packIds";
import { ACHIEVEMENT_EVENTS } from "./types";

export type PickSource = Exclude<keyof PackIds, "localization"> | "objectives";

export type ArgKind =
  | { kind: "number" }
  | { kind: "bool" }
  | { kind: "enum"; options: string[] }
  | { kind: "pick"; source?: PickSource; list?: readonly string[]; extra?: string[] }
  | { kind: "lang" }
  | { kind: "text" };

const NUMBER = { kind: "number" } as const;
const TEXT = { kind: "text" } as const;
const LANG = { kind: "lang" } as const;
const BOOL = { kind: "bool" } as const;
const pick = (source: PickSource, extra?: string[]): ArgKind => ({ kind: "pick", source, extra });
const QUEST = pick("quests", ["$quest"]);
const ENTITY = pick("entities");
const ITEM = pick("items");

const BY_NAME: Record<string, ArgKind> = {
  count: NUMBER, min: NUMBER, max: NUMBER, delta: NUMBER, amount: NUMBER, damage: NUMBER, seconds: NUMBER,
  delayMs: NUMBER, radius: NUMBER, slots: NUMBER, tab: NUMBER, meters: NUMBER, tier: NUMBER, requiredMin: NUMBER,
  volume: NUMBER, pitch: NUMBER, multiplier: NUMBER, chance: NUMBER,
  reset: BOOL, hidePrefix: BOOL,
  scope: { kind: "enum", options: ["npc", "faction", "progression"] },
  op: { kind: "enum", options: ["==", "=", "!=", ">", ">=", "<", "<="] },
  questId: QUEST,
  objectiveId: pick("objectives"), objective: pick("objectives"),
  entity: ENTITY, mobs: ENTITY, mob: ENTITY, target: ENTITY,
  item: ITEM, items: ITEM, container: ITEM, liquid: ITEM, block: ITEM, crop: ITEM,
  actionItem: pick("actionItems"),
  langKey: LANG, titleLangKey: LANG, textLangKey: LANG, option1LangKey: LANG, option2LangKey: LANG,
  achievement: pick("achievements"),
  rune: pick("runes"),
  currency: pick("currencies"),
  quizId: pick("quizzes"),
  encounter: pick("encounters"),
  musicKey: pick("musicKeys"),
  objectiveType: { kind: "pick", list: FRAMEWORK_OBJECTIVE_IDS },
};

/** "id.argName" → kind, where the name alone would be wrong. */
const BY_ID: Record<string, ArgKind> = {
  "openshop.shopId": pick("shops"),
  "openprivateshop.shopId": pick("privateShops"),
  "addreputation.target": pick("reputation"),
  "setquestgiverattribute.type": { kind: "enum", options: ["bool", "int", "string"] },
  "fireachievementevent.event": { kind: "pick", source: "achievementEvents", list: ACHIEVEMENT_EVENTS },
  "landclaimallowance.value": NUMBER,
  "landclaimmaxareas.value": NUMBER,
  "walkdistance.slot": NUMBER,
  "timeofday.mode": { kind: "enum", options: ["day", "night"] },
};

export function argKind(id: string, entry: string): ArgKind {
  const name = argName(entry);
  return BY_ID[`${id?.toLowerCase()}.${name}`] ?? BY_NAME[name] ?? TEXT;
}

export interface ArgSlot {
  /** Index into args (for a rest: the first extra value). */
  idx: number;
  entry: string;
  name: string;
  optional: boolean;
  def?: string;
  rest: boolean;
  kind: ArgKind;
}

/** Parsed signature entry. */
function slot(id: string, entry: string, idx: number): ArgSlot {
  const rest = entry.startsWith("...");
  const def = entry.match(/=(.*)$/)?.[1];
  return { idx, entry, name: argName(entry), optional: /[?~]$/.test(entry) || def !== undefined, def, rest, kind: argKind(id, entry) };
}

export function signatureFor(id: string, objective: boolean): string[] | undefined {
  return (objective ? ACTION_OBJECTIVE_SIGNATURES : ACTION_ARG_SIGNATURES)[id?.toLowerCase()];
}

/**
 * Fields to show for `args`: every named slot of the signature, then one field per value a rest takes
 * (or per extra value past an unknown/short signature, as text). Returns null for an unknown id.
 */
export function argSlots(id: string, args: string[], objective = false): ArgSlot[] | null {
  const sig = signatureFor(id, objective);
  if (!sig) return null;
  const out: ArgSlot[] = [];
  sig.forEach((entry, i) => { if (!entry.startsWith("...")) out.push(slot(id, entry, i)); });
  const restEntry = sig.find((e) => e.startsWith("..."));
  const restStart = restEntry ? sig.indexOf(restEntry) : sig.length;
  for (let i = restStart; i < args.length; i++) {
    out.push(restEntry ? { ...slot(id, restEntry, i), rest: true } : { idx: i, entry: "", name: `#${i + 1}`, optional: true, rest: false, kind: TEXT });
  }
  return out;
}

/** Index where the next rest value goes, or null when the signature has no rest. */
export function restIndex(id: string, args: string[], objective = false): number | null {
  const sig = signatureFor(id, objective);
  const i = sig?.findIndex((e) => e.startsWith("...")) ?? -1;
  return i < 0 ? null : Math.max(i, args.length);
}

/**
 * Sets arg `idx`; earlier missing args are filled with their default (or ""), and trailing empty
 * optional args are dropped so the written list stays as short as the framework allows.
 */
export function setArg(id: string, args: string[], idx: number, value: string, objective = false): string[] {
  const sig = signatureFor(id, objective) ?? [];
  const next = [...args];
  for (let i = next.length; i < idx; i++) next[i] = slot(id, sig[i] ?? "", i).def ?? "";
  next[idx] = value;
  while (next.length && next[next.length - 1] === "") next.pop();
  return next;
}

/** Arg `idx` removed (for rest values). */
export function removeArg(args: string[], idx: number): string[] {
  return args.filter((_, i) => i !== idx);
}
