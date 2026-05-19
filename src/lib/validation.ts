/**
 * Quest Pack Validation — checks cross-references and required fields.
 */

export interface ValidationIssue {
  severity: "error" | "warning" | "info";
  entity: string;
  field: string;
  message: string;
  referencedValue: string;
}

interface QuestData {
  id: string;
  predecessor?: string;
  itemRewards?: { itemCode: string }[];
  randomItemRewards?: { items: { itemCode: string }[] };
  actionRewards?: { id: string }[];
  [key: string]: any;
}

interface BossHuntData {
  bossKey: string;
  questId: string;
}

interface NpcData {
  code: string;
  quest_giver?: {
    quests?: string[];
    alwaysquests?: string[];
    priorityquests?: string[];
    rotationpool?: string[];
  } | null;
}

export function validateQuestPack(
  quests: { path: string; data: QuestData }[],
  bosses: { data: { code: string } }[],
  bossHunts: { path: string; data: BossHuntData }[],
  npcs: { path: string; code: string; quest_giver: any | null }[],
  items: { item: { itemCode: string } }[],
  localization: { path: string; locale: string; data: Record<string, string> }[]
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  const questIds = new Set(quests.map((q) => q.data.id));
  const bossCodes = new Set(bosses.map((b) => b.data.code));
  const itemCodes = new Set(items.map((i) => i.item.itemCode));

  // 1. Check duplicate quest IDs
  const idCounts = new Map<string, string[]>();
  for (const q of quests) {
    const id = q.data.id;
    if (!idCounts.has(id)) idCounts.set(id, []);
    idCounts.get(id)!.push(q.path);
  }
  for (const [id, paths] of idCounts) {
    if (paths.length > 1) {
      issues.push({
        severity: "error",
        entity: id,
        field: "id",
        message: `Duplicate quest ID found in ${paths.length} files`,
        referencedValue: paths.join(", "),
      });
    }
  }

  // 2. Check predecessor references
  for (const q of quests) {
    if (q.data.predecessor && !questIds.has(q.data.predecessor)) {
      issues.push({
        severity: "warning",
        entity: q.data.id,
        field: "predecessor",
        message: "References non-existent quest",
        referencedValue: q.data.predecessor,
      });
    }
  }

  // 3. Check itemCode in rewards
  for (const q of quests) {
    for (const reward of q.data.itemRewards || []) {
      if (reward.itemCode && !itemCodes.has(reward.itemCode) && !reward.itemCode.startsWith("game:")) {
        issues.push({
          severity: "warning",
          entity: q.data.id,
          field: "itemRewards.itemCode",
          message: "References unknown item code",
          referencedValue: reward.itemCode,
        });
      }
    }
    if (q.data.randomItemRewards) {
      for (const item of q.data.randomItemRewards.items || []) {
        if (item.itemCode && !itemCodes.has(item.itemCode) && !item.itemCode.startsWith("game:")) {
          issues.push({
            severity: "warning",
            entity: q.data.id,
            field: "randomItemRewards.itemCode",
            message: "References unknown item code",
            referencedValue: item.itemCode,
          });
        }
      }
    }
  }

  // 4. Check BossHunt references
  for (const bh of bossHunts) {
    if (bh.data.bossKey && !bossCodes.has(bh.data.bossKey.split(":").pop() || "")) {
      // bossKey format is "modid:bosshunt:code" — check if any boss code matches the last segment
      const bossCode = bh.data.bossKey.split(":").pop() || "";
      if (!bossCodes.has(bossCode)) {
        issues.push({
          severity: "warning",
          entity: bh.path,
          field: "bossKey",
          message: "References unknown boss",
          referencedValue: bh.data.bossKey,
        });
      }
    }
    if (bh.data.questId && !questIds.has(bh.data.questId)) {
      issues.push({
        severity: "warning",
        entity: bh.path,
        field: "questId",
        message: "References unknown quest",
        referencedValue: bh.data.questId,
      });
    }
  }

  // 5. Check NPC quest giver references
  for (const npc of npcs) {
    if (!npc.quest_giver) continue;
    const qg = npc.quest_giver;
    const lists = ["quests", "alwaysquests", "priorityquests", "rotationpool"] as const;
    for (const listName of lists) {
      const questList = qg[listName] as string[] | undefined;
      if (!questList) continue;
      for (const qId of questList) {
        if (qId && !questIds.has(qId)) {
          issues.push({
            severity: "warning",
            entity: npc.code,
            field: listName,
            message: "References unknown quest",
            referencedValue: qId,
          });
        }
      }
    }
  }

  // 6. Check empty localization keys
  const allKeys = new Map<string, Set<string>>(); // locale -> keys
  for (const lf of localization) {
    if (!allKeys.has(lf.locale)) allKeys.set(lf.locale, new Set());
    if (lf.data && typeof lf.data === "object") {
      for (const key of Object.keys(lf.data)) {
        allKeys.get(lf.locale)!.add(key);
      }
    }
  }

  // Find keys with empty values
  let emptyKeyCount = 0;
  for (const lf of localization) {
    if (lf.data && typeof lf.data === "object") {
      for (const [key, value] of Object.entries(lf.data)) {
        if (value === "" || value === null) {
          emptyKeyCount++;
        }
      }
    }
  }
  if (emptyKeyCount > 0) {
    issues.push({
      severity: "info",
      entity: "localization",
      field: "keys",
      message: `${emptyKeyCount} localization key(s) have empty values`,
      referencedValue: "",
    });
  }

  return issues;
}
