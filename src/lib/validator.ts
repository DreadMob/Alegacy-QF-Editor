// ─── Validation System ───────────────────────────────────────────────────────

export interface ValidationIssue {
  severity: "error" | "warning";
  entityType: "item" | "boss" | "quest" | "bosshunt" | "npc";
  entityId: string;
  field: string;
  message: string;
  /** Suggested fix or reference */
  hint?: string;
}

interface ItemData { id: string; itemCode: string; name?: string; attributes: Record<string, number>; }
interface QuestData { id: string; objectives?: any[]; rewards?: any[]; }
interface BossData { code: string; }

/**
 * Validate all loaded entities and return issues
 */
export function validateAll(
  items: { item: ItemData }[],
  bosses: { data: BossData }[],
  quests: { data: QuestData; category: string }[],
  bossHunts: { data: any }[],
  npcs: { data: any; questGiver: any }[]
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  // Build lookup sets
  const itemIds = new Set(items.map(i => i.item.id));
  const itemCodes = new Set(items.map(i => i.item.itemCode));
  const bossIds = new Set(bosses.map(b => b.data.code));
  const questIds = new Set(quests.map(q => q.data.id));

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

    // Check item rewards reference valid items
    if (data.rewards && Array.isArray(data.rewards)) {
      for (const reward of data.rewards) {
        if (reward.itemCode && !itemCodes.has(reward.itemCode)) {
          issues.push({
            severity: "warning", entityType: "quest", entityId: data.id, field: "rewards",
            message: `Reward references unknown item code: "${reward.itemCode}"`,
            hint: reward.itemCode
          });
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
        hint: data.questId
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
            hint: qId
          });
        }
      }
    }
  }

  return issues;
}
