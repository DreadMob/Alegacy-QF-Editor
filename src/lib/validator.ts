// ─── Validation System ───────────────────────────────────────────────────────

export interface ValidationIssue {
  severity: "error" | "warning";
  entityType: "item" | "boss" | "quest" | "bosshunt" | "npc" | "localization";
  entityId: string;
  field: string;
  message: string;
  /** The missing key or reference */
  missingKey?: string;
  /** Suggested fix or reference */
  hint?: string;
}

interface ItemData { id: string; itemCode: string; name?: string; description?: string; attributes: Record<string, number>; }
interface QuestData {
  id: string;
  titleLangKey?: string;
  descriptionLangKey?: string;
  objectives?: any[];
  rewards?: any[];
  itemRewards?: any[];
  randomItemRewards?: any;
  killObjectives?: any[];
  actionObjectives?: any[];
  gatherObjectives?: any[];
  stages?: any[];
  [key: string]: any;
}
interface BossData { code: string; [key: string]: any; }
interface LangFileData { locale: string; data: Record<string, string>; }

/**
 * Validate all loaded entities and return issues.
 * Now includes localization key validation.
 */
export function validateAll(
  items: { item: ItemData }[],
  bosses: { data: BossData }[],
  quests: { data: QuestData; category: string }[],
  bossHunts: { data: any }[],
  npcs: { data: any; questGiver: any }[],
  langFiles?: LangFileData[]
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  // Build lookup sets
  const itemIds = new Set(items.map(i => i.item.id));
  const itemCodes = new Set(items.map(i => i.item.itemCode));
  const bossIds = new Set(bosses.map(b => b.data.code));
  const questIds = new Set(quests.map(q => q.data.id));

  // Build localization key index (all keys across all locales)
  const allLangKeys = new Set<string>();
  const langKeysByLocale = new Map<string, Set<string>>();
  if (langFiles) {
    for (const file of langFiles) {
      if (!langKeysByLocale.has(file.locale)) langKeysByLocale.set(file.locale, new Set());
      const localeKeys = langKeysByLocale.get(file.locale)!;
      for (const key of Object.keys(file.data)) {
        allLangKeys.add(key);
        localeKeys.add(key);
      }
    }
  }

  // === Item validation ===
  const seenItemIds = new Map<string, number>();
  for (const { item } of items) {
    // Duplicate ID
    const count = (seenItemIds.get(item.id) || 0) + 1;
    seenItemIds.set(item.id, count);
    if (count > 1) {
      issues.push({ severity: "error", entityType: "item", entityId: item.id, field: "id", message: `Duplicate item ID: "${item.id}"` });
    }

    // Empty required fields
    if (!item.id.trim()) {
      issues.push({ severity: "error", entityType: "item", entityId: item.id || "(empty)", field: "id", message: "Item ID is empty" });
    }
    if (!item.itemCode.trim()) {
      issues.push({ severity: "error", entityType: "item", entityId: item.id, field: "itemCode", message: "Item code is empty" });
    }

    // No attributes
    if (Object.keys(item.attributes).length === 0) {
      issues.push({ severity: "warning", entityType: "item", entityId: item.id, field: "attributes", message: "Item has no attributes" });
    }

    // Check lang key references in name/description
    if (allLangKeys.size > 0) {
      checkLangKeyField(item.name, "name", "item", item.id, allLangKeys, issues);
      checkLangKeyField(item.description, "description", "item", item.id, allLangKeys, issues);
    }
  }

  // === Quest validation ===
  const seenQuestIds = new Map<string, number>();
  for (const { data } of quests) {
    const count = (seenQuestIds.get(data.id) || 0) + 1;
    seenQuestIds.set(data.id, count);
    if (count > 1) {
      issues.push({ severity: "error", entityType: "quest", entityId: data.id, field: "id", message: `Duplicate quest ID: "${data.id}"` });
    }

    if (!data.id.trim()) {
      issues.push({ severity: "error", entityType: "quest", entityId: "(empty)", field: "id", message: "Quest ID is empty" });
    }

    // Check lang key references
    if (allLangKeys.size > 0) {
      checkLangKeyField(data.titleLangKey, "titleLangKey", "quest", data.id, allLangKeys, issues);
      checkLangKeyField(data.descriptionLangKey, "descriptionLangKey", "quest", data.id, allLangKeys, issues);

      // Check stages for lang keys
      if (data.stages && Array.isArray(data.stages)) {
        for (let i = 0; i < data.stages.length; i++) {
          const stage = data.stages[i];
          checkLangKeyField(stage.stageTitleLangKey, `stages[${i}].stageTitleLangKey`, "quest", data.id, allLangKeys, issues);
        }
      }
    }

    // Check item rewards reference valid items
    if (data.itemRewards && Array.isArray(data.itemRewards)) {
      for (const reward of data.itemRewards) {
        if (reward.itemCode && !itemCodes.has(reward.itemCode)) {
          issues.push({
            severity: "warning", entityType: "quest", entityId: data.id, field: "itemRewards",
            message: `Reward references unknown item code: "${reward.itemCode}"`,
            missingKey: reward.itemCode,
            hint: `Available codes: ${findSimilar(reward.itemCode, itemCodes)}`
          });
        }
      }
    }

    // Check randomItemRewards
    if (data.randomItemRewards?.items && Array.isArray(data.randomItemRewards.items)) {
      for (const reward of data.randomItemRewards.items) {
        if (reward.itemCode && !itemCodes.has(reward.itemCode)) {
          issues.push({
            severity: "warning", entityType: "quest", entityId: data.id, field: "randomItemRewards",
            message: `Random reward references unknown item code: "${reward.itemCode}"`,
            missingKey: reward.itemCode,
          });
        }
      }
    }

    // Check predecessor quest exists
    if (data.predecessor && !questIds.has(data.predecessor)) {
      issues.push({
        severity: "warning", entityType: "quest", entityId: data.id, field: "predecessor",
        message: `Predecessor quest not found: "${data.predecessor}"`,
        missingKey: data.predecessor,
      });
    }

    // Check kill objectives reference valid boss codes
    const allKillObjs = [...(data.killObjectives || []), ...(data.stages || []).flatMap((s: any) => s.killObjectives || [])];
    for (const obj of allKillObjs) {
      if (obj.validCodes && Array.isArray(obj.validCodes)) {
        for (const code of obj.validCodes) {
          // Kill objectives can reference any entity, not just bosses — skip validation for now
        }
      }
    }
  }

  // === Boss Hunt validation ===
  for (const { data } of bossHunts) {
    if (data.questId && !questIds.has(data.questId)) {
      issues.push({
        severity: "warning", entityType: "bosshunt", entityId: data.bossKey || "", field: "questId",
        message: `References unknown quest: "${data.questId}"`,
        missingKey: data.questId,
        hint: `Available quests: ${findSimilar(data.questId, questIds)}`
      });
    }
    if (data.bossKey && !bossIds.has(data.bossKey)) {
      issues.push({
        severity: "warning", entityType: "bosshunt", entityId: data.bossKey, field: "bossKey",
        message: `References unknown boss code: "${data.bossKey}"`,
        missingKey: data.bossKey,
      });
    }
  }

  // === NPC validation ===
  for (const { data, questGiver } of npcs) {
    if (!questGiver) continue;
    const code = data.code || "";

    // Check quest references
    const questLists = ["quests", "alwaysquests", "priorityquests", "rotationpool"];
    for (const listName of questLists) {
      const list = questGiver[listName];
      if (!Array.isArray(list)) continue;
      for (const qId of list) {
        if (qId && !questIds.has(qId)) {
          issues.push({
            severity: "warning", entityType: "npc", entityId: code, field: listName,
            message: `References unknown quest: "${qId}"`,
            missingKey: qId,
            hint: `Available quests: ${findSimilar(qId, questIds)}`
          });
        }
      }
    }

    // Check reputation NPC reference
    if (questGiver.reputationnpc && questGiver.reputationnpc !== "none") {
      // Could validate against reputation config NPCs
    }
  }

  // === Cross-locale localization validation ===
  if (langFiles && langKeysByLocale.size > 1) {
    const locales = [...langKeysByLocale.keys()].sort();
    const primaryLocale = locales[0]; // Usually 'en' or first alphabetically
    const primaryKeys = langKeysByLocale.get(primaryLocale)!;

    for (const [locale, keys] of langKeysByLocale) {
      if (locale === primaryLocale) continue;

      // Keys in primary but missing in this locale
      for (const key of primaryKeys) {
        if (!keys.has(key)) {
          issues.push({
            severity: "warning", entityType: "localization", entityId: locale,
            field: "missing_key",
            message: `Key "${key}" exists in ${primaryLocale} but missing in ${locale}`,
            missingKey: key,
          });
        }
      }

      // Keys in this locale but not in primary (orphaned)
      for (const key of keys) {
        if (!primaryKeys.has(key)) {
          issues.push({
            severity: "warning", entityType: "localization", entityId: locale,
            field: "orphan_key",
            message: `Key "${key}" exists in ${locale} but not in ${primaryLocale} (orphaned?)`,
            missingKey: key,
          });
        }
      }
    }
  }

  return issues;
}

/**
 * Check if a field value looks like a lang key reference and validate it exists
 */
function checkLangKeyField(
  value: string | undefined,
  field: string,
  entityType: ValidationIssue["entityType"],
  entityId: string,
  allLangKeys: Set<string>,
  issues: ValidationIssue[]
) {
  if (!value) return;

  // Detect lang key patterns: "modid:key-name" or "langkey:something"
  // Lang keys typically look like "domain:some-key" without spaces or HTML
  const isLangKey = /^[a-z0-9_-]+:[a-z0-9_.-]+$/i.test(value);
  if (isLangKey && !allLangKeys.has(value)) {
    issues.push({
      severity: "warning",
      entityType,
      entityId,
      field,
      message: `Lang key not found: "${value}"`,
      missingKey: value,
      hint: `Key "${value}" is not defined in any localization file`
    });
  }
}

/**
 * Find similar strings in a set (for suggestions)
 */
function findSimilar(needle: string, haystack: Set<string>, max = 3): string {
  const lower = needle.toLowerCase();
  const matches = [...haystack]
    .filter(s => s.toLowerCase().includes(lower.slice(0, 4)) || lower.includes(s.toLowerCase().slice(0, 4)))
    .slice(0, max);
  return matches.length > 0 ? matches.join(", ") : "(none similar)";
}
