import type { BossHuntConfig } from "./types";

// ─── Quest Template ─────────────────────────────────────────────────────────

export type QuestTemplateType = "blank" | "kill" | "gather" | "explore" | "staged";

export function createQuestTemplate(id: string, template: QuestTemplateType = "blank") {
  const base: any = {
    id,
    cooldown: -1,
    perPlayer: false,
    killObjectives: [],
    actionObjectives: [],
    gatherObjectives: [],
    itemRewards: [],
    actionRewards: [],
  };

  switch (template) {
    case "kill":
      base.killObjectives = [{ validCodes: ["entity-code"], demand: 3 }];
      base.itemRewards = [{ itemCode: "game:item-reward", amount: 1 }];
      break;
    case "gather":
      base.gatherObjectives = [{ validCodes: ["game:item-code"], demand: 5 }];
      base.itemRewards = [{ itemCode: "game:item-reward", amount: 1 }];
      break;
    case "explore":
      base.actionObjectives = [{ id: "reachwaypoint", args: [id], onCompleteActions: "" }];
      break;
    case "staged":
      delete base.killObjectives;
      delete base.actionObjectives;
      delete base.gatherObjectives;
      base.stages = [
        { stageTitleLangKey: `${id}-stage1-title`, actionObjectives: [{ id: "interactat", args: [id] }] },
        { stageTitleLangKey: `${id}-stage2-title`, killObjectives: [{ validCodes: ["entity-code"], demand: 1 }] },
      ];
      base.itemRewards = [{ itemCode: "game:item-reward", amount: 1 }];
      break;
  }

  return base;
}

// ─── Boss Templates ─────────────────────────────────────────────────────────

export type BossTemplateType = "basic" | "phased" | "summoner" | "tank" | "fast" | "bosshunt";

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
  } else if (template === "tank") {
    base.server.behaviors.push({ code: "taskentity", tasks: [] });
    (base.client as any).size = 1.5;
    base.hitboxSize = { x: Math.max(hitboxX, 1.2), y: Math.max(hitboxY, 2.0) };
  } else if (template === "fast") {
    base.server.behaviors.push({ code: "genericknockback", resistance: 1.0 });
    (base.client as any).size = 0.7;
  } else if (template === "bosshunt") {
    base.server.behaviors.push(
      { code: "bossphaseshift", stages: [{ whenHealthRelBelow: 0.5, cooldownSeconds: 45 }] },
      { code: "bosssummonritual", stages: [{ whenHealthRelBelow: 0.3, cooldownSeconds: 90 }] }
    );
  }

  return base;
}

// ─── NPC Template ───────────────────────────────────────────────────────────

export type NpcTemplateType = "questgiver" | "bosshunter" | "trader" | "plain";

export function createNpcTemplate(code: string, templateType: NpcTemplateType | boolean = "questgiver") {
  // Backward compat: boolean means isQuestGiver
  if (typeof templateType === "boolean") {
    templateType = templateType ? "questgiver" : "plain";
  }

  const entity: any = {
    code,
    server: {
      behaviors: [],
    },
    client: {
      behaviors: [],
    },
  };

  switch (templateType) {
    case "questgiver":
      entity.server.behaviors.push({
        code: "questgiver",
        quests: [],
        alwaysquests: [],
        priorityquests: [],
        rotationpool: [],
      });
      break;
    case "bosshunter":
      entity.server.behaviors.push({
        code: "questgiver",
        quests: [],
        alwaysquests: [],
        priorityquests: [],
        rotationpool: [],
        bosshuntactiveonly: true,
        singlequestatatime: true,
        maxavailablequests: 1,
      });
      break;
    case "trader":
      entity.server.behaviors.push({
        code: "questgiver",
        quests: [],
        alwaysquests: [],
        priorityquests: [],
        rotationpool: [],
        maxavailablequests: 3,
      });
      entity.server.behaviors.push({
        code: "trading",
        tradeItems: [],
      });
      break;
    case "plain":
      // No special behaviors
      break;
  }

  return entity;
}

// ─── Dialogue Template ──────────────────────────────────────────────────────

export function createDialogueTemplate(preset: "blank" | "greeting" | "quest" | "shop" = "blank") {
  if (preset === "blank") {
    return { components: [] };
  }

  if (preset === "greeting") {
    return {
      components: [
        { code: "root", owner: "npc", type: "talk", text: [{ value: "langkey:greeting" }] },
        { code: "bye", owner: "npc", type: "talk", text: [{ value: "langkey:farewell" }] },
      ],
    };
  }

  if (preset === "quest") {
    return {
      components: [
        { code: "root", owner: "npc", type: "talk", text: [{ value: "langkey:quest-intro" }] },
        { code: "accept", owner: "npc", type: "talk", text: [{ value: "langkey:quest-accept", trigger: "acceptquest" }] },
        { code: "decline", owner: "npc", type: "talk", text: [{ value: "langkey:quest-decline" }] },
        { code: "complete", owner: "npc", type: "talk", text: [{ value: "langkey:quest-complete", trigger: "completequest" }] },
      ],
    };
  }

  if (preset === "shop") {
    return {
      components: [
        { code: "root", owner: "npc", type: "talk", text: [{ value: "langkey:shop-greeting" }] },
        { code: "trade", owner: "npc", type: "talk", text: [{ value: "langkey:shop-open", trigger: "opentrade" }] },
        { code: "bye", owner: "npc", type: "talk", text: [{ value: "langkey:shop-farewell" }] },
      ],
    };
  }

  return { components: [] };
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
    effects: [],
    blockMove: false,
    blockEquip: false,
    blockDrop: false,
    blockDeath: false,
    blockGroundStorage: false,
  };
}
