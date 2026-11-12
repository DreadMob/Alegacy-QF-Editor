// Item config types (from itemconfig/*.json)
// Local editor interfaces extend the generated JSON-schema types so schema
// drift surfaces as a compile error (see tools/gen-schema-types.mjs).
import type { AlegacyActionItemsConfigItemconfig } from "./generated/itemconfigSchema";
import type { VintageStoryEntityDefinitionEntitiesBossNpcJson as GeneratedEntity } from "./generated/entitySchema";

export type GeneratedActionItem = NonNullable<AlegacyActionItemsConfigItemconfig["actionItems"]>[number];

export interface ItemAttribute {
  [key: string]: number;
}

export interface ItemEffect {
  trigger: string;
  id: string;
  args?: Record<string, any>;
}

export interface ActionItem extends GeneratedActionItem {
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

export interface BossEntity extends GeneratedEntity {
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

// Known attribute display names (bilingual) — only real attributes from configs
export const ATTRIBUTE_NAMES: Record<string, Record<string, string>> = {
  maxhealthflat: { ru: "HP (плоское)", en: "HP (flat)" },
  walkspeed: { ru: "Скорость", en: "Walk Speed" },
  attackpower: { ru: "Сила атаки", en: "Attack Power" },
  meleeattackpower: { ru: "Сила ближн.", en: "Melee Attack Power" },
  attackspeed: { ru: "Скорость атаки", en: "Attack Speed" },
  rangeddamagemult: { ru: "Урон дальнего (мн.)", en: "Ranged Dmg (mult)" },
  rangedaccuracy: { ru: "Точность", en: "Accuracy" },
  rangedchargspeed: { ru: "Скор. натяжения", en: "Draw Speed" },
  hungerrate: { ru: "Голод", en: "Hunger Rate" },
  warmth: { ru: "Тепло", en: "Warmth" },
  protection: { ru: "Защита", en: "Protection" },
  miningspeedmult: { ru: "Скор. добычи (мн.)", en: "Mining Speed (mult)" },
  falldamagemult: { ru: "Урон от падения (мн.)", en: "Fall Damage (mult)" },
  temporaldrainmult: { ru: "Временной износ (мн.)", en: "Temporal Drain (mult)" },
  jumpheightmul: { ru: "Высота прыжка (мн.)", en: "Jump Height (mult)" },
  weightlimit: { ru: "Лимит веса", en: "Weight Limit" },
  stealth: { ru: "Скрытность", en: "Stealth" },
  healingeffectiveness: { ru: "Эффект лечения", en: "Healing Effectiveness" },
  critchance: { ru: "Шанс крита", en: "Crit Chance" },
  critdamage: { ru: "Урон крита", en: "Crit Damage" },
  knockbackmult: { ru: "Отброс (мн.)", en: "Knockback (mult)" },
  bossdamage: { ru: "Урон боссам", en: "Boss Damage" },
  pvpdamage: { ru: "Урон игрокам", en: "PvP Damage" },
  fullhpdamage: { ru: "Урон при полном HP", en: "Full HP Damage" },
  healonkill: { ru: "Лечение за убийство", en: "Heal on Kill" },
  viewdistance: { ru: "Дальность обзора", en: "View Distance" },
  maxoxygen: { ru: "Макс. кислород", en: "Max Oxygen" },
  damagetier: { ru: "Уровень урона", en: "Damage Tier" },
  filterchargehours: { ru: "Заряд фильтра (ч)", en: "Filter Charge (h)" },
  uraniummaskchargehours: { ru: "Заряд маски (ч)", en: "Mask Charge (h)" },
  furcoatchargehours: { ru: "Заряд шубы (ч)", en: "Coat Charge (h)" },
  secondchancecharges: { ru: "Заряды второго шанса", en: "Second Chance Charges" },
};

/** Attributes that are stored as decimals but displayed as percentages (0.05 = 5%) */
export const PERCENT_ATTRIBUTES = new Set([
  "walkspeed", "attackspeed", "rangeddamagemult", "rangedaccuracy", "rangedchargspeed",
  "hungerrate", "critchance", "critdamage", "knockbackmult", "bossdamage",
  "fullhpdamage", "healonkill", "miningspeedmult", "falldamagemult",
  "temporaldrainmult", "jumpheightmul", "weightlimit", "viewdistance",
  "stealth", "healingeffectiveness", "pvpdamage",
]);

/** Attributes where positive value = debuff, negative = buff (inverted) */
export const INVERTED_ATTRIBUTES = new Set([
  "hungerrate", "temporaldrainmult", "falldamagemult",
]);

/** Special attributes (charges, timers — not buff or debuff) */
export const SPECIAL_ATTRIBUTES = new Set([
  "secondchancecharges", "damagetier",
]);

/** Attributes that use unit suffix (HP, dmg) instead of percentage */
export const UNIT_HP_ATTRIBUTES = new Set([
  "attackpower", "meleeattackpower", "maxhealthflat",
]);
export const UNIT_DMG_ATTRIBUTES = new Set([
  "protection",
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
  if (UNIT_HP_ATTRIBUTES.has(attr)) return " hp";
  if (UNIT_DMG_ATTRIBUTES.has(attr)) return " dmg";
  if (attr === "warmth") return "°C";
  return "";
}

/** Check if attribute is special (charges, timers — not buff or debuff) */
export function isSpecialAttribute(shortKey: string): boolean {
  return SPECIAL_ATTRIBUTES.has(shortKey) || shortKey.endsWith("chargehours");
}

/** Check if a value is beneficial (buff) for this attribute */
export function isValueBeneficial(shortKey: string, value: number): boolean {
  if (value === 0) return false;
  if (INVERTED_ATTRIBUTES.has(shortKey)) return value < 0;
  return value > 0;
}

/** Check if a value is a debuff for this attribute */
export function isValueDebuff(shortKey: string, value: number): boolean {
  if (value === 0) return false;
  return !isValueBeneficial(shortKey, value);
}

/** Format attribute value for display (matching framework tooltip format) */
export function formatAttributeValue(shortKey: string, value: number): string {
  const prefix = value >= 0 ? "+" : "";
  if (isSpecialAttribute(shortKey)) {
    if (shortKey === "damagetier") return `${Math.floor(value)}`;
    const unit = shortKey.endsWith("chargehours") ? "ч" : "";
    return `${value.toFixed(1)}${unit}`;
  }
  if (PERCENT_ATTRIBUTES.has(shortKey)) return `${prefix}${(value * 100).toFixed(1)}%`;
  if (shortKey === "warmth") return `${prefix}${value.toFixed(1)}°C`;
  if (UNIT_HP_ATTRIBUTES.has(shortKey)) return `${prefix}${value.toFixed(1)} hp`;
  if (UNIT_DMG_ATTRIBUTES.has(shortKey)) return `${prefix}${value.toFixed(1)} dmg`;
  if (shortKey === "maxoxygen") {
    const seconds = value / 800;
    return `${prefix}${seconds.toFixed(1)}s`;
  }
  return `${prefix}${value.toFixed(2)}`;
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
  bossmimicattack: { ru: "Зеркальная атака (отражение урона)", en: "Mimic attack (damage reflect)" },
  bossmovementstyle: { ru: "Стиль движения", en: "Movement style" },
  bossshieldphase: { ru: "Фаза щита", en: "Shield phase" },
  bosssplit: { ru: "Разделение", en: "Split" },
  bossdamageshield: { ru: "Щит урона", en: "Damage shield" },
  bossoxygendrainaura: { ru: "Аура поглощения кислорода", en: "Oxygen drain aura" },
  bosscastphase: { ru: "Фаза каста", en: "Cast phase" },
  bossformswap: { ru: "Смена формы", en: "Form swap" },
  bossformswaplist: { ru: "Список смен форм", en: "Form swap list" },
  bosscorpseexplosion: { ru: "Взрыв трупа", en: "Corpse explosion" },
  bossdynamicscaling: { ru: "Динамическое масштабирование", en: "Dynamic scaling" },
  bossfaketeleport: { ru: "Ложная телепортация", en: "Fake teleport" },
  bosshealthbaroverride: { ru: "Переопределение полосы HP", en: "Health bar override" },
  bossmusic: { ru: "Музыка босса", en: "Boss music" },
  bossmusicurl: { ru: "URL музыка босса", en: "Boss music URL" },
  bossnametag: { ru: "Имя босса (надпись)", en: "Boss name tag" },
  bossdespair: { ru: "Отчаяние (аура)", en: "Despair (aura)" },
  bossniletorrent: { ru: "Нильский поток (волна + лужа)", en: "Nile Torrent (wave + puddle)" },
  bossandstormveil: { ru: "Песчаная завеса (аура + уязвимость)", en: "Sandstorm Veil (aura + vulnerability)" },
  explodeondeath: { ru: "Взрыв при смерти", en: "Explode on death" },
};

// Hand-described abilities first, then every other boss behavior the framework registers (npm run sync-abilities).
for (const code of Object.keys(GENERATED_BOSS_ABILITIES)) {
  if (!BOSS_ABILITIES[code]) BOSS_ABILITIES[code] = { ru: code, en: code };
}
export const BOSS_ABILITY_CODES = Object.keys(BOSS_ABILITIES);


// All available quest objective types
export const QUEST_OBJECTIVES: Record<string, { ru: string; en: string }> = {
  walkdistance: { ru: "Пройти расстояние (метры)", en: "Walk distance (meters)" },
  randomkill: { ru: "Случайное убийство (предзаготовленные цели)", en: "Random kill (pre-rolled targets)" },
  randomitem: { ru: "Случайные предметы (предзаготовленные цели)", en: "Random items (pre-rolled targets)" },
  checkvariable: { ru: "Проверить переменную игрока", en: "Check player variable" },
  timeofday: { ru: "Время суток", en: "Time of day gate" },
  interactat: { ru: "Взаимодействие на координатах", en: "Interact at coordinates" },
  interactcount: { ru: "Счётчик взаимодействий", en: "Interact count at coords" },
  plantflowers: { ru: "Посадить цветы рядом", en: "Plant flowers nearby" },
  hasattribute: { ru: "Наличие атрибута игрока", en: "Has player attribute" },
  reachwaypoint: { ru: "Добраться до точки", en: "Reach waypoint" },
  hasitem: { ru: "Наличие предмета", en: "Has item in inventory" },
  wearing: { ru: "Одет предмет", en: "Wearing item" },
  interactwithentity: { ru: "Взаимодействие с сущностью", en: "Interact with entity" },
  inland: { ru: "Внутри клейма", en: "Inside land claim" },
  landgate: { ru: "Ворота клейма", en: "Land claim gate" },
  killnear: { ru: "Убить возле координат", en: "Kill near coordinate" },
  killactiontarget: { ru: "Убить отмеченную цель", en: "Kill marked target" },
  sequence: { ru: "Последовательность целей", en: "Sequence of objectives" },
  temporalstorm: { ru: "Пережить временные бури", en: "Survive temporal storms" },
  killwithweapon: { ru: "Убить оружием типа (эксп.)", en: "Kill with weapon type (experimental)" },
  harvestcrop: { ru: "Собрать урожай (эксп.)", en: "Harvest crops (experimental)" },
  mineblock: { ru: "Добывать блоки (эксп.)", en: "Mine blocks (experimental)" },
  placeblock: { ru: "Размещать блоки (эксп.)", en: "Place blocks (experimental)" },
  fishcatch: { ru: "Поймать рыбу (эксп.)", en: "Catch fish (experimental)" },
  timer: { ru: "Лимит времени на сдачу (эксп.)", en: "Turn-in time limit (experimental)" },
  craftitem: { ru: "Скрафтить предметы (эксп.)", en: "Craft items (experimental)" },
  smeltitem: { ru: "Выплавить предметы (эксп.)", en: "Smelt items (experimental)" },
  // Encounter objectives
  killactiveencounter: { ru: "Убить босса активного энкаунтера", en: "Kill the active encounter boss" },
  timedkill: { ru: "Убить цель за отведённое время (эксп.)", en: "Kill target within time limit (experimental)" },
  defendpoint: { ru: "Защитить точку (эксп.)", en: "Defend point (experimental)" },
  escort: { ru: "Сопроводить сущность (эксп., нужен Experiments.EscortObjective)", en: "Escort entity (experimental, needs Experiments.EscortObjective)" },
};

// QUEST_OBJECTIVE_CODES merges the labeled catalog above with every id the
// framework actually registers (generated/frameworkCatalog.ts). Ids without a
// human label render as their raw id — they are still valid.
import { FRAMEWORK_ACTION_IDS, FRAMEWORK_OBJECTIVE_IDS, FRAMEWORK_TRACKER_TYPES, DEPRECATED_ACTION_ALIASES } from "./generated/frameworkCatalog";
import { GENERATED_BOSS_ABILITIES } from "./generated/bossAbilityFields";

export const QUEST_OBJECTIVE_CODES = [...new Set([...Object.keys(QUEST_OBJECTIVES), ...FRAMEWORK_OBJECTIVE_IDS])];

// All available quest action types
export const QUEST_ACTIONS: Record<string, { ru: string; en: string }> = {
  // Commands
  servercommand: { ru: "Серверная команда", en: "Execute server command" },
  playercommand: { ru: "Команда игрока", en: "Execute player command" },
  // Core quest
  acceptquest: { ru: "Принять квест", en: "Accept quest" },
  completequest: { ru: "Завершить квест", en: "Complete quest" },
  despawnquestgiver: { ru: "Деспавн квестгивера", en: "Despawn quest giver" },
  openquests: { ru: "Открыть GUI выбора квестов", en: "Open quest selection GUI" },
  trackboss: { ru: "Трекер босса (устар., → trackencounter)", en: "Track boss (old, → trackencounter)" },
  playsound: { ru: "Воспроизвести звук", en: "Play sound" },
  preloadbossmusic: { ru: "Предзагрузить музыку босса", en: "Preload boss music" },
  // Items
  takeitem: { ru: "Забрать предмет", en: "Take item from player" },
  randomquestitem: { ru: "Случайный квестовый предмет", en: "Give random quest item" },
  giveitem: { ru: "Выдать предмет", en: "Give item" },
  questitem: { ru: "Выдать action-предмет (устар., → giveactionitem)", en: "Give action item (old, → giveactionitem)" },
  giveactionitem: { ru: "Выдать action-предмет", en: "Give action item" },
  consumeactionitem: { ru: "Потребить action-предмет (ничего не делает)", en: "Consume action item (does nothing)" },
  // Journal
  addjournalentry: { ru: "Добавить запись в журнал", en: "Add journal entry" },
  addvanillajournalentry: { ru: "Ванильная запись в журнал", en: "Add vanilla journal entry" },
  // Player
  addreputation: { ru: "Добавить репутацию", en: "Add reputation" },
  addplayerattribute: { ru: "Установить атрибут игрока", en: "Set player attribute" },
  addplayerint: { ru: "Добавить int игроку", en: "Add player int" },
  landclaimallowance: { ru: "Лимит клейма", en: "Set land claim allowance" },
  landclaimmaxareas: { ru: "Макс. областей клейма", en: "Set max land claim areas" },
  removeplayerattribute: { ru: "Убрать атрибут игрока", en: "Remove player attribute" },
  healplayer: { ru: "Вылечить игрока", en: "Heal player" },
  allowcharselonce: { ru: "Разрешить смену персонажа", en: "Allow char selection once" },
  addtraits: { ru: "Добавить черты (ничего не делает)", en: "Add traits (does nothing)" },
  removetraits: { ru: "Убрать черты", en: "Remove traits" },
  // Objective helpers
  resetwalkdistance: { ru: "Сбросить пройденное расстояние", en: "Reset walk distance" },
  checkobjective: { ru: "Форсировать проверку целей (ничего не делает)", en: "Force check objectives (does nothing)" },
  markinteraction: { ru: "Отметить взаимодействие", en: "Mark interaction" },
  markentityinteraction: { ru: "Отметить взаимодействие с сущностью", en: "Mark entity interaction" },
  randomkill: { ru: "Выбрать случайных мобов для убийства", en: "Roll random kill targets" },
  rollkillobjectives: { ru: "Выбрать случайных мобов (устар., → randomkill)", en: "Roll random kill targets (old, → randomkill)" },
  randomitem: { ru: "Выбрать случайные предметы для сдачи", en: "Roll random items to bring" },
  takerandomitems: { ru: "Забрать случайные предметы при сдаче", en: "Take the rolled random items on turn-in" },
  resettimer: { ru: "Сбросить таймер", en: "Reset timer" },
  resetexperimentalobjective: { ru: "Сбросить экспериментальную цель", en: "Reset experimental objective" },
  // Entity spawning
  spawnentities: { ru: "Спавн сущностей у квестгивера", en: "Spawn entities at giver" },
  spawnentitiesatplayer: { ru: "Спавн сущностей у игрока", en: "Spawn entities at player" },
  spawnany: { ru: "Случайный спавн сущности", en: "Spawn random entity" },
  spawnsmoke: { ru: "Спавн эффекта дыма", en: "Spawn smoke effect" },
  recruitentity: { ru: "Завербовать сущность (ничего не делает)", en: "Recruit entity (does nothing)" },
  // Entity control
  cycleentityanimation: { ru: "Сменить анимацию сущности (ничего не делает)", en: "Cycle entity animation (does nothing)" },
  damageentity: { ru: "Урон сущности", en: "Damage entity" },
  // UI
  showquiz: { ru: "Показать викторину", en: "Show quiz" },
  closedialogue: { ru: "Закрыть диалог (ничего не делает)", en: "Close dialogue (does nothing)" },
  revealname: { ru: "Раскрыть имя NPC", en: "Reveal NPC name" },
  notify: { ru: "Показать уведомление", en: "Show notification" },
  showquestfinaldialog: { ru: "Финальный диалог квеста", en: "Show quest final dialog" },
  discover: { ru: "Сообщение об открытии", en: "Show discovery message" },
  opentransmog: { ru: "Открыть GUI трансмогрификации", en: "Open transmog GUI" },
  // World
  cooldownblock: { ru: "Кулдаун блока (ничего не делает)", en: "Cooldown block (does nothing)" },
  setquestgiverattribute: { ru: "Установить атрибут квестгивера", en: "Set quest giver attribute" },
  // Progression / currency
  addaspectlevel: { ru: "Добавить уровень аспекта", en: "Add aspect level" },
  addcorelevel: { ru: "Добавить уровень ядра", en: "Add core level" },
  addcurrency: { ru: "Добавить валюту", en: "Add currency" },
  addrunecurrency: { ru: "Добавить рунную валюту", en: "Add rune currency" },
  multiplystat: { ru: "Умножить стат", en: "Multiply stat" },
  unlockaspect: { ru: "Разблокировать аспект", en: "Unlock aspect" },
  // Variables / profile
  setglobalvariable: { ru: "Установить глобальную переменную", en: "Set global variable" },
  setplayervariable: { ru: "Установить переменную игрока", en: "Set player variable" },
  importprofile: { ru: "Импорт профиля игрока", en: "Import player profile" },
  // Quest state
  setquestdescription: { ru: "Переопределить описание квеста", en: "Override quest description" },
  checkinventoryspace: { ru: "Проверить место в инвентаре", en: "Check inventory space" },
  damagequestgiver: { ru: "Урон квестгиверу", en: "Damage quest giver" },
  // Shops / GUI
  openshop: { ru: "Открыть магазин", en: "Open shop" },
  openprivateshop: { ru: "Открыть лавку игрока", en: "Open private shop" },
  openrerolldialog: { ru: "Открыть диалог переролла", en: "Open reroll dialog" },
  openruneawakening: { ru: "Открыть пробуждение рун", en: "Open rune awakening" },
  openserverinfo: { ru: "Открыть информацию сервера", en: "Open server info" },
  guidecheck: { ru: "Проверка гида", en: "Guide check" },
  guidegui: { ru: "Открыть GUI гида", en: "Open guide GUI" },
  // Audio
  startambientmusic: { ru: "Запустить эмбиент-музыку", en: "Start ambient music" },
  stopambientmusic: { ru: "Остановить эмбиент-музыку", en: "Stop ambient music" },
  // Teleport / tracking
  teleportto: { ru: "Телепорт к точке", en: "Teleport to point" },
  trackencounter: { ru: "Трекер энкаунтера", en: "Track encounter" },
  resetbosstrackergeneric: { ru: "Сбросить трекер босса (устар., → resetencountertracker)", en: "Reset boss tracker (old, → resetencountertracker)" },
  resetencountertracker: { ru: "Сбросить трекер энкаунтера", en: "Reset encounter tracker" },
  // Achievements / encounters
  fireachievementevent: { ru: "Событие достижения", en: "Fire achievement event" },
  unlockachievement: { ru: "Разблокировать достижение", en: "Unlock achievement" },
  encounterchallengebonuses: { ru: "Бонусы челленджей энкаунтера", en: "Encounter challenge bonuses" },
  // Misc
  givecontainer: { ru: "Выдать контейнер", en: "Give container" },
  repairheldany: { ru: "Починить предмет в руке", en: "Repair held item" },
  markduelparticipation: { ru: "Отметить участие в дуэли", en: "Mark duel participation" },
  giveitemattr: { ru: "Выдать предмет с атрибутами", en: "Give item with attributes" },
  cleartransmog: { ru: "Сбросить трансмогрификацию", en: "Clear transmog" },
};

export const QUEST_ACTION_CODES = [...new Set([...Object.keys(QUEST_ACTIONS), ...FRAMEWORK_ACTION_IDS])];

// Old ids that still work (trackboss, questitem, rollkillobjectives …): valid, but not offered for new actions.
export { DEPRECATED_ACTION_ALIASES };
// Registered by the framework but empty stubs (QuestActionArgs.cs "does nothing"): kept for old packs, not offered.
export const NOOP_ACTIONS = new Set(["closedialogue", "recruitentity", "cycleentityanimation", "cooldownblock", "addtraits", "consumeactionitem", "checkobjective"]);
export const QUEST_ACTION_PICKER_CODES = QUEST_ACTION_CODES.filter(id => !(id in DEPRECATED_ACTION_ALIASES) && !NOOP_ACTIONS.has(id));

// Args a freshly added action starts with (the rest start empty).
export const ACTION_DEFAULT_ARGS: Record<string, string[]> = {
  randomkill: ["1", "3", "5", "", "drifter-normal", "drifter-deep"],
  randomitem: ["1", "4", "8", "game:flaxfibers", "game:redmeat-raw"],
};

// Actions edited with RandomTargetsForm instead of a bare arg list.
export const RANDOM_TARGET_ACTIONS = new Set(["randomkill", "rollkillobjectives", "randomitem"]);

// Tracker types usable in customObjectives[].type (generated from the framework).
export const QUEST_TRACKER_TYPES: readonly string[] = FRAMEWORK_TRACKER_TYPES;

// Ids the framework registers but which have no localized label yet — useful
// for "known id, missing description" hints in pickers.
export const QUEST_ACTIONS_UNLABELED = FRAMEWORK_ACTION_IDS.filter(id => !(id in QUEST_ACTIONS));
export const QUEST_OBJECTIVES_UNLABELED = FRAMEWORK_OBJECTIVE_IDS.filter(id => !(id in QUEST_OBJECTIVES));

// ─── Entity Appearance Presets ──────────────────────────────────────────────

export const ENTITY_CLASSES: Record<string, { ru: string; en: string }> = {
  EntityAgent: { ru: "Агент (обычный NPC)", en: "Agent (regular NPC)" },
  EntityTrader: { ru: "Торговец", en: "Trader" },
  EntityPlayerBot: { ru: "Игрок-бот (серафим)", en: "Player-bot (seraph)" },
};

export const ENTITY_CLASS_CODES = Object.keys(ENTITY_CLASSES);

export const ENTITY_SHAPES: Record<string, { ru: string; en: string }> = {
  // Humanoids
  "game:entity/humanoid/seraph-faceless": { ru: "Серафим безликий", en: "Seraph faceless" },
  "game:entity/humanoid/seraph-hairless": { ru: "Серафим (без волос)", en: "Seraph hairless" },
  "game:entity/humanoid/seraph": { ru: "Серафим", en: "Seraph" },
  "game:entity/humanoid/trader": { ru: "Ванильный трейдер", en: "Vanilla trader" },
  "game:entity/humanoid/trader-female": { ru: "Трейдер-женщина", en: "Trader female" },
  "game:entity/humanoid/villager-female": { ru: "Жительница", en: "Villager female" },
  "game:entity/humanoid/villager-male": { ru: "Житель", en: "Villager male" },
  "game:entity/humanoid/villager-child": { ru: "Житель-ребёнок", en: "Villager child" },
  "game:entity/humanoid/tobias": { ru: "Тобиас", en: "Tobias" },
  // Drifters (lore)
  "survival:entity/lore/drifter/surface": { ru: "Дрифтер (обычный)", en: "Drifter (surface)" },
  "survival:entity/lore/drifter/spiked1": { ru: "Дрифтер (шипы 1)", en: "Drifter (spiked 1)" },
  "survival:entity/lore/drifter/spiked2": { ru: "Дрифтер (шипы 2)", en: "Drifter (spiked 2)" },
  "survival:entity/lore/drifter/deerhorn": { ru: "Дрифтер (оленьи рога)", en: "Drifter (deerhorn)" },
  "survival:entity/lore/drifter/knife": { ru: "Дрифтер (нож)", en: "Drifter (knife)" },
  "survival:entity/lore/drifter/double-headed": { ru: "Дрифтер (двуглавый)", en: "Drifter (double-headed)" },
  // Bowtorns (lore)
  "survival:entity/lore/bowtorn/surface": { ru: "Боуторн (обычный)", en: "Bowtorn (surface)" },
  "survival:entity/lore/bowtorn/deep": { ru: "Боуторн (глубинный)", en: "Bowtorn (deep)" },
  "survival:entity/lore/bowtorn/tainted": { ru: "Боуторн (осквернённый)", en: "Bowtorn (tainted)" },
  "survival:entity/lore/bowtorn/corrupt": { ru: "Боуторн (разрушительный)", en: "Bowtorn (corrupt)" },
  "survival:entity/lore/bowtorn/nightmare": { ru: "Боуторн (кошмар)", en: "Bowtorn (nightmare)" },
  "survival:entity/lore/bowtorn/gearfoot": { ru: "Боуторн (шестероног)", en: "Bowtorn (gearfoot)" },
  // Shivers (lore)
  "survival:entity/lore/shiver/surface": { ru: "Шивер (обычный)", en: "Shiver (surface)" },
  "survival:entity/lore/shiver/deep": { ru: "Шивер (глубинный)", en: "Shiver (deep)" },
  "survival:entity/lore/shiver/tainted": { ru: "Шивер (осквернённый)", en: "Shiver (tainted)" },
  "survival:entity/lore/shiver/corrupt": { ru: "Шивер (разрушительный)", en: "Shiver (corrupt)" },
  "survival:entity/lore/shiver/nightmare": { ru: "Шивер (кошмар)", en: "Shiver (nightmare)" },
  "survival:entity/lore/shiver/bellhead": { ru: "Шивер (колокололов)", en: "Shiver (bellhead)" },
  "survival:entity/lore/shiver/deepsplit": { ru: "Шивер (расколотый)", en: "Shiver (deepsplit)" },
  "survival:entity/lore/shiver/stilt": { ru: "Шивер (ходуль)", en: "Shiver (stilt)" },
  // Other lore creatures
  "survival:entity/lore/locust/locust-normal": { ru: "Саранча (обычная)", en: "Locust (normal)" },
  "survival:entity/lore/locust/locust-corrupt": { ru: "Саранча (разрушительная)", en: "Locust (corrupt)" },
  "survival:entity/lore/eidolon/eidolon-normal": { ru: "Эйдолон (обычный)", en: "Eidolon (normal)" },
  "survival:entity/lore/eidolon/eidolon-corrupt": { ru: "Эйдолон (разрушительный)", en: "Eidolon (corrupt)" },
  "survival:entity/lore/bell/bell-surface": { ru: "Колокол (обычный)", en: "Bell (surface)" },
  "survival:entity/lore/bell/bell-deep": { ru: "Колокол (глубинный)", en: "Bell (deep)" },
  "survival:entity/lore/erel/erel-surface": { ru: "Эрел (обычный)", en: "Erel (surface)" },
  "survival:entity/lore/erel/erel-deep": { ru: "Эрел (глубинный)", en: "Erel (deep)" },
  "survival:entity/lore/supermech/supermech": { ru: "Супермех", en: "Supermech" },
};

export const ENTITY_SHAPE_CODES = Object.keys(ENTITY_SHAPES);

export const ENTITY_TEXTURES: Record<string, { ru: string; en: string }> = {
  "game:entity/humanoid/trader": { ru: "Ванильный трейдер", en: "Vanilla trader" },
  "game:entity/humanoid/traderclothes/set1": { ru: "Ванильная одежда 1", en: "Vanilla clothes 1" },
  "game:entity/humanoid/traderclothes/set2": { ru: "Ванильная одежда 2", en: "Vanilla clothes 2" },
  "game:entity/humanoid/traderclothes/set3": { ru: "Ванильная одежда 3", en: "Vanilla clothes 3" },
  "game:entity/humanoid/traderclothes/set4": { ru: "Ванильная одежда 4", en: "Vanilla clothes 4" },
  "game:entity/humanoid/traderclothes/set5": { ru: "Ванильная одежда 5", en: "Vanilla clothes 5" },
  "game:entity/humanoid/seraph-naked-hairless": { ru: "Серафим (без волос)", en: "Seraph naked hairless" },
};

export const ENTITY_TEXTURE_CODES = Object.keys(ENTITY_TEXTURES);

// ─── Config files with generated schema types (npm run sync-schemas) ───────
// Editors for these files had no hand-written interfaces; these aliases give
// them one name to import instead of `any`.
export type { AlegacyRunesConfigModConfigAlegacyvsquestRunesConfigJson as RunesConfigFile } from "./generated/runesconfigSchema";
export type { AlegacyWorldEventConfigWorldeventsJson as WorldEventDefinition } from "./generated/worldeventsSchema";
export type { AlegacyChaosArenaConfigChaosarenaJson as ChaosArenaPackConfig } from "./generated/chaosarenaSchema";
export type { AlegacyTemporaryModifiersConfigModifiersJson as ModifiersFile, ModifierDefinition } from "./generated/modifiersSchema";
export type { AlegacyPrivateShopConfigPrivateshopJson as PrivateShopFile, PrivateShopItem } from "./generated/privateshopSchema";

/** Dialogue triggers that are not quest actions: vanilla ones and those the quest giver opens itself (framework ConversablePatch). */
export const DIALOGUE_TRIGGERS = [
  "revealname", "opentrade", "giveitemstack", "playanimation", "takefrominventory", "repairheldtool", "repairheldarmor",
  "spawnentity", "attack", "openruneawakeningtab", "openpromocode",
] as const;

/** Achievement trigger events the editor offers (achievement triggerEvent, fireachievementevent). */
export const ACHIEVEMENT_EVENTS = [
  "quest", "bosskill", "bosskillgroup", "trialkill", "kill", "collect", "craft", "explore", "blockbreak", "blockplace",
  "death", "travel", "login", "trade", "harvest", "tame", "reroll", "repair", "playtime", "pvpkill", "pvpdeath", "eat",
  "drink", "sleep", "mount", "interact", "transmog", "leaderrank", "duel", "reputation", "rune",
] as const;

/** Which pack ids an achievement trigger code names, per trigger event. */
export const ACHIEVEMENT_CODE_SOURCE: Record<string, "quests" | "entities" | "items" | "achievements" | "reputation" | "runes"> = {
  quest: "quests", bosskill: "entities", bosskillgroup: "entities", trialkill: "entities", kill: "entities", tame: "entities",
  mount: "entities", interact: "entities", collect: "items", craft: "items", blockbreak: "items", blockplace: "items",
  harvest: "items", eat: "items", drink: "items", repair: "items", reputation: "reputation", rune: "runes",
};
