// ─── Quest Template ─────────────────────────────────────────────────────────

export type QuestTemplateType =
  | "blank" | "kill" | "gather" | "explore" | "boss"
  | "escort" | "survive" | "random" | "chain" | "staged" | "encounter";

export interface QuestTemplateMeta {
  icon: string;
  nameKey: string;
  descKey: string;
}

export const QUEST_TEMPLATES: Record<QuestTemplateType, QuestTemplateMeta> = {
  blank:   { icon: "📄", nameKey: "tpl.blank",   descKey: "tpl.blankDesc" },
  kill:    { icon: "⚔️", nameKey: "tpl.kill",    descKey: "tpl.killDesc" },
  gather:  { icon: "📦", nameKey: "tpl.gather",  descKey: "tpl.gatherDesc" },
  explore: { icon: "🧭", nameKey: "tpl.explore", descKey: "tpl.exploreDesc" },
  boss:    { icon: "💀", nameKey: "tpl.boss",    descKey: "tpl.bossDesc" },
  escort:  { icon: "🛡️", nameKey: "tpl.escort",  descKey: "tpl.escortDesc" },
  survive: { icon: "⏱️", nameKey: "tpl.survive", descKey: "tpl.surviveDesc" },
  random:  { icon: "🎲", nameKey: "tpl.random",  descKey: "tpl.randomDesc" },
  chain:   { icon: "🔗", nameKey: "tpl.chain",   descKey: "tpl.chainDesc" },
  staged:  { icon: "📚", nameKey: "tpl.staged",  descKey: "tpl.stagedDesc" },
  encounter: { icon: "⚔️", nameKey: "tpl.encounter", descKey: "tpl.encounterDesc" },
};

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

  const strip = (...fields: string[]) => { for (const f of fields) delete base[f]; };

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
      base.actionObjectives = [{ id: "reachwaypoint", objectiveId: "waypoint", args: ["0,64,0", "5"], onCompleteActions: "" }];
      break;
    case "boss":
      // Boss kill: kill the boss entity, notify + completion sound
      base.killObjectives = [{ validCodes: ["<modid>:boss-entity-code"], demand: 1, nameKey: `${id}-target` }];
      base.actionRewards = [
        { id: "notify", args: [`${id}-done-notify`] },
        { id: "playsound", args: ["game:sounds/effect/transmute.ogg", "1.0", "1.0"] },
      ];
      base.itemRewards = [{ itemCode: "game:item-reward", amount: 1 }];
      break;
    case "escort":
      // Experimental escort objective: stay near the NPC for 120 s (or "waypoint", x, y, z, radius).
      // Needs Experiments.EscortObjective: true in the framework core config, or it never progresses.
      strip("killObjectives", "gatherObjectives");
      base.actionObjectives = [{ id: "escort", objectiveId: "escort", args: [id, "escort", "<npc-entity-code>", "120"] }];
      base.itemRewards = [{ itemCode: "game:item-reward", amount: 1 }];
      break;
    case "survive":
      // Experimental timer objective: the quest must be turned in within N seconds of accepting it
      strip("killObjectives", "gatherObjectives");
      base.actionObjectives = [{ id: "timer", objectiveId: "timelimit", args: [id, "timelimit", "300"] }];
      base.itemRewards = [{ itemCode: "game:item-reward", amount: 1 }];
      break;
    case "random":
      // Random targets rolled on accept: kill 3–5 of one mob from the list, bring 4–8 of one item;
      // takerandomitems removes the rolled items on turn-in.
      base.onAcceptedActions = [
        { id: "randomkill", args: ["1", "3", "5", `${id}-kill-notify`, "drifter-normal", "drifter-deep", "shiver"] },
        { id: "randomitem", args: ["1", "4", "8", "game:flaxfibers", "game:clay-blue", "game:redmeat-raw"] },
      ];
      base.actionObjectives = [
        { id: "randomkill", args: [id] },
        { id: "randomitem", args: [id] },
      ];
      base.actionRewards = [{ id: "takerandomitems", args: [] }];
      base.itemRewards = [{ itemCode: "game:item-reward", amount: 1 }];
      break;
    case "chain":
      // Follow-up quest — requires another quest completed first
      base.predecessor = "previous-quest-id";
      base.killObjectives = [{ validCodes: ["entity-code"], demand: 1 }];
      base.itemRewards = [{ itemCode: "game:item-reward", amount: 1 }];
      break;
    case "encounter":
      // Encounter-linked: createQuest() also writes a stub config/encounters/<id>.json whose
      // questHooks.onComplete names this quest, which force-completes it when the encounter is won.
      strip("killObjectives", "actionObjectives", "gatherObjectives");
      base.itemRewards = [{ itemCode: "game:item-reward", amount: 1 }];
      break;
    case "staged":
      strip("killObjectives", "actionObjectives", "gatherObjectives");
      base.stages = [
        { stageTitleLangKey: `${id}-stage1-title`, actionObjectives: [{ id: "interactat", objectiveId: "interact", args: ["0,64,0"] }] },
        { stageTitleLangKey: `${id}-stage2-title`, killObjectives: [{ validCodes: ["entity-code"], demand: 1 }] },
      ];
      base.itemRewards = [{ itemCode: "game:item-reward", amount: 1 }];
      break;
  }

  return base;
}

// ─── Boss Templates ─────────────────────────────────────────────────────────

export type BossTemplateType = "basic" | "phased" | "summoner" | "tank" | "fast";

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
  }

  return base;
}

// ─── NPC Template ───────────────────────────────────────────────────────────

export type NpcTemplateType = "questgiver" | "trader" | "plain";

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
      });
      break;
    case "trader":
      entity.server.behaviors.push({
        code: "questgiver",
        quests: [],
        alwaysquests: [],
        priorityquests: [],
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
        { code: "accept", owner: "npc", type: "talk", trigger: "openquests", text: [{ value: "langkey:quest-accept" }] },
        { code: "decline", owner: "npc", type: "talk", text: [{ value: "langkey:quest-decline" }] },
        { code: "complete", owner: "npc", type: "talk", text: [{ value: "langkey:quest-complete" }] },
      ],
    };
  }

  if (preset === "shop") {
    return {
      components: [
        { code: "root", owner: "npc", type: "talk", text: [{ value: "langkey:shop-greeting" }] },
        { code: "trade", owner: "npc", type: "talk", trigger: "opentrade", text: [{ value: "langkey:shop-open" }] },
        { code: "bye", owner: "npc", type: "talk", text: [{ value: "langkey:shop-farewell" }] },
      ],
    };
  }

  return { components: [] };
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
