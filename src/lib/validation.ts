/**
 * Unified pack validation engine — merges the old validation.ts/validator.ts.
 * One issue model, one rule set, catalog-aware (generated framework ids).
 */

import {
  FRAMEWORK_ACTION_IDS,
  FRAMEWORK_OBJECTIVE_IDS,
  FRAMEWORK_TRACKER_TYPES,
} from "./generated/frameworkCatalog";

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
}

export interface PackSnapshot {
  items?: { path?: string; item: { id?: string; itemCode?: string; name?: string; description?: string; attributes?: Record<string, number> } }[];
  bosses?: { path?: string; data: { code?: string; entityCode?: string } }[];
  quests?: { path?: string; category?: string; data: QuestLike }[];
  npcs?: { path?: string; code?: string; data?: any; questGiver?: any; quest_giver?: any }[];
  encounters?: { path?: string; data: any }[];
  langFiles?: { path?: string; locale: string; data: Record<string, string> }[];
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
  onFailedActions?: ActionLike[];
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
interface ActionLike { id?: string; objectiveId?: string; args?: string[]; onCompleteActions?: string; }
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
  const issues: ValidationIssue[] = [];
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
  const itemIds = new Set(items.map(i => i.item.id).filter(Boolean) as string[]);
  const itemCodes = new Set(items.map(i => i.item.itemCode).filter(Boolean) as string[]);

  const allLangKeys = new Set<string>();
  const langKeysByLocale = new Map<string, Set<string>>();
  let emptyLangValues = 0;
  for (const file of langFiles) {
    if (!langKeysByLocale.has(file.locale)) langKeysByLocale.set(file.locale, new Set());
    const set = langKeysByLocale.get(file.locale)!;
    for (const [key, value] of Object.entries(file.data ?? {})) {
      allLangKeys.add(key);
      set.add(key);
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
    if (qd.ambientActiveBoss && bossCodes.size > 0 && !bossCodes.has(qd.ambientActiveBoss))
      issues.push({ severity: "warning", entityType: "quest", entityId: id, field: "ambientActiveBoss", message: `Unknown boss key: "${qd.ambientActiveBoss}"`, missingKey: qd.ambientActiveBoss });

    // item rewards (skip vanilla game: codes — they resolve against the base game)
    for (const reward of qd.itemRewards ?? []) {
      checkItemCode(reward.itemCode, id, "itemRewards", itemCodes, issues);
    }
    for (const reward of qd.randomItemRewards?.items ?? []) {
      checkItemCode(reward.itemCode, id, "randomItemRewards", itemCodes, issues);
    }

    // reputation requirements
    for (const [i, req] of (qd.reputationRequirements ?? []).entries()) {
      if (!req.scope?.trim() || !req.id?.trim())
        issues.push({ severity: "warning", entityType: "quest", entityId: id, field: `reputationRequirements[${i}]`, message: "Reputation requirement missing scope or id" });
    }

    // action ids at root level
    for (const field of ["actionRewards", "onAcceptedActions", "onFailedActions"] as const) {
      checkActionList(qd[field], id, field, issues);
    }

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
    for (const [i, boss] of (enc.data?.ambient?.bosses ?? enc.data?.bosses ?? []).entries()) {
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

function checkItemCode(
  code: string | undefined, questId: string, field: string,
  itemCodes: Set<string>, issues: ValidationIssue[]
) {
  if (!code) return;
  if (code.startsWith("game:")) return; // vanilla item — resolves against base game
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

function findSimilar(needle: string, haystack: Set<string>, max = 3): string {
  const lower = needle.toLowerCase();
  const matches = [...haystack]
    .filter(s => s.toLowerCase().includes(lower.slice(0, 4)) || lower.includes(s.toLowerCase().slice(0, 4)))
    .slice(0, max);
  return matches.length > 0 ? `Similar: ${matches.join(", ")}` : "";
}
