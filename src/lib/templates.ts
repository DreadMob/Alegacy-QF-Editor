import type { BossHuntConfig } from "./types";

// ─── Quest Template ─────────────────────────────────────────────────────────

export function createQuestTemplate(id: string) {
  return {
    id,
    cooldown: -1,
    perPlayer: false,
    killObjectives: [],
    actionObjectives: [],
    gatherObjectives: [],
    itemRewards: [],
    actionRewards: [],
  };
}

// ─── Boss Templates ─────────────────────────────────────────────────────────

export type BossTemplateType = "basic" | "phased" | "summoner";

export function createBossTemplate(
  code: string,
  hp: number,
  hitboxX: number,
  hitboxY: number,
  template: BossTemplateType = "basic"
) {
  const base = {
    code,
    hitboxSize: { x: hitboxX, y: hitboxY },
    server: {
      behaviors: [
        { code: "health", maxhealth: hp, currenthealth: hp },
      ] as any[],
    },
    client: {
      behaviors: [],
    },
  };

  if (template === "phased") {
    base.server.behaviors.push({
      code: "bossphaseshift",
      stages: [
        { whenHealthRelBelow: 0.7, cooldownSeconds: 30 },
        { whenHealthRelBelow: 0.3, cooldownSeconds: 20 },
      ],
    });
  } else if (template === "summoner") {
    base.server.behaviors.push({
      code: "bosssummonritual",
      stages: [
        { whenHealthRelBelow: 0.5, cooldownSeconds: 60 },
      ],
    });
  }

  return base;
}

// ─── NPC Template ───────────────────────────────────────────────────────────

export function createNpcTemplate(code: string, isQuestGiver: boolean) {
  const entity: any = {
    code,
    server: {
      behaviors: [],
    },
    client: {
      behaviors: [],
    },
  };

  if (isQuestGiver) {
    entity.server.behaviors.push({
      code: "questgiver",
      quests: [],
      alwaysquests: [],
      priorityquests: [],
      rotationpool: [],
    });
  }

  return entity;
}

// ─── Dialogue Template ──────────────────────────────────────────────────────

export function createDialogueTemplate() {
  return {
    components: [],
  };
}

// ─── BossHunt Template ──────────────────────────────────────────────────────

export function createBossHuntTemplate(bossKey: string, questId: string): BossHuntConfig {
  return {
    bossKey,
    questId,
    relocateIntervalHours: 168,
    respawnInGameHours: 24,
    noRelocateAfterDamageMinutes: 10,
    rotationDays: 365,
    activationRange: 160,
    playerLockRange: 0,
  };
}

// ─── Item Template ──────────────────────────────────────────────────────────

export function createItemTemplate(id: string, itemCode: string, name = "", description = "") {
  return {
    id,
    itemCode,
    name,
    description,
    actions: [],
    attributes: {},
    showAttributes: [],
  };
}
