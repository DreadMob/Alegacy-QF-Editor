// Item config types (from itemconfig/*.json)
export interface ItemAttribute {
  [key: string]: number;
}

export interface ItemEffect {
  trigger: string;
  id: string;
  args?: Record<string, any>;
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
  effects?: ItemEffect[];
  blockMove?: boolean;
  blockEquip?: boolean;
  blockDrop?: boolean;
  blockDeath?: boolean;
  blockGroundStorage?: boolean;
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

// Known item effect triggers with descriptions
export const EFFECT_TRIGGERS: Record<string, Record<string, string>> = {
  onUse: { ru: "При использовании", en: "On use" },
  onDamaged: { ru: "При получении урона", en: "On damaged" },
  onAttack: { ru: "При атаке", en: "On attack" },
  onKill: { ru: "При убийстве", en: "On kill" },
  onEquip: { ru: "При надевании", en: "On equip" },
  onUnequip: { ru: "При снятии", en: "On unequip" },
  onDeath: { ru: "При смерти", en: "On death" },
  onTick: { ru: "Каждый тик", en: "On tick" },
  onHit: { ru: "При попадании", en: "On hit" },
};

// Known item effect IDs with descriptions and arg schemas
export interface EffectArgSchema {
  key: string;
  type: "number" | "string" | "boolean";
  label: { ru: string; en: string };
  default?: any;
}

export const EFFECT_TYPES: Record<string, {
  desc: Record<string, string>;
  args: EffectArgSchema[];
}> = {
  dash_impulse: {
    desc: { ru: "Рывок (импульс движения)", en: "Dash (movement impulse)" },
    args: [
      { key: "launchPower", type: "number", label: { ru: "Сила рывка", en: "Launch power" }, default: 0.35 },
      { key: "vertical", type: "number", label: { ru: "Вертикальная сила", en: "Vertical power" }, default: 0.12 },
      { key: "cooldownMs", type: "number", label: { ru: "Кулдаун (мс)", en: "Cooldown (ms)" }, default: 4000 },
      { key: "baseDmgMin", type: "number", label: { ru: "Мин. базовый урон", en: "Min base dmg" }, default: 0 },
      { key: "baseDmgMax", type: "number", label: { ru: "Макс. базовый урон", en: "Max base dmg" }, default: 0.5 },
      { key: "stackDmgMin", type: "number", label: { ru: "Мин. урон стака", en: "Min stack dmg" }, default: 1.0 },
      { key: "stackDmgMax", type: "number", label: { ru: "Макс. урон стака", en: "Max stack dmg" }, default: 2.0 },
      { key: "maxStacks", type: "number", label: { ru: "Макс. стаков", en: "Max stacks" }, default: 5 },
    ],
  },
  damage_accumulator: {
    desc: { ru: "Аккумулятор урона (стаки)", en: "Damage accumulator (stacks)" },
    args: [
      { key: "stackThreshold", type: "number", label: { ru: "Порог стака", en: "Stack threshold" }, default: 5 },
      { key: "stackDecayMs", type: "number", label: { ru: "Затухание стака (мс)", en: "Stack decay (ms)" }, default: 5000 },
      { key: "cooldownMs", type: "number", label: { ru: "Кулдаун (мс)", en: "Cooldown (ms)" }, default: 20000 },
      { key: "fire", type: "string", label: { ru: "Срабатывание (эффект)", en: "Fire (effect)" }, default: "knockback_nova" },
      { key: "radius", type: "number", label: { ru: "Радиус", en: "Radius" }, default: 12.0 },
      { key: "knockbackPower", type: "number", label: { ru: "Сила отброса", en: "Knockback power" }, default: 7.0 },
      { key: "selfStabilize", type: "number", label: { ru: "Самостабилизация", en: "Self stabilize" }, default: 0.05 },
    ],
  },
  knockback_nova: {
    desc: { ru: "Нова отбрасывания", en: "Knockback nova" },
    args: [
      { key: "radius", type: "number", label: { ru: "Радиус", en: "Radius" }, default: 8.0 },
      { key: "knockbackPower", type: "number", label: { ru: "Сила отброса", en: "Knockback power" }, default: 5.0 },
    ],
  },
  heal_self: {
    desc: { ru: "Лечение себя", en: "Heal self" },
    args: [
      { key: "amount", type: "number", label: { ru: "Кол-во лечения", en: "Heal amount" }, default: 5 },
      { key: "cooldownMs", type: "number", label: { ru: "Кулдаун (мс)", en: "Cooldown (ms)" }, default: 10000 },
    ],
  },
  shield: {
    desc: { ru: "Щит (поглощение урона)", en: "Shield (damage absorb)" },
    args: [
      { key: "shieldAmount", type: "number", label: { ru: "Размер щита", en: "Shield amount" }, default: 20 },
      { key: "durationMs", type: "number", label: { ru: "Длительность (мс)", en: "Duration (ms)" }, default: 5000 },
      { key: "cooldownMs", type: "number", label: { ru: "Кулдаун (мс)", en: "Cooldown (ms)" }, default: 15000 },
    ],
  },
  buff_attribute: {
    desc: { ru: "Бафф атрибута", en: "Buff attribute" },
    args: [
      { key: "attribute", type: "string", label: { ru: "Атрибут", en: "Attribute" }, default: "attackspeed" },
      { key: "amount", type: "number", label: { ru: "Кол-во", en: "Amount" }, default: 0.1 },
      { key: "durationMs", type: "number", label: { ru: "Длительность (мс)", en: "Duration (ms)" }, default: 10000 },
      { key: "cooldownMs", type: "number", label: { ru: "Кулдаун (мс)", en: "Cooldown (ms)" }, default: 20000 },
    ],
  },
  poison_nova: {
    desc: { ru: "Нова яда", en: "Poison nova" },
    args: [
      { key: "radius", type: "number", label: { ru: "Радиус", en: "Radius" }, default: 6.0 },
      { key: "dps", type: "number", label: { ru: "Урон/сек", en: "DPS" }, default: 3 },
      { key: "durationSec", type: "number", label: { ru: "Длительность (сек)", en: "Duration (sec)" }, default: 5 },
      { key: "cooldownMs", type: "number", label: { ru: "Кулдаун (мс)", en: "Cooldown (ms)" }, default: 12000 },
    ],
  },
  teleport: {
    desc: { ru: "Телепортация", en: "Teleport" },
    args: [
      { key: "range", type: "number", label: { ru: "Дальность", en: "Range" }, default: 15 },
      { key: "cooldownMs", type: "number", label: { ru: "Кулдаун (мс)", en: "Cooldown (ms)" }, default: 8000 },
    ],
  },
  summon: {
    desc: { ru: "Призыв мобов", en: "Summon mobs" },
    args: [
      { key: "entityCode", type: "string", label: { ru: "Код моба", en: "Entity code" }, default: "game:drifter" },
      { key: "count", type: "number", label: { ru: "Кол-во", en: "Count" }, default: 1 },
      { key: "lifetimeSec", type: "number", label: { ru: "Время жизни (сек)", en: "Lifetime (sec)" }, default: 30 },
      { key: "cooldownMs", type: "number", label: { ru: "Кулдаун (мс)", en: "Cooldown (ms)" }, default: 30000 },
    ],
  },
};

export const EFFECT_TYPE_CODES = Object.keys(EFFECT_TYPES);
export const EFFECT_TRIGGER_CODES = Object.keys(EFFECT_TRIGGERS);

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
  bossenrage: { ru: "Ярость (таймер)", en: "Enrage (timer)" },
  bossphaseshift: { ru: "Смена фазы", en: "Phase shift" },
  // New abilities
  bossabsorb: { ru: "Поглощение (хил от урона)", en: "Absorb (heal from damage)" },
  bossanticheese: { ru: "Анти-чит (защита от эксплойтов)", en: "Anti-cheese (exploit protection)" },
  bossarena: { ru: "Арена (зона боя)", en: "Arena (combat zone)" },
  bossbloodprice: { ru: "Кровавая цена", en: "Blood price" },
  bosscloning: { ru: "Клонирование", en: "Cloning" },
  bosscursemark: { ru: "Метка проклятия", en: "Curse mark" },
  bosscursestack: { ru: "Стаки проклятия", en: "Curse stack" },
  bossdebuff: { ru: "Дебафф игроков", en: "Debuff players" },
  bossdamagesourceimmunity: { ru: "Иммунитет к типу урона", en: "Damage source immunity" },
  bossexecute: { ru: "Казнь (добивание)", en: "Execute" },
  bossghostflight: { ru: "Призрачный полёт", en: "Ghost flight" },
  bossgrab: { ru: "Захват игрока", en: "Grab" },
  bossgravity: { ru: "Гравитация (притяжение)", en: "Gravity (pull)" },
  bossgrowthritual: { ru: "Ритуал роста", en: "Growth ritual" },
  bosshazardzone: { ru: "Опасная зона", en: "Hazard zone" },
  bosshook: { ru: "Крюк (притяжение цели)", en: "Hook" },
  bossintermissiondispel: { ru: "Диспелл в перерыве", en: "Intermission dispel" },
  bossintoxaura: { ru: "Аура интоксикации", en: "Intox aura" },
  bossmindcontrol: { ru: "Контроль разума", en: "Mind control" },
  bossmirrorimage: { ru: "Зеркальные образы", en: "Mirror image" },
  bossmodelswap: { ru: "Смена модели", en: "Model swap" },
  bossparasiteleech: { ru: "Паразит-лич", en: "Parasite leech" },
  bossplayerclone: { ru: "Клон игрока", en: "Player clone" },
  bosspotionsuppression: { ru: "Подавление зелий", en: "Potion suppression" },
  bossrandomlightning: { ru: "Случайные молнии", en: "Random lightning" },
  bossrebirth2: { ru: "Возрождение 2", en: "Rebirth 2" },
  bossrepulsestun: { ru: "Стан отталкиванием", en: "Repulse stun" },
  bossrequiemchains: { ru: "Цепи реквиема", en: "Requiem chains" },
  bossretaliation: { ru: "Ответный удар", en: "Retaliation" },
  bosssoulchain: { ru: "Цепь душ", en: "Soul chain" },
  bosstelegraph: { ru: "Телеграф (предупреждение)", en: "Telegraph" },
  bosstrail: { ru: "След (опасный шлейф)", en: "Trail" },
  bosstrapclone: { ru: "Клон-ловушка", en: "Trap clone" },
  bossvoidzone: { ru: "Пустотная зона", en: "Void zone" },
  bossvulnerabilitywindow: { ru: "Окно уязвимости", en: "Vulnerability window" },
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
