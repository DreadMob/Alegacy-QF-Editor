/**
 * Unified pack validation engine — merges the old validation.ts/validator.ts.
 * One issue model, one rule set, catalog-aware (generated framework ids).
 */

import {
  FRAMEWORK_ACTION_IDS,
  FRAMEWORK_OBJECTIVE_IDS,
  FRAMEWORK_TRACKER_TYPES,
  ACTION_MIN_ARGS,
  DEPRECATED_ACTION_ALIASES,
  QUEST_JSON_KEYS,
} from "./generated/frameworkCatalog";
import { parseActionString } from "./questNormalize";

export interface ValidationIssue {
  severity: "error" | "warning" | "info";
  entityType: string; // "quest" | "item" | "npc" | "encounter" | "localization" | ...
  entityId: string;
  field: string;
  message: string;
  /** The missing/unknown referenced key or id */
  missingKey?: string;
  /** Suggested fix or similar values */
  hint?: string;
  /** Framework validator code (Q007, Q045 …) when the rule mirrors one */
  code?: string;
}

export interface PackSnapshot {
  readErrors?: { path: string; message: string }[];
  items?: { path?: string; item: { id?: string; itemCode?: string; name?: string; description?: string; attributes?: Record<string, number> } }[];
  bosses?: { path?: string; data: { code?: string; entityCode?: string } }[];
  quests?: { path?: string; category?: string; data: QuestLike }[];
  npcs?: { path?: string; code?: string; data?: any; questGiver?: any; quest_giver?: any }[];
  encounters?: { path?: string; data: any }[];
  langFiles?: { path?: string; domain?: string; locale: string; data: Record<string, string> }[];
  /** Item/block/entity asset codes of the pack (domain:code), as scanned from asset types. */
  assetCodes?: string[];
}

interface QuestLike {
  id?: string;
  predecessor?: string;
  predecessors?: string[];
  descriptionLangKey?: string;
  titleLangKey?: string;
  ambientActiveBoss?: string;
  itemRewards?: { itemCode?: string }[];
  randomItemRewards?: { items?: { itemCode?: string }[] };
  actionRewards?: ActionLike[];
  onAcceptedActions?: ActionLike[];
  killObjectives?: ObjectiveLike[];
  gatherObjectives?: ObjectiveLike[];
  blockBreakObjectives?: ObjectiveLike[];
  blockPlaceObjectives?: ObjectiveLike[];
  interactObjectives?: ObjectiveLike[];
  customObjectives?: ObjectiveLike[];
  actionObjectives?: ActionLike[];
  stages?: StageLike[];
  reputationRequirements?: { scope?: string; id?: string; minValue?: number }[];
  [key: string]: any;
}
interface ActionLike { id?: string; objectiveId?: string; args?: string[]; onCompleteActions?: string; [key: string]: any; }
interface ObjectiveLike { validCodes?: string[]; validTags?: string[]; demand?: number; type?: string; [key: string]: any; }
interface StageLike {
  stageTitleLangKey?: string;
  descriptionLangKey?: string;
  killObjectives?: ObjectiveLike[];
  gatherObjectives?: ObjectiveLike[];
  blockBreakObjectives?: ObjectiveLike[];
  blockPlaceObjectives?: ObjectiveLike[];
  interactObjectives?: ObjectiveLike[];
  customObjectives?: ObjectiveLike[];
  actionObjectives?: ActionLike[];
  onStageCompleteActions?: ActionLike[];
}

const ACTION_IDS = new Set<string>(FRAMEWORK_ACTION_IDS);
const OBJECTIVE_IDS = new Set<string>(FRAMEWORK_OBJECTIVE_IDS);
const TRACKER_TYPES = new Set<string>(FRAMEWORK_TRACKER_TYPES);

/** Built-in objective list fields that exist at quest root and in each stage. */
const OBJECTIVE_LISTS = [
  "killObjectives", "gatherObjectives", "blockBreakObjectives",
  "blockPlaceObjectives", "interactObjectives", "customObjectives",
] as const;

export function validateAll(pack: PackSnapshot): ValidationIssue[] {
  const issues: ValidationIssue[] = (pack.readErrors ?? []).map(({ path, message }) => ({
    severity: "error", entityType: "system", entityId: path, field: "", message,
  }));
  const quests = pack.quests ?? [];
  const bosses = pack.bosses ?? [];
  const npcs = pack.npcs ?? [];
  const items = pack.items ?? [];
  const langFiles = pack.langFiles ?? [];

  // ── Indexes ──────────────────────────────────────────────────────────────
  const questIds = new Set(quests.map(q => q.data.id).filter(Boolean) as string[]);
  const bossCodes = new Set(
    bosses.flatMap(b => [b.data.code, b.data.entityCode].filter(Boolean) as string[])
  );
  const encounterBossKeys = new Set(
    (pack.encounters ?? []).flatMap((e: any) => (e.data?.mode?.bosses ?? []).map((b: any) => b?.bossKey)).filter(Boolean) as string[]
  );
  const itemIds = new Set(items.map(i => i.item.id).filter(Boolean) as string[]);
  const itemCodes = new Set(items.map(i => i.item.itemCode).filter(Boolean) as string[]);
  // Quest rewards name real game assets, not action-item ids from itemconfig.
  // When the panel supplies the scanned asset index, use it; the itemconfig set is only a fallback for tests/embedders.
  const rewardItemCodes = pack.assetCodes ? new Set(pack.assetCodes) : itemCodes;

  const allLangKeys = new Set<string>();
  const langKeysByLocale = new Map<string, Set<string>>();
  let emptyLangValues = 0;
  for (const file of langFiles) {
    if (!langKeysByLocale.has(file.locale)) langKeysByLocale.set(file.locale, new Set());
    const set = langKeysByLocale.get(file.locale)!;
    for (const [key, value] of Object.entries(file.data ?? {})) {
      const qualified = file.domain && !key.includes(":") ? `${file.domain}:${key}` : key;
      allLangKeys.add(qualified);
      set.add(qualified);
      if (value === "" || value == null) emptyLangValues++;
    }
  }

  // ── Items ────────────────────────────────────────────────────────────────
  const seenItemIds = new Map<string, number>();
  for (const { item } of items) {
    const id = item.id || "(empty)";
    const count = (seenItemIds.get(id) || 0) + 1;
    seenItemIds.set(id, count);
    if (count > 1) issues.push({ severity: "error", entityType: "item", entityId: id, field: "id", message: `Duplicate item ID: "${id}"` });
    if (!item.id?.trim()) issues.push({ severity: "error", entityType: "item", entityId: "(empty)", field: "id", message: "Item ID is empty" });
    if (!item.itemCode?.trim()) issues.push({ severity: "error", entityType: "item", entityId: id, field: "itemCode", message: "Item code is empty" });
    if (item.attributes && Object.keys(item.attributes).length === 0)
      issues.push({ severity: "warning", entityType: "item", entityId: id, field: "attributes", message: "Item has no attributes" });
    if (allLangKeys.size > 0) {
      checkLangKey(item.name, "name", "item", id, allLangKeys, issues);
      checkLangKey(item.description, "description", "item", id, allLangKeys, issues);
    }
  }

  // ── Quests ───────────────────────────────────────────────────────────────
  const questsById = new Map<string, string[]>();
  for (const q of quests) {
    const id = q.data.id || "(empty)";
    (questsById.get(id) ?? questsById.set(id, []).get(id)!).push(q.path ?? "?");
  }
  for (const [id, paths] of questsById) {
    if (paths.length > 1)
      issues.push({ severity: "error", entityType: "quest", entityId: id, field: "id", message: `Duplicate quest ID in ${paths.length} files`, hint: paths.join(", ") });
  }

  for (const q of quests) {
    const qd = q.data;
    const id = qd.id || "(empty)";
    if (!qd.id?.trim()) issues.push({ severity: "error", entityType: "quest", entityId: "(empty)", field: "id", message: "Quest ID is empty" });

    // predecessor + predecessors[]
    for (const [field, ref] of [["predecessor", qd.predecessor] as const, ...((qd.predecessors ?? []).map(p => ["predecessors[]", p] as const))]) {
      if (ref && !questIds.has(ref))
        issues.push({ severity: "warning", entityType: "quest", entityId: id, field, message: `References non-existent quest: "${ref}"`, missingKey: ref, hint: findSimilar(ref, questIds) });
    }

    // lang keys
    if (allLangKeys.size > 0) {
      checkLangKey(qd.titleLangKey, "titleLangKey", "quest", id, allLangKeys, issues);
      checkLangKey(qd.descriptionLangKey, "descriptionLangKey", "quest", id, allLangKeys, issues);
    }

    // ambient boss gate
    // ambientActiveBoss is an encounter boss key (mode.bosses[].bossKey, e.g. albase:bosshunt:bonecolossus), not an entity code.
    if (qd.ambientActiveBoss && encounterBossKeys.size > 0 && !encounterBossKeys.has(qd.ambientActiveBoss))
      issues.push({ severity: "warning", entityType: "quest", entityId: id, field: "ambientActiveBoss", message: `Unknown boss key: "${qd.ambientActiveBoss}"`, missingKey: qd.ambientActiveBoss });

    // item rewards (skip vanilla game: codes — they resolve against the base game)
    const packDomain = assetDomainFromPath(q.path) ?? (qd.id?.includes(":") ? qd.id.split(":")[0] : undefined);
    for (const reward of qd.itemRewards ?? []) {
      checkItemCode(reward.itemCode, id, "itemRewards", rewardItemCodes, issues, packDomain);
    }
    for (const reward of qd.randomItemRewards?.items ?? []) {
      checkItemCode(reward.itemCode, id, "randomItemRewards", rewardItemCodes, issues, packDomain);
    }

    // reputation requirements
    for (const [i, req] of (qd.reputationRequirements ?? []).entries()) {
      if (!req.scope?.trim() || !req.id?.trim())
        issues.push({ severity: "warning", entityType: "quest", entityId: id, field: `reputationRequirements[${i}]`, message: "Reputation requirement missing scope or id" });
    }

    // action ids at root level
    for (const field of ["actionRewards", "onAcceptedActions"] as const) {
      checkActionList(qd[field], id, field, issues);
    }

    // rules shared with the framework's QuestPackValidator (unknown fields, arg counts, random targets)
    issues.push(...questFrameworkRules(qd));

    // objectives at root + per stage
    const scopes: { label: string; node: QuestLike | StageLike }[] = qd.stages?.length
      ? qd.stages.map((s, i) => ({ label: `stage ${i + 1}`, node: s }))
      : [{ label: "root", node: qd }];

    for (const { label, node } of scopes) {
      checkActionList(node.actionObjectives, id, `${label}.actionObjectives`, issues, OBJECTIVE_IDS, "objective");
      checkActionList((node as StageLike).onStageCompleteActions, id, `${label}.onStageCompleteActions`, issues);
      for (const listField of OBJECTIVE_LISTS) {
        const list = (node as any)[listField] as ObjectiveLike[] | undefined;
        for (const [i, obj] of (list ?? []).entries()) {
          if (listField === "customObjectives" && obj.type && !TRACKER_TYPES.has(obj.type))
            issues.push({ severity: "warning", entityType: "quest", entityId: id, field: `${label}.${listField}[${i}].type`, message: `Unknown tracker type: "${obj.type}"`, missingKey: obj.type, hint: `Registered: ${[...TRACKER_TYPES].join(", ")}` });
          if (obj.demand != null && obj.demand < 1)
            issues.push({ severity: "warning", entityType: "quest", entityId: id, field: `${label}.${listField}[${i}].demand`, message: `demand must be ≥ 1 (got ${obj.demand})` });
        }
      }
      // stage lang keys
      if (allLangKeys.size > 0 && label !== "root") {
        checkLangKey((node as StageLike).stageTitleLangKey, `${label}.stageTitleLangKey`, "quest", id, allLangKeys, issues);
        checkLangKey((node as StageLike).descriptionLangKey, `${label}.descriptionLangKey`, "quest", id, allLangKeys, issues);
      }
    }
  }

  // ── NPCs: quest-giver quest lists ────────────────────────────────────────
  for (const npc of npcs) {
    const qg = npc.questGiver ?? npc.quest_giver ?? npc.data?.quest_giver;
    if (!qg) continue;
    const code = npc.code ?? npc.data?.code ?? "?";
    if (Array.isArray(qg.rotationpool) && qg.rotationpool.length === 0)
      issues.push({ severity: "warning", entityType: "npc", entityId: code, field: "quest_giver.rotationpool", message: "Empty rotationpool: the NPC offers none of its quests (remove the key to use \"quests\")" });
    for (const listName of ["quests", "alwaysquests", "priorityquests", "rotationpool"]) {
      const list = qg[listName];
      if (!Array.isArray(list)) continue;
      for (const qId of list) {
        if (qId && !questIds.has(qId))
          issues.push({ severity: "warning", entityType: "npc", entityId: code, field: `quest_giver.${listName}`, message: `References unknown quest: "${qId}"`, missingKey: qId, hint: findSimilar(qId, questIds) });
      }
    }
  }

  // ── Encounters: boss + quest refs ────────────────────────────────────────
  for (const enc of pack.encounters ?? []) {
    const id = enc.data?.encounterId ?? enc.path ?? "?";
    for (const [i, boss] of (enc.data?.mode?.bosses ?? enc.data?.bosses ?? []).entries()) {
      const ref = boss?.bossKey ?? boss?.entityCode;
      if (ref && bossCodes.size > 0 && !bossCodes.has(ref) && !bossCodes.has(ref.split(":").pop()!))
        issues.push({ severity: "warning", entityType: "encounter", entityId: id, field: `bosses[${i}]`, message: `Unknown boss: "${ref}"`, missingKey: ref });
    }
  }

  // ── Localization ─────────────────────────────────────────────────────────
  if (langKeysByLocale.size > 1) {
    const locales = [...langKeysByLocale.keys()].sort();
    const primary = locales.includes("en") ? "en" : locales[0];
    const primaryKeys = langKeysByLocale.get(primary)!;
    for (const [locale, keys] of langKeysByLocale) {
      if (locale === primary) continue;
      for (const key of primaryKeys) {
        if (!keys.has(key))
          issues.push({ severity: "warning", entityType: "localization", entityId: locale, field: "missing_key", message: `Key "${key}" exists in ${primary} but missing in ${locale}`, missingKey: key });
      }
      for (const key of keys) {
        if (!primaryKeys.has(key))
          issues.push({ severity: "warning", entityType: "localization", entityId: locale, field: "orphan_key", message: `Key "${key}" exists in ${locale} but not in ${primary}`, missingKey: key });
      }
    }
  }
  if (emptyLangValues > 0)
    issues.push({ severity: "info", entityType: "localization", entityId: "*", field: "values", message: `${emptyLangValues} localization key(s) have empty values` });

  return issues;
}

function checkLangKey(
  value: string | undefined, field: string, entityType: string, entityId: string,
  allLangKeys: Set<string>, issues: ValidationIssue[]
) {
  if (!value) return;
  if (/^[a-z0-9_-]+:[a-z0-9_.-]+$/i.test(value) && !allLangKeys.has(value))
    issues.push({ severity: "warning", entityType, entityId, field, message: `Lang key not found: "${value}"`, missingKey: value });
}

function assetDomainFromPath(path: string | undefined): string | undefined {
  return path?.match(/[\\/]assets[\\/]([^\\/]+)[\\/]/)?.[1];
}

function checkItemCode(
  code: string | undefined, questId: string, field: string,
  itemCodes: Set<string>, issues: ValidationIssue[], packDomain?: string
) {
  if (!code) return;
  if (code.startsWith("game:")) return; // vanilla item — resolves against base game
  // Like QuestPackValidator: a reward in another namespace belongs to another mod/pack.
  if (packDomain && code.includes(":") && code.split(":")[0] !== packDomain) return;
  if (!itemCodes.has(code))
    issues.push({ severity: "warning", entityType: "quest", entityId: questId, field, message: `References unknown item code: "${code}"`, missingKey: code, hint: findSimilar(code, itemCodes) });
}

function checkActionList(
  actions: ActionLike[] | undefined, questId: string, field: string,
  issues: ValidationIssue[], idSet: Set<string> = ACTION_IDS, kind = "action"
) {
  for (const [i, a] of (actions ?? []).entries()) {
    if (a?.id && !idSet.has(a.id))
      issues.push({ severity: "warning", entityType: "quest", entityId: questId, field: `${field}[${i}]`, message: `Unknown ${kind} id: "${a.id}"`, missingKey: a.id });
    // onCompleteActions is a command string like "action arg1 arg2" — check the id
    if (a?.onCompleteActions) {
      const first = a.onCompleteActions.trim().split(/\s+/)[0];
      if (first && !ACTION_IDS.has(first))
        issues.push({ severity: "warning", entityType: "quest", entityId: questId, field: `${field}[${i}].onCompleteActions`, message: `Unknown action id in command string: "${first}"`, missingKey: first });
    }
  }
}

/**
 * Per-quest rules that mirror the framework's QuestPackValidator one to one:
 * Q007 unknown JSON field, Q043 old action alias, Q045 too few action args,
 * Q046–Q048 random-target halves (randomkill / randomitem / takerandomitems).
 */
export function questFrameworkRules(qd: QuestLike): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const id = qd?.id || "(empty)";
  if (!qd || typeof qd !== "object") return issues;
  const add = (severity: ValidationIssue["severity"], code: string, field: string, message: string, extra: Partial<ValidationIssue> = {}) =>
    issues.push({ severity, entityType: "quest", entityId: id, field, message, code, ...extra });

  // Q007 — QuestJsonKeys.Unknown
  for (const { key, at, known } of unknownQuestKeys(qd)) {
    const hint = closestKey(key, known);
    add("warning", "Q007", `${at}${key}`, `Unknown field '${at}${key}' — the framework ignores it`, {
      missingKey: key, hint: hint ? `Did you mean '${hint}'?` : undefined,
    });
  }

  // Q043 / Q045 — action lists and action strings
  const actionList = (list: unknown, where: string) => {
    if (!Array.isArray(list)) return;
    list.forEach((a: ActionLike, i) => {
      if (!a || typeof a !== "object" || !a.id) return;
      checkAlias(a.id, `${where}[${i}]`);
      const need = ACTION_MIN_ARGS[a.id.toLowerCase()];
      const got = Array.isArray(a.args) ? a.args.length : 0;
      if (need && Array.isArray(a.args ?? []) && got < need)
        add("error", "Q045", `${where}[${i}]`, `${where}[${i}] (${a.id}) needs at least ${need} args, got ${got}`);
      if (a.onCompleteActions) actionString(a.onCompleteActions, `${where}[${i}].onCompleteActions`);
    });
  };
  const actionString = (text: string, where: string) => {
    for (const a of parseActionString(text)) {
      checkAlias(a.id, where);
      const need = ACTION_MIN_ARGS[a.id.toLowerCase()];
      const got = a.args?.length ?? 0;
      if (need && got < need) add("error", "Q045", where, `${where}: '${a.id}' needs at least ${need} args, got ${got}`);
    }
  };
  const checkAlias = (actionId: string, where: string) => {
    const canonical = DEPRECATED_ACTION_ALIASES[actionId.toLowerCase()];
    if (canonical) add("warning", "Q043", where, `${where}: action '${actionId}' is an old alias, use '${canonical}'`);
  };

  actionList(qd.onAcceptedActions, "onAcceptedActions");
  actionList(qd.actionRewards, "actionRewards");
  const scopes: { at: string; node: QuestLike | StageLike }[] = qd.stages?.length
    ? qd.stages.map((s, i) => ({ at: `stages[${i}].`, node: s }))
    : [{ at: "", node: qd }];
  for (const { at, node } of scopes) {
    if (!node) continue;
    actionList((node as StageLike).onStageCompleteActions, `${at}onStageCompleteActions`);
    (node.actionObjectives ?? []).forEach((ao, i) => {
      if (ao?.onCompleteActions) actionString(ao.onCompleteActions, `${at}actionObjectives[${i}].onCompleteActions`);
    });
  }

  // Q046–Q048 — CheckRandomTargets (root and every stage, whichever the quest uses)
  const actionIds = new Set<string>();
  const objectiveIds = new Set<string>();
  const ids = (list: unknown, into: Set<string>) => {
    if (Array.isArray(list)) for (const a of list) if (a && typeof a === "object" && a.id) into.add(String(a.id).toLowerCase());
  };
  ids(qd.onAcceptedActions, actionIds);
  ids(qd.actionRewards, actionIds);
  ids(qd.actionObjectives, objectiveIds);
  for (const s of qd.stages ?? []) {
    ids(s?.onStageCompleteActions, actionIds);
    ids(s?.actionObjectives, objectiveIds);
  }
  const rollsKill = actionIds.has("randomkill") || actionIds.has("rollkillobjectives");
  if (objectiveIds.has("randomkill") && !rollsKill)
    add("warning", "Q046", "onAcceptedActions", "Has a 'randomkill' objective but no 'randomkill' action in onAcceptedActions — nothing is rolled, the objective never completes");
  if (rollsKill && !objectiveIds.has("randomkill"))
    add("warning", "Q046", "actionObjectives", "Rolls random kill targets but has no 'randomkill' action objective — the kills are never checked");
  if (objectiveIds.has("randomitem") && !actionIds.has("randomitem"))
    add("warning", "Q047", "onAcceptedActions", "Has a 'randomitem' objective but no 'randomitem' action in onAcceptedActions — nothing is rolled, the objective never completes");
  if (actionIds.has("randomitem") && !objectiveIds.has("randomitem"))
    add("warning", "Q047", "actionObjectives", "Rolls random items but has no 'randomitem' action objective — the items are never checked");
  if (objectiveIds.has("randomitem") && !actionIds.has("takerandomitems"))
    add("warning", "Q048", "actionRewards", "Has a 'randomitem' objective but no 'takerandomitems' in actionRewards — the player keeps the items on turn-in");

  return issues;
}

/** "$schema", "_note", "comment" — author annotations, not typos (QuestJsonKeys.IsComment). */
function isCommentKey(key: string): boolean {
  const k = key.toLowerCase();
  return key.startsWith("$") || key.startsWith("_") || key.startsWith("//") || k === "comment" || k === "comments";
}

/** Unknown keys with their JSON path, walked like QuestJsonKeys.Unknown. Keys match case-insensitively (Json.NET). */
export function unknownQuestKeys(qd: QuestLike): { key: string; at: string; known: string[] }[] {
  const out: { key: string; at: string; known: string[] }[] = [];
  const check = (model: unknown, cls: string, at: string) => {
    if (!model || typeof model !== "object" || Array.isArray(model)) return;
    const known = QUEST_JSON_KEYS[cls] ?? [];
    const lower = new Set(known.map(k => k.toLowerCase()));
    for (const key of Object.keys(model)) {
      if (isCommentKey(key) || lower.has(key.toLowerCase())) continue;
      out.push({ key, at, known });
    }
  };
  const actions = (list: unknown, at: string) => {
    if (Array.isArray(list)) list.forEach((a, i) => check(a, "ActionWithArgs", `${at}[${i}].`));
  };
  const models = (list: unknown, cls: string, at: string) => {
    if (!Array.isArray(list)) return;
    list.forEach((o, i) => {
      check(o, cls, `${at}[${i}].`);
      if (o && typeof o === "object") actions((o as ObjectiveLike).actionRewards, `${at}[${i}].actionRewards`);
    });
  };
  const objectives = (node: any, at: string) => {
    for (const f of OBJECTIVE_LISTS) models(node[f], f === "customObjectives" ? "CustomObjective" : "Objective", at + f);
    actions(node.actionObjectives, at + "actionObjectives");
  };

  check(qd, "Quest", "");
  objectives(qd, "");
  actions(qd.onAcceptedActions, "onAcceptedActions");
  actions(qd.actionRewards, "actionRewards");
  models(qd.itemRewards, "ItemReward", "itemRewards");
  models(qd.reputationRequirements, "QuestReputationRequirement", "reputationRequirements");
  if (qd.randomItemRewards && typeof qd.randomItemRewards === "object") {
    check(qd.randomItemRewards, "RandomItemReward", "randomItemRewards.");
    models(qd.randomItemRewards.items, "RandomItem", "randomItemRewards.items");
  }
  (Array.isArray(qd.stages) ? qd.stages : []).forEach((stage, s) => {
    if (!stage) return;
    const at = `stages[${s}].`;
    check(stage, "QuestStage", at);
    objectives(stage, at);
    actions(stage.onStageCompleteActions, at + "onStageCompleteActions");
  });
  return out;
}

/** The known key a typo most likely meant: edit distance ≤ 1/3 of its length (min 2) — QuestJsonKeys.Closest. */
function closestKey(key: string, known: string[]): string | null {
  let best: string | null = null;
  let bestDist = Infinity;
  const limit = Math.max(2, Math.floor(key.length / 3));
  for (const k of known) {
    const d = editDistance(key.toLowerCase(), k.toLowerCase());
    if (d < bestDist) { bestDist = d; best = k; }
  }
  return bestDist <= limit ? best : null;
}

function editDistance(a: string, b: string): number {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  let cur = new Array<number>(b.length + 1);
  for (let i = 1; i <= a.length; i++) {
    cur[0] = i;
    for (let j = 1; j <= b.length; j++)
      cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    [prev, cur] = [cur, prev];
  }
  return prev[b.length];
}

function findSimilar(needle: string, haystack: Set<string>, max = 3): string {
  const lower = needle.toLowerCase();
  const matches = [...haystack]
    .filter(s => s.toLowerCase().includes(lower.slice(0, 4)) || lower.includes(s.toLowerCase().slice(0, 4)))
    .slice(0, max);
  return matches.length > 0 ? `Similar: ${matches.join(", ")}` : "";
}
