// Item config types (from itemconfig/*.json)
export interface ItemAttribute {
  [key: string]: number;
}

export interface ActionItem {
  id: string;
  itemCode: string;
  name: string;
  description: string;
  actions: any[];
  attributes: ItemAttribute;
  showAttributes: string[];
  hideVanillaTooltips?: string[];
}

export interface ItemConfigFile {
  actionItems: ActionItem[];
}

// Item type definition (from itemtypes/*.json)
export interface ItemTypeFile {
  code: string;
  class?: string;
  maxstacksize?: number;
  storageFlags?: number;
  behaviors?: { name: string; [key: string]: any }[];
  attributes?: Record<string, any>;
  shape?: { base: string };
  textures?: Record<string, any>;
  [key: string]: any;
}

// Boss entity types
export interface BossStage {
  whenHealthRelBelow?: number;
  cooldownSeconds?: number;
  [key: string]: any;
}

export interface BossBehavior {
  code: string;
  stages?: BossStage[];
  [key: string]: any;
}

export interface BossEntity {
  code: string;
  class?: string;
  tags?: string[];
  hitboxSize?: { x: number; y: number };
  attributes?: Record<string, any>;
  server?: {
    behaviors: BossBehavior[];
  };
  client?: {
    behaviors: any[];
    animations?: any[];
    size?: number;
    shape?: { base: string };
  };
  sounds?: Record<string, string>;
  [key: string]: any;
}

// Boss hunt config
export interface BossHuntConfig {
  bossKey: string;
  questId: string;
  relocateIntervalHours: number;
  respawnInGameHours: number;
  noRelocateAfterDamageMinutes: number;
  rotationDays: number;
  activationRange: number;
  playerLockRange: number;
}

// Known attribute display names (bilingual) — only real attributes from configs
export const ATTRIBUTE_NAMES: Record<string, Record<string, string>> = {
  maxhealthflat: { ru: "HP (плоское)", en: "HP (flat)" },
  walkspeed: { ru: "Скорость", en: "Walk Speed" },
  attackpower: { ru: "Сила атаки", en: "Attack Power" },
  attackspeed: { ru: "Скорость атаки", en: "Attack Speed" },
  rangeddamagemult: { ru: "Урон дальнего (мн.)", en: "Ranged Dmg (mult)" },
  rangedaccuracy: { ru: "Точность", en: "Accuracy" },
  rangedchargspeed: { ru: "Скор. натяжения", en: "Draw Speed" },
  hungerrate: { ru: "Голод", en: "Hunger Rate" },
  warmth: { ru: "Тепло", en: "Warmth" },
  critchance: { ru: "Шанс крита", en: "Crit Chance" },
  critdamage: { ru: "Урон крита", en: "Crit Damage" },
  knockbackmult: { ru: "Отброс (мн.)", en: "Knockback (mult)" },
  bossdamage: { ru: "Урон боссам", en: "Boss Damage" },
  fullhpdamage: { ru: "Урон при полном HP", en: "Full HP Damage" },
  healonkill: { ru: "Лечение за убийство", en: "Heal on Kill" },
  viewdistance: { ru: "Дальность обзора", en: "View Distance" },
  maxoxygen: { ru: "Макс. кислород", en: "Max Oxygen" },
  filterchargehours: { ru: "Заряд фильтра (ч)", en: "Filter Charge (h)" },
  uraniummaskchargehours: { ru: "Заряд маски (ч)", en: "Mask Charge (h)" },
  furcoatchargehours: { ru: "Заряд шубы (ч)", en: "Coat Charge (h)" },
  secondchancecharges: { ru: "Заряды второго шанса", en: "Second Chance Charges" },
};

/** Attributes that are stored as decimals but displayed as percentages (0.05 = 5%) */
export const PERCENT_ATTRIBUTES = new Set([
  "walkspeed", "attackspeed", "rangeddamagemult", "rangedaccuracy", "rangedchargspeed",
  "hungerrate", "critchance", "critdamage", "knockbackmult", "bossdamage",
  "fullhpdamage", "healonkill",
]);

/** Convert raw value to display value (percentage if applicable) */
export function attrToDisplay(attr: string, raw: number): number {
  if (PERCENT_ATTRIBUTES.has(attr)) return raw * 100;
  return raw;
}

/** Convert display value back to raw (from percentage if applicable) */
export function attrFromDisplay(attr: string, display: number): number {
  if (PERCENT_ATTRIBUTES.has(attr)) return display / 100;
  return display;
}

/** Get suffix for display (% or empty) */
export function attrSuffix(attr: string): string {
  if (PERCENT_ATTRIBUTES.has(attr)) return "%";
  return "";
}

// Known boss ability codes with descriptions (bilingual)
export const BOSS_ABILITIES: Record<string, Record<string, string>> = {
  bossdash: { ru: "Рывок к цели", en: "Dash to target" },
  bossteleport: { ru: "Телепортация к цели", en: "Teleport to target" },
  bosssummonritual: { ru: "Ритуал призыва мобов", en: "Summon ritual" },
  bossperiodicspawn: { ru: "Периодический спавн мобов", en: "Periodic mob spawn" },
  bossashfloor: { ru: "Пепельный пол (замедление)", en: "Ash floor (slow)" },
  bossdamageinvulnerability: { ru: "Неуязвимость к урону", en: "Damage invulnerability" },
  bosspushback: { ru: "Отталкивание игроков", en: "Pushback" },
  bossstillnessmark: { ru: "Метка неподвижности (стан)", en: "Stillness mark (stun)" },
  bosswoundedmark: { ru: "Метка раненого (доп. урон)", en: "Wounded mark (bonus dmg)" },
  bosssurroundedresponse: { ru: "Реакция на окружение", en: "Surrounded response" },
  bosslifedrainnova: { ru: "Нова высасывания жизни", en: "Life drain nova" },
  bosspassiveregen: { ru: "Пассивная регенерация", en: "Passive regen" },
  bosscombatmarker: { ru: "Маркер боя", en: "Combat marker" },
  bosshastargetsync: { ru: "Синхронизация цели", en: "Target sync" },
  bossrespawn: { ru: "Респавн босса", en: "Boss respawn" },
  bossprojectile: { ru: "Снаряд", en: "Projectile" },
  bossgroundslam: { ru: "Удар по земле", en: "Ground slam" },
  bossspinattack: { ru: "Вращающаяся атака", en: "Spin attack" },
  bosschainlightning: { ru: "Цепная молния", en: "Chain lightning" },
  bossshield: { ru: "Щит", en: "Shield" },
  bossenrage: { ru: "Ярость", en: "Enrage" },
  bossphaseshift: { ru: "Смена фазы", en: "Phase shift" },
};

export const BOSS_ABILITY_CODES = Object.keys(BOSS_ABILITIES);


// All available quest objective types
export const QUEST_OBJECTIVES: Record<string, string> = {
  walkdistance: "Walk distance (meters)",
  randomkill: "Random kill (pre-rolled targets)",
  checkvariable: "Check player variable",
  timeofday: "Time of day gate",
  interactat: "Interact at coordinates",
  interactcount: "Interact count at coords",
  plantflowers: "Plant flowers nearby",
  hasattribute: "Has player attribute",
  reachwaypoint: "Reach waypoint",
  hasitem: "Has item in inventory",
  wearing: "Wearing item",
  interactwithentity: "Interact with entity",
  inland: "Inside land claim",
  landgate: "Land claim gate",
  killnear: "Kill near coordinate",
  killactiontarget: "Kill marked target",
  sequence: "Sequence of objectives",
  temporalstorm: "Survive temporal storms",
  killwithweapon: "Kill with weapon type",
  harvestcrop: "Harvest crops",
  mineblock: "Mine blocks",
  placeblock: "Place blocks",
  fishcatch: "Catch fish",
  timer: "Timer gate",
  craftitem: "Craft items",
  smeltitem: "Smelt items",
};

export const QUEST_OBJECTIVE_CODES = Object.keys(QUEST_OBJECTIVES);

// All available quest action types
export const QUEST_ACTIONS: Record<string, string> = {
  // Commands
  servercommand: "Execute server command",
  playercommand: "Execute player command",
  // Core quest
  acceptquest: "Accept quest",
  completequest: "Complete quest",
  despawnquestgiver: "Despawn quest giver",
  openquests: "Open quest selection GUI",
  trackboss: "Track boss distance",
  playsound: "Play sound",
  preloadbossmusic: "Preload boss music",
  // Items
  takeitem: "Take item from player",
  randomquestitem: "Give random quest item",
  giveitem: "Give item",
  questitem: "Give action item",
  giveactionitem: "Give action item (alias)",
  consumeactionitem: "Consume action item",
  // Journal
  addjournalentry: "Add journal entry",
  addvanillajournalentry: "Add vanilla journal entry",
  // Player
  addreputation: "Add reputation",
  addplayerattribute: "Set player attribute",
  addplayerint: "Add player int",
  landclaimallowance: "Set land claim allowance",
  landclaimmaxareas: "Set max land claim areas",
  removeplayerattribute: "Remove player attribute",
  healplayer: "Heal player",
  allowcharselonce: "Allow char selection once",
  addtraits: "Add traits",
  removetraits: "Remove traits",
  // Objective helpers
  resetwalkdistance: "Reset walk distance",
  checkobjective: "Force check objectives",
  markinteraction: "Mark interaction",
  markentityinteraction: "Mark entity interaction",
  randomkill: "Setup random kill targets",
  resettimer: "Reset timer",
  resetexperimentalobjective: "Reset experimental objective",
  // Entity spawning
  spawnentities: "Spawn entities at giver",
  spawnentitiesatplayer: "Spawn entities at player",
  spawnany: "Spawn random entity",
  spawnsmoke: "Spawn smoke effect",
  recruitentity: "Recruit entity",
  // Entity control
  cycleentityanimation: "Cycle entity animation",
  damageentity: "Damage entity",
  // UI
  showquiz: "Show quiz",
  closedialogue: "Close dialogue",
  revealname: "Reveal NPC name",
  notify: "Show notification",
  showquestfinaldialog: "Show quest final dialog",
  discover: "Show discovery message",
  // World
  cooldownblock: "Cooldown block",
  setquestgiverattribute: "Set quest giver attribute",
};

export const QUEST_ACTION_CODES = Object.keys(QUEST_ACTIONS);
