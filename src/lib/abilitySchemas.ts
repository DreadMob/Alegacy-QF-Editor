// Typed schema for boss ability stage/flat properties.
// Derived from C# BossAbilityStage subclasses in the alegacy quest framework.

import { GENERATED_BOSS_ABILITIES } from "./generated/bossAbilityFields";

export type FieldType = "number" | "text" | "boolean" | "select" | "color";

export interface AbilityFieldDef {
  key: string;
  type: FieldType;
  label: { ru: string; en: string };
  default?: number | string | boolean;
  options?: string[];
  min?: number;
  max?: number;
  step?: number;
  group?: string;
  desc?: { ru: string; en: string };
}

// Tooltip descriptions for confusing/non-obvious fields across editors
export const FIELD_TOOLTIPS: Record<string, { ru: string; en: string }> = {
  // Boss ability stage fields
  whenHealthRelBelow: {
    ru: "Активация способности, когда HP босса падает ниже этого процента (1 = 100%, 0.5 = 50%)",
    en: "Ability activates when boss HP drops below this fraction (1 = 100%, 0.5 = 50%)",
  },
  minTier: {
    ru: "Минимальный тир испытания, при котором эта стадия активна. 0 = без ограничений. Используется Hollow Trials для распределения по тирм.",
    en: "Minimum trial tier required for this stage. 0 = no restriction. Used by Hollow Trials to gate stages by tier.",
  },
  minTargetRange: {
    ru: "Минимальная дистанция до цели для активации способности",
    en: "Minimum distance to target for ability to activate",
  },
  maxTargetRange: {
    ru: "Максимальная дистанция до цели для активации способности",
    en: "Maximum distance to target for ability to activate",
  },
  dashDirection: {
    ru: "Направление рывка: toward — к цели, away — от цели, random — случайное",
    en: "Dash direction: toward = at target, away = from target, random = either",
  },
  requireSolidGround: {
    ru: "Телепорт только на твёрдую поверхность (не в воду/воздух)",
    en: "Teleport only to solid ground (not into water/air)",
  },
  teleportClones: {
    ru: "Телепортировать клонов босса вместе с ним",
    en: "Teleport boss clones alongside the boss",
  },
  swapWithClones: {
    ru: "Поменяться местами с клоном вместо телепортации",
    en: "Swap positions with a clone instead of teleporting",
  },
  damageType: {
    ru: "Тип урона в системе VS: BluntAttack, PiercingAttack, SlashingAttack, Fire, Ice, Electricity, Poison, Heal, etc.",
    en: "VS damage type: BluntAttack, PiercingAttack, SlashingAttack, Fire, Ice, Electricity, Poison, Heal, etc.",
  },
  damageTier: {
    ru: "Тир урона для пробивания брони. 0 = базовый, выше = сильнее пробивает",
    en: "Damage tier for armor penetration. 0 = base, higher = penetrates more",
  },
  variant: {
    ru: "Вариант снаряда — определяет модель/текстуру. Зависит от модпака.",
    en: "Projectile variant — determines model/texture. Modpack-specific.",
  },
  homingTurnDegPerSec: {
    ru: "Скорость наведения снаряда в градусах/сек. 0 = без самонаведения",
    en: "Projectile homing turn rate in degrees/sec. 0 = no homing",
  },
  burstCount: {
    ru: "Количество снарядов в одном залпе",
    en: "Number of projectiles per burst",
  },
  waveCount: {
    ru: "Количество волн снарядов с интервалом",
    en: "Number of projectile waves fired in sequence",
  },
  victimWalkSpeedMult: {
    ru: "Множитель скорости ходьбы жертвы. 0 = полная остановка, 0.5 = половина скорости, 1 = норма",
    en: "Victim walk speed multiplier. 0 = full stop, 0.5 = half speed, 1 = normal",
  },
  victimWalkSpeedDelta: {
    ru: "Изменение скорости жертвы (аддитивное). -0.5 = замедление на 50%",
    en: "Victim walk speed change (additive). -0.5 = slow by 50%",
  },
  victimHealingDelta: {
    ru: "Изменение лечения жертвы (аддитивное). -0.5 = на 50% меньше лечения",
    en: "Victim healing change (additive). -0.5 = 50% less healing",
  },
  victimHungerRateDelta: {
    ru: "Изменение скорости голода жертвы. 1 = +100% голод",
    en: "Victim hunger rate change. 1 = +100% hunger",
  },
  healBossPerTick: {
    ru: "Сколько HP босс восстанавливает за тик",
    en: "How much HP the boss heals per tick",
  },
  healBossRelPerTick: {
    ru: "Доля от макс. HP, которую босс восстанавливает за тик (0.01 = 1% макс HP)",
    en: "Fraction of max HP boss heals per tick (0.01 = 1% max HP)",
  },
  healRelPerSecond: {
    ru: "Доля от макс. HP, восстанавливаемая в секунду (0.05 = 5% макс HP/сек)",
    en: "Fraction of max HP healed per second (0.05 = 5% max HP/sec)",
  },
  incomingDamageMultiplier: {
    ru: "Множитель входящего урона во время действия. 0.5 = −50% урона, 2 = двойной урон",
    en: "Incoming damage multiplier while active. 0.5 = −50% damage, 2 = double damage",
  },
  cloneInvulnerable: {
    ru: "Клоны неуязвимы к урону (нельзя убить)",
    en: "Clones cannot be damaged (invulnerable)",
  },
  cloneFollowOwner: {
    ru: "Клоны следуют за боссом, а не стоят на месте",
    en: "Clones follow the boss instead of staying put",
  },
  cloneDamageMult: {
    ru: "Множитель урона клонов относительно босса. 0.5 = половина урона босса",
    en: "Clone damage multiplier relative to boss. 0.5 = half boss damage",
  },
  isFinalStage: {
    ru: "Финальная стадия — после неё босс не возрождается",
    en: "Final stage — boss does not respawn after this",
  },
  spawnLightning: {
    ru: "Визуальный эффект молнии при спавне новой формы",
    en: "Visual lightning effect when spawning new form",
  },
  freezeBoss: {
    ru: "Заморозить босса на время перерыва (не двигается и не атакует)",
    en: "Freeze boss during intermission (no movement or attacks)",
  },
  lockYaw: {
    ru: "Запретить боссу поворачиваться",
    en: "Prevent boss from rotating",
  },
  repeatable: {
    ru: "Щит может срабатывать повторно (не одноразовый)",
    en: "Shield can trigger repeatedly (not one-time)",
  },
  immobileDuringShield: {
    ru: "Босс неподвижен во время щита",
    en: "Boss cannot move while shielded",
  },
  requireHasTarget: {
    ru: "Спавн мобов только если у босса есть цель (игрок в агро-радиусе)",
    en: "Only spawn mobs if boss has a target (player in aggro range)",
  },
  zoneType: {
    ru: "Тип опасной зоны: void — пустота, ember — огонь, corrupt — порча, frost — лёд",
    en: "Hazard zone type: void, ember, corrupt, frost",
  },
  trailColor: {
    ru: "Цвет следа: fire — огонь, poison — яд, shadow — тень, ice — лёд",
    en: "Trail color: fire, poison, shadow, ice",
  },
  debuffType: {
    ru: "Тип дебаффа: blind — слепота (неточность), disarm — разоружение, silence — безмолвие (нет заклинаний)",
    en: "Debuff type: blind (inaccuracy), disarm (no attacks), silence (no spells)",
  },
  effectType: {
    ru: "Эффект проклятия: slow — замедление, stun — оглушение, damage — урон",
    en: "Curse effect: slow, stun, damage",
  },
  executeThreshold: {
    ru: "HP процент, ниже которого срабатывает казнь (0.3 = 30% HP)",
    en: "HP fraction below which execute triggers (0.3 = 30% HP)",
  },
  breakDistance: {
    ru: "Дистанция, на которой цепь рвётся, если цель отошла",
    en: "Distance at which the chain breaks if target moves away",
  },
  disableJump: {
    ru: "Запретить прыжки в зоне эффекта",
    en: "Disable jumping inside the effect zone",
  },
  disableShift: {
    ru: "Запретить присед/перекат в зоне эффекта",
    en: "Disable crouch/shift inside the effect zone",
  },
  lightningFlash: {
    ru: "Вспышка молнии при ритуале роста (визуальный эффект)",
    en: "Lightning flash visual effect during growth ritual",
  },
  onlyAllowPlayerDamage: {
    ru: "Босс получает урон только от игроков. Урон от мобов/окружения/погоды блокируется",
    en: "Boss only takes damage from players. Mob/environment/weather damage blocked",
  },
  ignoreWeather: {
    ru: "Игнорировать урон от погоды (молния и т.д.)",
    en: "Ignore weather damage (lightning, etc.)",
  },
  ignoreExplosion: {
    ru: "Игнорировать урон от взрывов",
    en: "Ignore explosion damage",
  },
  ignoreElectricity: {
    ru: "Игнорировать урон от электричества",
    en: "Ignore electricity damage",
  },
  visualFlash: {
    ru: "Визуальная вспышка при неуязвимости",
    en: "Visual flash effect during invulnerability",
  },
  trackCombatTime: {
    ru: "Отслеживать время боя для регена вне боя",
    en: "Track combat time for out-of-combat regen",
  },
  outOfCombatRegenMult: {
    ru: "Множитель регена вне боя. 0 = нет регена вне боя, 1 = полный реген",
    en: "Out-of-combat regen multiplier. 0 = no regen out of combat, 1 = full regen",
  },
  combatWindowMs: {
    ru: "Время после последнего удара, пока босс считается в бою (мс)",
    en: "Time after last hit before boss is considered out of combat (ms)",
  },
  enrageTimerSeconds: {
    ru: "Таймер ярости: через N секунд босс впадает в ярость (повышенный урон)",
    en: "Enrage timer: after N seconds boss enrages (increased damage)",
  },
  suppressionPercent: {
    ru: "Сила подавления зелий. 0.5 = на 50% меньше лечения от зелий",
    en: "Potion suppression strength. 0.5 = 50% less potion healing",
  },
  damageMultiplier: {
    ru: "Множитель урона в окне уязвимости. 2 = двойной урон по боссу",
    en: "Damage multiplier during vulnerability window. 2 = double damage to boss",
  },
  durationMultiplier: {
    ru: "Множитель длительности эффектов. 1.5 = эффекты длятся на 50% дольше",
    en: "Effect duration multiplier. 1.5 = effects last 50% longer",
  },
  sizeMultiplier: {
    ru: "Множитель размера модели босса при ритуале роста",
    en: "Boss model size multiplier during growth ritual",
  },
  speedMultiplier: {
    ru: "Множитель скорости босса при ритуале роста",
    en: "Boss speed multiplier during growth ritual",
  },
  damageMultiplier_growth: {
    ru: "Множитель урона босса при ритуале роста",
    en: "Boss damage multiplier during growth ritual",
  },
  maxPlayerMotion: {
    ru: "Максимальное расстояние, на которое может быть сдвинут игрок",
    en: "Maximum distance the player can be moved",
  },
  spawnNewBoss: {
    ru: "Создать нового босса после респавна (true) или воскресить старого (false)",
    en: "Spawn a new boss entity on respawn (true) or revive the old one (false)",
  },
  respawnInGameHours: {
    ru: "Время до респавна в игровых часах (1 игровой час ≈ 2 минуты реального времени)",
    en: "Respawn delay in game hours (1 game hour ≈ 2 real minutes)",
  },
  // Quality editor fields
  exclusive_quality: {
    ru: "Если true — только один тип качества может быть на предмете. Если false — качества могут складываться (не рекомендуется).",
    en: "If true — only one quality can be applied to an item. If false — multiple qualities can stack (not recommended).",
  },
  perAttribute: {
    ru: "Если true — каждый атрибут получает свой случайный процент бонуса. Если false — один процент для всех атрибутов.",
    en: "If true — each attribute gets its own random bonus %. If false — one % rolled for all attributes.",
  },
  bonusMode: {
    ru: "Какие атрибуты затрагивать: all — все, buffs — только положительные, debuffs — только отрицательные (уменьшаются)",
    en: "Which attributes to affect: all = everything, buffs = positive only, debuffs = negative only (reduced)",
  },
  chance: {
    ru: "Шанс выпадения этого качества (0.1 = 10%). Сумма всех шансов должна быть ≤ 1.0",
    en: "Drop chance for this quality (0.1 = 10%). Sum of all chances should be ≤ 1.0",
  },
  applicableItems: {
    ru: "Список ID предметов (action items), к которым применяется это качество",
    en: "List of item IDs (action items) this quality can be applied to",
  },
};

export function getFieldTooltip(key: string): { ru: string; en: string } | undefined {
  return FIELD_TOOLTIPS[key];
}

// Common stage fields inherited from BossAbilityStage base class
export const COMMON_STAGE_FIELDS: AbilityFieldDef[] = [
  { key: "whenHealthRelBelow", type: "number", label: { ru: "HP порог", en: "HP Threshold" }, default: 1, min: 0, max: 1, step: 0.05, group: "trigger" },
  { key: "cooldownSeconds", type: "number", label: { ru: "Кулдаун (сек)", en: "Cooldown (sec)" }, default: 0, min: 0, step: 1, group: "trigger" },
  { key: "minTargetRange", type: "number", label: { ru: "Мин. дистанция", en: "Min Range" }, default: 0, min: 0, step: 1, group: "target" },
  { key: "maxTargetRange", type: "number", label: { ru: "Макс. дистанция", en: "Max Range" }, default: 30, min: 0, step: 1, group: "target" },
  { key: "minTier", type: "number", label: { ru: "Мин. тир", en: "Min Tier" }, default: 0, min: 0, step: 1, group: "trigger" },
  { key: "soundVolume", type: "number", label: { ru: "Громкость звука", en: "Sound Volume" }, default: 0.35, min: 0, max: 1, step: 0.05, group: "sound" },
  { key: "screenShake", type: "number", label: { ru: "Тряска экрана", en: "Screen Shake" }, default: 0, min: 0, step: 0.1, group: "visual" },
  { key: "screenShakeRange", type: "number", label: { ru: "Радиус тряски", en: "Shake Range" }, default: 30, min: 0, step: 1, group: "visual" },
  { key: "debuffNameKey", type: "text", label: { ru: "Ключ имени дебаффа", en: "Debuff Name Key" }, group: "hud" },
  { key: "hudName", type: "text", label: { ru: "Имя HUD", en: "HUD Name" }, group: "hud" },
  { key: "hideFromHud", type: "boolean", label: { ru: "Скрыть из HUD", en: "Hide from HUD" }, default: false, group: "hud" },
  { key: "hudIcon", type: "text", label: { ru: "Иконка HUD", en: "HUD Icon" }, group: "hud" },
  { key: "hudColor", type: "color", label: { ru: "Цвет HUD", en: "HUD Color" }, group: "hud" },
  { key: "hudDurationSec", type: "number", label: { ru: "Длительность HUD (сек)", en: "HUD Duration (sec)" }, default: 3, min: 0, step: 0.5, group: "hud" },
  { key: "particleEffect", type: "select", label: { ru: "Частицы", en: "Particles" }, options: ["", "themedExplosion", "themedShockwave", "themedAuraRing", "entityAura", "impact", "line", "spiral", "pillar", "falling", "embers", "shadowExplosion", "poisonExplosion", "fireExplosion"], default: "", group: "visual" },
  { key: "particleTarget", type: "select", label: { ru: "Цель частиц", en: "Particle Target" }, options: ["self", "target"], default: "self", group: "visual" },
  { key: "particleRadius", type: "number", label: { ru: "Радиус частиц", en: "Particle Radius" }, default: 1, min: 0, step: 0.5, group: "visual" },
  { key: "particleCount", type: "number", label: { ru: "Кол-во частиц", en: "Particle Count" }, default: 12, min: 0, step: 1, group: "visual" },
  { key: "particleIntensity", type: "number", label: { ru: "Интенсивность", en: "Particle Intensity" }, default: 1, min: 0, step: 0.1, group: "visual" },
];

// Abilities that don't use stages (flat properties on the behavior object)
export const NON_STAGED_ABILITIES = new Set([
  "bosscombatmarker",
  "bosshastargetsync",
  "bosspassiveregen",
  "bossenrage",
  "bosstelegraph",
  "bosspotionsuppression",
  "bossdamagesourceimmunity",
  "bossvulnerabilitywindow",
  "bossghostflight",
  "bossdamageinvulnerability",
  "bossmusicurl",
  "bossnametag",
  "bossdynamicscaling",
  "bossdamageshield",
  "bossoxygendrainaura",
  "bossmovementstyle",
  "bossshieldphase",
  "bossdespair",
  "bosshealthbaroverride",
  "boss",
  "bossmusic",
]);

// Per-ability specific stage fields (on top of common fields)
export const ABILITY_STAGE_FIELDS: Record<string, AbilityFieldDef[]> = {
  bossdash: [
    { key: "windupMs", type: "number", label: { ru: "Подготовка (мс)", en: "Windup (ms)" }, default: 500, group: "timing" },
    { key: "dashMs", type: "number", label: { ru: "Рывок (мс)", en: "Dash (ms)" }, default: 300, group: "timing" },
    { key: "dashSpeed", type: "number", label: { ru: "Скорость", en: "Dash Speed" }, default: 10, step: 0.5, group: "movement" },
    { key: "dashDirection", type: "select", label: { ru: "Направление", en: "Direction" }, options: ["toward", "away", "random"], default: "toward", group: "movement" },
    { key: "windupAnimation", type: "text", label: { ru: "Анимация подготовки", en: "Windup Anim" }, group: "anim" },
    { key: "dashAnimation", type: "text", label: { ru: "Анимация рывка", en: "Dash Anim" }, group: "anim" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
    { key: "soundStartMs", type: "number", label: { ru: "Задержка звука (мс)", en: "Sound Start (ms)" }, group: "sound" },
    { key: "soundVolume", type: "number", label: { ru: "Громкость", en: "Volume" }, default: 1, step: 0.1, group: "sound" },
  ],
  bossteleport: [
    { key: "minRadius", type: "number", label: { ru: "Мин. радиус", en: "Min Radius" }, default: 3, step: 0.5, group: "teleport" },
    { key: "maxRadius", type: "number", label: { ru: "Макс. радиус", en: "Max Radius" }, default: 12, step: 0.5, group: "teleport" },
    { key: "tries", type: "number", label: { ru: "Попытки", en: "Tries" }, default: 10, group: "teleport" },
    { key: "requireSolidGround", type: "boolean", label: { ru: "Твёрдая земля", en: "Solid Ground" }, default: true, group: "teleport" },
    { key: "windupMs", type: "number", label: { ru: "Подготовка (мс)", en: "Windup (ms)" }, default: 500, group: "timing" },
    { key: "windupAnimation", type: "text", label: { ru: "Анимация подготовки", en: "Windup Anim" }, group: "anim" },
    { key: "arriveAnimation", type: "text", label: { ru: "Анимация прибытия", en: "Arrive Anim" }, group: "anim" },
    { key: "teleportClones", type: "boolean", label: { ru: "Телепорт клонов", en: "Teleport Clones" }, default: false, group: "teleport" },
    { key: "swapWithClones", type: "boolean", label: { ru: "Обмен с клонами", en: "Swap Clones" }, default: false, group: "teleport" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
    { key: "soundStartMs", type: "number", label: { ru: "Задержка звука (мс)", en: "Sound Start (ms)" }, group: "sound" },
    { key: "soundVolume", type: "number", label: { ru: "Громкость", en: "Volume" }, default: 1, step: 0.1, group: "sound" },
  ],
  bosssummonritual: [
    { key: "entityCode", type: "text", label: { ru: "Код сущности", en: "Entity Code" }, group: "summon" },
    { key: "minCount", type: "number", label: { ru: "Мин. количество", en: "Min Count" }, default: 1, group: "summon" },
    { key: "maxCount", type: "number", label: { ru: "Макс. количество", en: "Max Count" }, default: 3, group: "summon" },
    { key: "maxNearby", type: "number", label: { ru: "Макс. рядом", en: "Max Nearby" }, default: 5, group: "summon" },
    { key: "nearbyRange", type: "number", label: { ru: "Радиус проверки", en: "Nearby Range" }, default: 20, group: "summon" },
    { key: "spawnRange", type: "number", label: { ru: "Радиус спавна", en: "Spawn Range" }, default: 8, step: 0.5, group: "summon" },
    { key: "ritualMs", type: "number", label: { ru: "Длительность ритуала (мс)", en: "Ritual (ms)" }, default: 5000, group: "timing" },
    { key: "healPerSecond", type: "number", label: { ru: "Хил/сек", en: "Heal/sec" }, default: 0, step: 1, group: "heal" },
    { key: "healRelPerSecond", type: "number", label: { ru: "Хил %/сек", en: "Heal %/sec" }, default: 0, min: 0, max: 1, step: 0.01, group: "heal" },
    { key: "circleRadius", type: "number", label: { ru: "Радиус круга", en: "Circle Radius" }, default: 5, step: 0.5, group: "summon" },
    { key: "circleMoveSpeed", type: "number", label: { ru: "Скорость круга", en: "Circle Speed" }, default: 2, step: 0.5, group: "summon" },
    { key: "circleStartDelayMs", type: "number", label: { ru: "Задержка круга (мс)", en: "Circle Delay (ms)" }, group: "timing" },
    { key: "spawnDelayMs", type: "number", label: { ru: "Задержка спавна (мс)", en: "Spawn Delay (ms)" }, group: "timing" },
    { key: "animation", type: "text", label: { ru: "Анимация", en: "Animation" }, group: "anim" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
    { key: "loopSound", type: "text", label: { ru: "Зацикленный звук", en: "Loop Sound" }, group: "sound" },
    { key: "loopSoundIntervalMs", type: "number", label: { ru: "Интервал лупа (мс)", en: "Loop Interval (ms)" }, group: "sound" },
  ],
  bossperiodicspawn: [
    { key: "entityCode", type: "text", label: { ru: "Код сущности", en: "Entity Code" }, group: "summon" },
    { key: "minCount", type: "number", label: { ru: "Мин. количество", en: "Min Count" }, default: 1, group: "summon" },
    { key: "maxCount", type: "number", label: { ru: "Макс. количество", en: "Max Count" }, default: 2, group: "summon" },
    { key: "chance", type: "number", label: { ru: "Шанс", en: "Chance" }, default: 1, min: 0, max: 1, step: 0.1, group: "summon" },
    { key: "maxNearby", type: "number", label: { ru: "Макс. рядом", en: "Max Nearby" }, default: 5, group: "summon" },
    { key: "nearbyRange", type: "number", label: { ru: "Радиус проверки", en: "Nearby Range" }, default: 20, group: "summon" },
    { key: "spawnRange", type: "number", label: { ru: "Радиус спавна", en: "Spawn Range" }, default: 8, step: 0.5, group: "summon" },
    { key: "requireHasTarget", type: "boolean", label: { ru: "Нужна цель", en: "Require Target" }, default: true, group: "summon" },
  ],
  bossashfloor: [
    { key: "minRadius", type: "number", label: { ru: "Мин. радиус", en: "Min Radius" }, default: 3, step: 0.5, group: "zone" },
    { key: "maxRadius", type: "number", label: { ru: "Макс. радиус", en: "Max Radius" }, default: 10, step: 0.5, group: "zone" },
    { key: "tries", type: "number", label: { ru: "Попытки", en: "Tries" }, default: 10, group: "zone" },
    { key: "blockCount", type: "number", label: { ru: "Кол-во блоков", en: "Block Count" }, default: 20, group: "zone" },
    { key: "durationMs", type: "number", label: { ru: "Длительность (мс)", en: "Duration (ms)" }, default: 8000, group: "timing" },
    { key: "tickIntervalMs", type: "number", label: { ru: "Интервал тика (мс)", en: "Tick Interval (ms)" }, default: 1000, group: "timing" },
    { key: "damage", type: "number", label: { ru: "Урон", en: "Damage" }, default: 2, step: 0.5, group: "damage" },
    { key: "damageTier", type: "number", label: { ru: "Тир урона", en: "Damage Tier" }, default: 0, group: "damage" },
    { key: "damageType", type: "text", label: { ru: "Тип урона", en: "Damage Type" }, default: "BluntAttack", group: "damage" },
    { key: "victimWalkSpeedMult", type: "number", label: { ru: "Множ. скорости", en: "Walk Speed Mult" }, default: 0.5, min: 0, max: 2, step: 0.1, group: "debuff" },
    { key: "disableJump", type: "boolean", label: { ru: "Запрет прыжка", en: "Disable Jump" }, default: false, group: "debuff" },
    { key: "disableShift", type: "boolean", label: { ru: "Запрет приседа", en: "Disable Shift" }, default: false, group: "debuff" },
    { key: "windupMs", type: "number", label: { ru: "Подготовка (мс)", en: "Windup (ms)" }, group: "timing" },
    { key: "windupAnimation", type: "text", label: { ru: "Анимация подготовки", en: "Windup Anim" }, group: "anim" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
  ],
  bosspushback: [
    { key: "force", type: "number", label: { ru: "Сила", en: "Force" }, default: 8, step: 0.5, group: "push" },
    { key: "playerCooldownSeconds", type: "number", label: { ru: "Кулдаун игрока (сек)", en: "Player CD (sec)" }, default: 2, step: 0.5, group: "push" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
    { key: "animation", type: "text", label: { ru: "Анимация", en: "Animation" }, group: "anim" },
  ],
  bossstillnessmark: [
    { key: "durationMs", type: "number", label: { ru: "Длительность (мс)", en: "Duration (ms)" }, default: 3000, group: "timing" },
    { key: "damagePerSecond", type: "number", label: { ru: "Урон/сек", en: "DPS" }, default: 5, step: 0.5, group: "damage" },
    { key: "maxTargets", type: "number", label: { ru: "Макс. целей", en: "Max Targets" }, default: 3, group: "target" },
  ],
  bosswoundedmark: [
    { key: "triggerHpPercent", type: "number", label: { ru: "HP порог (%)", en: "Trigger HP (%)" }, default: 0.3, min: 0, max: 1, step: 0.05, group: "trigger" },
    { key: "explosionDamage", type: "number", label: { ru: "Урон взрыва", en: "Explosion Dmg" }, default: 20, step: 1, group: "damage" },
    { key: "explosionRange", type: "number", label: { ru: "Радиус взрыва", en: "Explosion Range" }, default: 5, step: 0.5, group: "damage" },
    { key: "maxTargets", type: "number", label: { ru: "Макс. целей", en: "Max Targets" }, default: 5, group: "target" },
    { key: "detectionRange", type: "number", label: { ru: "Дистанция обнаружения", en: "Detection Range" }, default: 15, group: "target" },
    { key: "markDurationMs", type: "number", label: { ru: "Длительность метки (мс)", en: "Mark Duration (ms)" }, default: 5000, group: "timing" },
  ],
  bosssurroundedresponse: [
    { key: "surroundedThreshold", type: "number", label: { ru: "Порог окружения", en: "Surrounded Threshold" }, default: 3, group: "trigger" },
    { key: "shockwaveCooldownMs", type: "number", label: { ru: "Кулдаун волны (мс)", en: "Shockwave CD (ms)" }, default: 5000, group: "timing" },
    { key: "slamCooldownMs", type: "number", label: { ru: "Кулдаун удара (мс)", en: "Slam CD (ms)" }, default: 3000, group: "timing" },
    { key: "knockbackRange", type: "number", label: { ru: "Радиус отброса", en: "Knockback Range" }, default: 8, step: 0.5, group: "damage" },
    { key: "slamDamage", type: "number", label: { ru: "Урон удара", en: "Slam Damage" }, default: 10, step: 1, group: "damage" },
    { key: "stunMs", type: "number", label: { ru: "Стан (мс)", en: "Stun (ms)" }, default: 1000, group: "debuff" },
  ],
  bosslifedrainnova: [
    { key: "durationMs", type: "number", label: { ru: "Длительность (мс)", en: "Duration (ms)" }, default: 4000, group: "timing" },
    { key: "tickIntervalMs", type: "number", label: { ru: "Интервал тика (мс)", en: "Tick Interval (ms)" }, default: 500, group: "timing" },
    { key: "drainPerSecond", type: "number", label: { ru: "Высасывание/сек", en: "Drain/sec" }, default: 10, step: 1, group: "damage" },
    { key: "healMult", type: "number", label: { ru: "Множ. хила", en: "Heal Mult" }, default: 1, step: 0.1, group: "heal" },
  ],
  bossprojectile: [
    { key: "damage", type: "number", label: { ru: "Урон", en: "Damage" }, default: 10, step: 1, group: "damage" },
    { key: "speed", type: "number", label: { ru: "Скорость", en: "Speed" }, default: 10, step: 0.5, group: "projectile" },
    { key: "hitRadius", type: "number", label: { ru: "Радиус попадания", en: "Hit Radius" }, default: 1, step: 0.25, group: "projectile" },
    { key: "maxRange", type: "number", label: { ru: "Макс. дальность", en: "Max Range" }, default: 20, group: "projectile" },
    { key: "variant", type: "text", label: { ru: "Вариант", en: "Variant" }, group: "projectile" },
    { key: "shape", type: "text", label: { ru: "Модель", en: "Shape" }, group: "projectile" },
    { key: "damageTier", type: "number", label: { ru: "Тир урона", en: "Damage Tier" }, default: 0, group: "damage" },
    { key: "burstCount", type: "number", label: { ru: "Снарядов залпа", en: "Burst Count" }, default: 1, group: "projectile" },
    { key: "waveCount", type: "number", label: { ru: "Волн", en: "Wave Count" }, default: 1, group: "projectile" },
    { key: "waveSpreadDeg", type: "number", label: { ru: "Разброс волн (°)", en: "Wave Spread (°)" }, default: 15, group: "projectile" },
    { key: "homingTurnDegPerSec", type: "number", label: { ru: "Наведение (°/сек)", en: "Homing (°/sec)" }, default: 0, group: "projectile" },
    { key: "windupMs", type: "number", label: { ru: "Подготовка (мс)", en: "Windup (ms)" }, group: "timing" },
    { key: "windupSound", type: "text", label: { ru: "Звук подготовки", en: "Windup Sound" }, group: "sound" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
  ],
  bossgroundslam: [
    { key: "radius", type: "number", label: { ru: "Радиус", en: "Radius" }, default: 6, step: 0.5, group: "damage" },
    { key: "damage", type: "number", label: { ru: "Урон", en: "Damage" }, default: 15, step: 1, group: "damage" },
    { key: "windupMs", type: "number", label: { ru: "Подготовка (мс)", en: "Windup (ms)" }, default: 800, group: "timing" },
    { key: "knockbackStrength", type: "number", label: { ru: "Сила отброса", en: "Knockback" }, default: 5, step: 0.5, group: "damage" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
  ],
  bossshield: [
    { key: "shieldMs", type: "number", label: { ru: "Длительность щита (мс)", en: "Shield (ms)" }, default: 5000, group: "timing" },
    { key: "windupMs", type: "number", label: { ru: "Подготовка (мс)", en: "Windup (ms)" }, default: 500, group: "timing" },
    { key: "repeatable", type: "boolean", label: { ru: "Повторяемый", en: "Repeatable" }, default: false, group: "shield" },
    { key: "immobileDuringShield", type: "boolean", label: { ru: "Неподвижность", en: "Immobile" }, default: false, group: "shield" },
    { key: "lockYawDuringShield", type: "boolean", label: { ru: "Фикс. поворот", en: "Lock Yaw" }, default: false, group: "shield" },
    { key: "incomingDamageMultiplier", type: "number", label: { ru: "Множ. входящего урона", en: "Dmg Multiplier" }, default: 0.5, min: 0, max: 2, step: 0.1, group: "shield" },
    { key: "animation", type: "text", label: { ru: "Анимация", en: "Animation" }, group: "anim" },
    { key: "animationStopMs", type: "number", label: { ru: "Остановка аним. (мс)", en: "Anim Stop (ms)" }, group: "anim" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
    { key: "loopSound", type: "text", label: { ru: "Зацикленный звук", en: "Loop Sound" }, group: "sound" },
    { key: "loopSoundRange", type: "number", label: { ru: "Радиус лупа", en: "Loop Range" }, group: "sound" },
    { key: "loopSoundIntervalMs", type: "number", label: { ru: "Интервал лупа (мс)", en: "Loop Interval (ms)" }, group: "sound" },
  ],
  bossphaseshift: [
    { key: "shiftRadius", type: "number", label: { ru: "Радиус смены", en: "Shift Radius" }, default: 5, step: 0.5, group: "phase" },
    { key: "durationMs", type: "number", label: { ru: "Длительность (мс)", en: "Duration (ms)" }, default: 2000, group: "timing" },
  ],
  bossabsorb: [
    { key: "absorbHitCount", type: "number", label: { ru: "Кол-во поглощ. ударов", en: "Absorb Hits" }, default: 3, group: "absorb" },
    { key: "absorbDurationSec", type: "number", label: { ru: "Длительность (сек)", en: "Duration (sec)" }, default: 10, group: "timing" },
    { key: "damageThreshold", type: "number", label: { ru: "Порог урона", en: "Damage Threshold" }, default: 100, group: "absorb" },
    { key: "retaliationMultiplier", type: "number", label: { ru: "Множ. ответного урона", en: "Retaliation Mult" }, default: 2, step: 0.5, group: "damage" },
    { key: "retaliationRadius", type: "number", label: { ru: "Радиус ответного урона", en: "Retaliation Radius" }, default: 10, step: 0.5, group: "damage" },
    { key: "windowDurationSec", type: "number", label: { ru: "Окно (сек)", en: "Window (sec)" }, default: 5, group: "timing" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
  ],
  bossanticheese: [
    { key: "checkIntervalMs", type: "number", label: { ru: "Интервал проверки (мс)", en: "Check Interval (ms)" }, default: 1000, group: "timing" },
    { key: "searchRange", type: "number", label: { ru: "Радиус поиска", en: "Search Range" }, default: 30, group: "target" },
    { key: "farRange", type: "number", label: { ru: "Дальняя дистанция", en: "Far Range" }, default: 20, group: "target" },
    { key: "farSeconds", type: "number", label: { ru: "Сек. вдали", en: "Far Seconds" }, default: 5, group: "trigger" },
    { key: "noLosSeconds", type: "number", label: { ru: "Сек. без видимости", en: "No LoS Seconds" }, default: 5, group: "trigger" },
    { key: "minRadius", type: "number", label: { ru: "Мин. радиус", en: "Min Radius" }, default: 3, group: "teleport" },
    { key: "maxRadius", type: "number", label: { ru: "Макс. радиус", en: "Max Radius" }, default: 12, group: "teleport" },
    { key: "tries", type: "number", label: { ru: "Попытки", en: "Tries" }, default: 10, group: "teleport" },
    { key: "requireSolidGround", type: "boolean", label: { ru: "Твёрдая земля", en: "Solid Ground" }, default: true, group: "teleport" },
    { key: "windupMs", type: "number", label: { ru: "Подготовка (мс)", en: "Windup (ms)" }, default: 500, group: "timing" },
    { key: "windupAnimation", type: "text", label: { ru: "Анимация подготовки", en: "Windup Anim" }, group: "anim" },
    { key: "arriveAnimation", type: "text", label: { ru: "Анимация прибытия", en: "Arrive Anim" }, group: "anim" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
    { key: "soundStartMs", type: "number", label: { ru: "Задержка звука (мс)", en: "Sound Start (ms)" }, group: "sound" },
    { key: "soundVolume", type: "number", label: { ru: "Громкость", en: "Volume" }, default: 1, step: 0.1, group: "sound" },
  ],
  bossarena: [
    { key: "arenaRadius", type: "number", label: { ru: "Радиус арены", en: "Arena Radius" }, default: 15, step: 1, group: "arena" },
    { key: "arenaDurationSec", type: "number", label: { ru: "Длительность (сек)", en: "Duration (sec)" }, default: 30, group: "timing" },
  ],
  bossbloodprice: [
    { key: "healPercent", type: "number", label: { ru: "Хил %", en: "Heal %" }, default: 0.1, min: 0, max: 1, step: 0.05, group: "heal" },
    { key: "minVulnMs", type: "number", label: { ru: "Мин. уязвимость (мс)", en: "Min Vuln (ms)" }, default: 2000, group: "timing" },
  ],
  bosscloning: [
    { key: "cloneCount", type: "number", label: { ru: "Кол-во клонов", en: "Clone Count" }, default: 2, group: "clone" },
    { key: "spawnRange", type: "number", label: { ru: "Радиус спавна", en: "Spawn Range" }, default: 6, step: 0.5, group: "clone" },
    { key: "cloneDamageMult", type: "number", label: { ru: "Множ. урона клона", en: "Clone Dmg Mult" }, default: 0.5, step: 0.1, group: "clone" },
    { key: "cloneWalkSpeedMult", type: "number", label: { ru: "Множ. скорости клона", en: "Clone Speed Mult" }, default: 1, step: 0.1, group: "clone" },
    { key: "cloneInvulnerable", type: "boolean", label: { ru: "Неуязв. клоны", en: "Clone Invulnerable" }, default: false, group: "clone" },
    { key: "cloneFollowOwner", type: "boolean", label: { ru: "Следуют за боссом", en: "Follow Owner" }, default: true, group: "clone" },
    { key: "animation", type: "text", label: { ru: "Анимация", en: "Animation" }, group: "anim" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
  ],
  bosscursemark: [
    { key: "markDelaySec", type: "number", label: { ru: "Задержка метки (сек)", en: "Mark Delay (sec)" }, default: 3, step: 0.5, group: "timing" },
    { key: "baseDamage", type: "number", label: { ru: "Базовый урон", en: "Base Damage" }, default: 20, step: 1, group: "damage" },
  ],
  bosscursestack: [
    { key: "maxStacks", type: "number", label: { ru: "Макс. стаков", en: "Max Stacks" }, default: 5, group: "curse" },
    { key: "effectType", type: "select", label: { ru: "Тип эффекта", en: "Effect Type" }, options: ["slow", "stun", "damage"], default: "slow", group: "curse" },
  ],
  bossdebuff: [
    { key: "debuffType", type: "select", label: { ru: "Тип дебаффа", en: "Debuff Type" }, options: ["blind", "disarm", "silence"], default: "blind", group: "debuff" },
    { key: "durationSec", type: "number", label: { ru: "Длительность (сек)", en: "Duration (sec)" }, default: 5, step: 0.5, group: "timing" },
  ],
  bossexecute: [
    { key: "executeThreshold", type: "number", label: { ru: "Порог казни (HP %)", en: "Execute Threshold" }, default: 0.3, min: 0, max: 1, step: 0.05, group: "trigger" },
    { key: "executeDamage", type: "number", label: { ru: "Урон казни", en: "Execute Damage" }, default: 50, step: 5, group: "damage" },
    { key: "windupMs", type: "number", label: { ru: "Подготовка (мс)", en: "Windup (ms)" }, default: 4000, group: "timing" },
    { key: "damageTier", type: "number", label: { ru: "Тир урона", en: "Damage Tier" }, default: 0, group: "damage" },
    { key: "chargeSound", type: "text", label: { ru: "Звук рывка", en: "Charge Sound" }, group: "sound" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
  ],
  bossgrab: [
    { key: "windupMs", type: "number", label: { ru: "Подготовка (мс)", en: "Windup (ms)" }, default: 500, group: "timing" },
    { key: "grabMs", type: "number", label: { ru: "Захват (мс)", en: "Grab (ms)" }, default: 2000, group: "timing" },
    { key: "victimWalkSpeedMult", type: "number", label: { ru: "Скорость жертвы", en: "Victim Speed" }, default: 0, min: 0, max: 2, step: 0.1, group: "debuff" },
    { key: "damageIntervalMs", type: "number", label: { ru: "Интервал урона (мс)", en: "Dmg Interval (ms)" }, default: 500, group: "damage" },
    { key: "damage", type: "number", label: { ru: "Урон", en: "Damage" }, default: 5, step: 1, group: "damage" },
    { key: "damageTier", type: "number", label: { ru: "Тир урона", en: "Damage Tier" }, default: 0, group: "damage" },
    { key: "damageType", type: "text", label: { ru: "Тип урона", en: "Damage Type" }, default: "BluntAttack", group: "damage" },
    { key: "windupAnimation", type: "text", label: { ru: "Анимация подготовки", en: "Windup Anim" }, group: "anim" },
    { key: "grabAnimation", type: "text", label: { ru: "Анимация захвата", en: "Grab Anim" }, group: "anim" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
  ],
  bossgravity: [
    { key: "pullRadius", type: "number", label: { ru: "Радиус притяжения", en: "Pull Radius" }, default: 15, step: 1, group: "gravity" },
    { key: "pullDurationSec", type: "number", label: { ru: "Длительность (сек)", en: "Duration (sec)" }, default: 3, step: 0.5, group: "gravity" },
    { key: "pullStrength", type: "number", label: { ru: "Сила притяжения", en: "Pull Strength" }, default: 0.05, step: 0.01, group: "gravity" },
    { key: "centerDamage", type: "number", label: { ru: "Урон в центре", en: "Center Damage" }, default: 10, step: 1, group: "damage" },
  ],
  bossgrowthritual: [
    { key: "sizeMultiplier", type: "number", label: { ru: "Множ. размера", en: "Size Mult" }, default: 1.5, step: 0.1, group: "growth" },
    { key: "speedMultiplier", type: "number", label: { ru: "Множ. скорости", en: "Speed Mult" }, default: 1.3, step: 0.1, group: "growth" },
    { key: "damageMultiplier", type: "number", label: { ru: "Множ. урона", en: "Damage Mult" }, default: 1.5, step: 0.1, group: "growth" },
    { key: "animation", type: "text", label: { ru: "Анимация", en: "Animation" }, group: "anim" },
    { key: "animationMs", type: "number", label: { ru: "Длительность аним. (мс)", en: "Anim (ms)" }, default: 2000, group: "anim" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
    { key: "soundStartMs", type: "number", label: { ru: "Задержка звука (мс)", en: "Sound Start (ms)" }, group: "sound" },
    { key: "lightningFlash", type: "boolean", label: { ru: "Молния", en: "Lightning Flash" }, default: false, group: "growth" },
  ],
  bosshazardzone: [
    { key: "zoneType", type: "select", label: { ru: "Тип зоны", en: "Zone Type" }, options: ["void", "ember", "corrupt", "frost"], default: "void", group: "zone" },
    { key: "radius", type: "number", label: { ru: "Радиус", en: "Radius" }, default: 5, step: 0.5, group: "zone" },
    { key: "dpsInZone", type: "number", label: { ru: "Урон/сек в зоне", en: "DPS in Zone" }, default: 2, step: 1, group: "damage" },
    { key: "dotDps", type: "number", label: { ru: "DoT урон/сек", en: "DoT DPS" }, default: 0, step: 1, group: "damage" },
    { key: "growDurationSec", type: "number", label: { ru: "Время роста (сек)", en: "Grow Duration (sec)" }, default: 2, step: 0.5, group: "timing" },
    { key: "lifetimeSec", type: "number", label: { ru: "Время жизни (сек)", en: "Lifetime (sec)" }, default: 10, group: "timing" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
  ],
  bosshook: [
    { key: "windupMs", type: "number", label: { ru: "Подготовка (мс)", en: "Windup (ms)" }, default: 500, group: "timing" },
    { key: "pullMs", type: "number", label: { ru: "Притяжение (мс)", en: "Pull (ms)" }, default: 600, group: "timing" },
    { key: "pullSpeed", type: "number", label: { ru: "Скорость притяжения", en: "Pull Speed" }, default: 15, step: 1, group: "hook" },
    { key: "maxPlayerMotion", type: "number", label: { ru: "Макс. движение игрока", en: "Max Motion" }, default: 20, group: "hook" },
    { key: "windupAnimation", type: "text", label: { ru: "Анимация подготовки", en: "Windup Anim" }, group: "anim" },
    { key: "pullAnimation", type: "text", label: { ru: "Анимация притяжения", en: "Pull Anim" }, group: "anim" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
  ],
  bossintermissiondispel: [
    { key: "intermissionMaxMs", type: "number", label: { ru: "Длительность (мс)", en: "Duration (ms)" }, default: 10000, group: "timing" },
    { key: "freezeBoss", type: "boolean", label: { ru: "Заморозка босса", en: "Freeze Boss" }, default: true, group: "intermission" },
    { key: "lockYaw", type: "boolean", label: { ru: "Фикс. поворот", en: "Lock Yaw" }, default: true, group: "intermission" },
    { key: "incomingDamageMultiplier", type: "number", label: { ru: "Множ. урона", en: "Dmg Multiplier" }, default: 0.5, min: 0, max: 2, step: 0.1, group: "intermission" },
    { key: "spawnRange", type: "number", label: { ru: "Радиус спавна", en: "Spawn Range" }, default: 8, step: 0.5, group: "summon" },
    { key: "dispelEntityCode", type: "text", label: { ru: "Код диспелла", en: "Dispel Entity" }, group: "dispel" },
    { key: "dispelCount", type: "number", label: { ru: "Кол-во диспеллов", en: "Dispel Count" }, default: 1, group: "dispel" },
    { key: "dispelInvulnerable", type: "boolean", label: { ru: "Неуязв. диспелл", en: "Dispel Invulnerable" }, default: false, group: "dispel" },
    { key: "animation", type: "text", label: { ru: "Анимация", en: "Animation" }, group: "anim" },
    { key: "animationStopMs", type: "number", label: { ru: "Остановка аним. (мс)", en: "Anim Stop (ms)" }, group: "anim" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
    { key: "soundStartMs", type: "number", label: { ru: "Задержка звука (мс)", en: "Sound Start (ms)" }, group: "sound" },
  ],
  bossintoxaura: [
    { key: "range", type: "number", label: { ru: "Радиус", en: "Range" }, default: 10, step: 1, group: "aura" },
    { key: "intoxication", type: "number", label: { ru: "Интоксикация", en: "Intoxication" }, default: 5, step: 0.5, group: "aura" },
    { key: "intervalMs", type: "number", label: { ru: "Интервал (мс)", en: "Interval (ms)" }, default: 2000, group: "timing" },
  ],
  bossmindcontrol: [
    { key: "controlDurationSeconds", type: "number", label: { ru: "Длительность контроля (сек)", en: "Control Duration (sec)" }, default: 5, step: 0.5, group: "control" },
    { key: "controlRange", type: "number", label: { ru: "Радиус контроля", en: "Control Range" }, default: 15, step: 1, group: "control" },
    { key: "victimMoveSpeed", type: "number", label: { ru: "Скорость жертвы", en: "Victim Speed" }, default: 1, step: 0.1, group: "control" },
    { key: "attackDamage", type: "number", label: { ru: "Урон атаки", en: "Attack Damage" }, default: 10, step: 1, group: "damage" },
    { key: "attackDamageTier", type: "number", label: { ru: "Тир урона", en: "Damage Tier" }, default: 0, group: "damage" },
    { key: "particleEffect", type: "text", label: { ru: "Частицы", en: "Particles" }, group: "visual" },
    { key: "controlSound", type: "text", label: { ru: "Звук контроля", en: "Control Sound" }, group: "sound" },
  ],
  bossmirrorimage: [
    { key: "imageCount", type: "number", label: { ru: "Кол-во образов", en: "Image Count" }, default: 3, group: "mirror" },
    { key: "imageLifetimeSec", type: "number", label: { ru: "Время жизни (сек)", en: "Lifetime (sec)" }, default: 10, group: "mirror" },
    { key: "teleportOnCast", type: "boolean", label: { ru: "Телепорт при касте", en: "Teleport On Cast" }, default: false, group: "mirror" },
    { key: "teleportRadius", type: "number", label: { ru: "Радиус телепорта", en: "Teleport Radius" }, default: 8, step: 0.5, group: "mirror" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
  ],
  bossmodelswap: [
    { key: "swapSound", type: "text", label: { ru: "Звук смены", en: "Swap Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
  ],
  bossparasiteleech: [
    { key: "windupMs", type: "number", label: { ru: "Подготовка (мс)", en: "Windup (ms)" }, default: 500, group: "timing" },
    { key: "windupAnimation", type: "text", label: { ru: "Анимация подготовки", en: "Windup Anim" }, group: "anim" },
    { key: "durationMs", type: "number", label: { ru: "Длительность (мс)", en: "Duration (ms)" }, default: 5000, group: "timing" },
    { key: "tickIntervalMs", type: "number", label: { ru: "Интервал тика (мс)", en: "Tick Interval (ms)" }, default: 1000, group: "timing" },
    { key: "damagePerTick", type: "number", label: { ru: "Урон/тик", en: "Damage/Tick" }, default: 5, step: 1, group: "damage" },
    { key: "damageTier", type: "number", label: { ru: "Тир урона", en: "Damage Tier" }, default: 0, group: "damage" },
    { key: "damageType", type: "text", label: { ru: "Тип урона", en: "Damage Type" }, default: "BluntAttack", group: "damage" },
    { key: "healBossPerTick", type: "number", label: { ru: "Хил босса/тик", en: "Heal Boss/Tick" }, default: 5, step: 1, group: "heal" },
    { key: "healBossRelPerTick", type: "number", label: { ru: "Хил босса %/тик", en: "Heal Boss %/Tick" }, default: 0, min: 0, max: 1, step: 0.01, group: "heal" },
    { key: "victimWalkSpeedDelta", type: "number", label: { ru: "Δ скорости жертвы", en: "Victim Speed Δ" }, default: -0.5, step: 0.1, group: "debuff" },
    { key: "victimHealingDelta", type: "number", label: { ru: "Δ хила жертвы", en: "Victim Heal Δ" }, default: -0.5, step: 0.1, group: "debuff" },
    { key: "victimHungerRateDelta", type: "number", label: { ru: "Δ голода жертвы", en: "Victim Hunger Δ" }, default: 1, step: 0.1, group: "debuff" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
    { key: "loopSound", type: "text", label: { ru: "Зацикленный звук", en: "Loop Sound" }, group: "sound" },
    { key: "loopSoundRange", type: "number", label: { ru: "Радиус лупа", en: "Loop Range" }, group: "sound" },
    { key: "loopSoundIntervalMs", type: "number", label: { ru: "Интервал лупа (мс)", en: "Loop Interval (ms)" }, group: "sound" },
  ],
  bossplayerclone: [
    { key: "cloneEntityCode", type: "text", label: { ru: "Код клона", en: "Clone Entity" }, group: "clone" },
    { key: "cloneRange", type: "number", label: { ru: "Радиус спавна", en: "Spawn Range" }, default: 8, step: 0.5, group: "clone" },
  ],
  bossrandomlightning: [
    { key: "minCount", type: "number", label: { ru: "Мин. молний", en: "Min Count" }, default: 1, group: "lightning" },
    { key: "maxCount", type: "number", label: { ru: "Макс. молний", en: "Max Count" }, default: 3, group: "lightning" },
    { key: "chance", type: "number", label: { ru: "Шанс", en: "Chance" }, default: 1, min: 0, max: 1, step: 0.1, group: "lightning" },
    { key: "minRadius", type: "number", label: { ru: "Мин. радиус", en: "Min Radius" }, default: 3, group: "lightning" },
    { key: "maxRadius", type: "number", label: { ru: "Макс. радиус", en: "Max Radius" }, default: 12, group: "lightning" },
    { key: "warningDelayMs", type: "number", label: { ru: "Задержка предупреждения (мс)", en: "Warning Delay (ms)" }, default: 1000, group: "timing" },
    { key: "warningSound", type: "text", label: { ru: "Звук предупреждения", en: "Warning Sound" }, group: "sound" },
    { key: "warningSoundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
    { key: "warningSoundVolume", type: "number", label: { ru: "Громкость", en: "Volume" }, default: 1, step: 0.1, group: "sound" },
  ],
  bossrebirth2: [
    { key: "nextEntityCode", type: "text", label: { ru: "След. сущность", en: "Next Entity" }, group: "rebirth" },
    { key: "isFinalStage", type: "boolean", label: { ru: "Финальная стадия", en: "Final Stage" }, default: false, group: "rebirth" },
    { key: "spawnDelayMs", type: "number", label: { ru: "Задержка спавна (мс)", en: "Spawn Delay (ms)" }, default: 2000, group: "timing" },
    { key: "spawnLightning", type: "boolean", label: { ru: "Молния при спавне", en: "Spawn Lightning" }, default: true, group: "rebirth" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
    { key: "spawnSound", type: "text", label: { ru: "Звук спавна", en: "Spawn Sound" }, group: "sound" },
    { key: "loopSound", type: "text", label: { ru: "Зацикленный звук", en: "Loop Sound" }, group: "sound" },
  ],
  bossrepulsestun: [
    { key: "knockbackStrength", type: "number", label: { ru: "Сила отброса", en: "Knockback" }, default: 10, step: 1, group: "repulse" },
    { key: "maxPlayerMotion", type: "number", label: { ru: "Макс. движение", en: "Max Motion" }, default: 20, group: "repulse" },
    { key: "stunMs", type: "number", label: { ru: "Стан (мс)", en: "Stun (ms)" }, default: 1500, group: "debuff" },
    { key: "victimWalkSpeedMult", type: "number", label: { ru: "Скорость жертвы", en: "Victim Speed" }, default: 0.5, min: 0, max: 2, step: 0.1, group: "debuff" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
    { key: "soundStartMs", type: "number", label: { ru: "Задержка звука (мс)", en: "Sound Start (ms)" }, group: "sound" },
    { key: "soundVolume", type: "number", label: { ru: "Громкость", en: "Volume" }, default: 1, step: 0.1, group: "sound" },
  ],
  bossrequiemchains: [
    { key: "cooldownMs", type: "number", label: { ru: "Кулдаун (мс)", en: "Cooldown (ms)" }, default: 5000, group: "timing" },
    { key: "range", type: "number", label: { ru: "Радиус", en: "Range" }, default: 20, group: "chains" },
    { key: "maxTargets", type: "number", label: { ru: "Макс. целей", en: "Max Targets" }, default: 3, group: "chains" },
    { key: "durationMs", type: "number", label: { ru: "Длительность (мс)", en: "Duration (ms)" }, default: 4000, group: "timing" },
    { key: "pullSpeed", type: "number", label: { ru: "Скорость притяжения", en: "Pull Speed" }, default: 5, step: 0.5, group: "chains" },
    { key: "damagePerSecond", type: "number", label: { ru: "Урон/сек", en: "DPS" }, default: 10, step: 1, group: "damage" },
  ],
  bossretaliation: [
    { key: "damageThreshold", type: "number", label: { ru: "Порог урона", en: "Damage Threshold" }, default: 100, group: "retaliation" },
    { key: "retaliationMultiplier", type: "number", label: { ru: "Множ. ответного урона", en: "Retaliation Mult" }, default: 2, step: 0.5, group: "damage" },
    { key: "retaliationRadius", type: "number", label: { ru: "Радиус", en: "Radius" }, default: 10, step: 0.5, group: "damage" },
    { key: "windowDurationSec", type: "number", label: { ru: "Окно (сек)", en: "Window (sec)" }, default: 5, group: "timing" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
  ],
  bosssoulchain: [
    { key: "chainDurationSec", type: "number", label: { ru: "Длительность цепи (сек)", en: "Chain Duration (sec)" }, default: 5, group: "chain" },
    { key: "slowFactor", type: "number", label: { ru: "Замедление", en: "Slow Factor" }, default: 0.5, min: 0, max: 1, step: 0.1, group: "chain" },
    { key: "breakDistance", type: "number", label: { ru: "Дистанция разрыва", en: "Break Distance" }, default: 15, group: "chain" },
    { key: "breakDamage", type: "number", label: { ru: "Урон при разрыве", en: "Break Damage" }, default: 20, step: 1, group: "damage" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
  ],
  bosstrail: [
    { key: "trailDps", type: "number", label: { ru: "Урон/сек", en: "Trail DPS" }, default: 5, step: 0.5, group: "damage" },
    { key: "trailRadius", type: "number", label: { ru: "Радиус следа", en: "Trail Radius" }, default: 1.5, step: 0.25, group: "trail" },
    { key: "lifetimeSec", type: "number", label: { ru: "Время жизни (сек)", en: "Lifetime (sec)" }, default: 5, group: "timing" },
    { key: "trailIntervalMs", type: "number", label: { ru: "Интервал (мс)", en: "Interval (ms)" }, default: 200, group: "timing" },
    { key: "maxSegments", type: "number", label: { ru: "Макс. сегментов", en: "Max Segments" }, default: 30, group: "trail" },
    { key: "trailColor", type: "select", label: { ru: "Цвет", en: "Color" }, options: ["fire", "poison", "shadow", "ice"], default: "fire", group: "trail" },
  ],
  bosstrapclone: [
    { key: "trapEntityCode", type: "text", label: { ru: "Код ловушки", en: "Trap Entity" }, group: "trap" },
    { key: "spawnRange", type: "number", label: { ru: "Радиус спавна", en: "Spawn Range" }, default: 8, step: 0.5, group: "trap" },
    { key: "trapCount", type: "number", label: { ru: "Кол-во ловушек", en: "Trap Count" }, default: 3, group: "trap" },
    { key: "fuseMs", type: "number", label: { ru: "Фитиль (мс)", en: "Fuse (ms)" }, default: 2000, group: "timing" },
    { key: "explosionRadius", type: "number", label: { ru: "Радиус взрыва", en: "Explosion Radius" }, default: 4, step: 0.5, group: "damage" },
    { key: "explosionDamage", type: "number", label: { ru: "Урон взрыва", en: "Explosion Damage" }, default: 15, step: 1, group: "damage" },
    { key: "damageTier", type: "number", label: { ru: "Тир урона", en: "Damage Tier" }, default: 0, group: "damage" },
    { key: "damageType", type: "text", label: { ru: "Тип урона", en: "Damage Type" }, default: "BluntAttack", group: "damage" },
    { key: "trapInvulnerable", type: "boolean", label: { ru: "Неуязв. ловушка", en: "Trap Invulnerable" }, default: true, group: "trap" },
    { key: "windupAnimation", type: "text", label: { ru: "Анимация подготовки", en: "Windup Anim" }, group: "anim" },
    { key: "windupMs", type: "number", label: { ru: "Подготовка (мс)", en: "Windup (ms)" }, group: "timing" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
  ],
  bossvoidzone: [
    { key: "maxRadius", type: "number", label: { ru: "Макс. радиус", en: "Max Radius" }, default: 6, step: 0.5, group: "zone" },
    { key: "growDurationSec", type: "number", label: { ru: "Время роста (сек)", en: "Grow Duration (sec)" }, default: 2, group: "timing" },
    { key: "dpsInZone", type: "number", label: { ru: "Урон/сек в зоне", en: "DPS in Zone" }, default: 10, step: 1, group: "damage" },
    { key: "lifetimeSec", type: "number", label: { ru: "Время жизни (сек)", en: "Lifetime (sec)" }, default: 10, group: "timing" },
    { key: "maxActiveZones", type: "number", label: { ru: "Макс. зон", en: "Max Zones" }, default: 3, group: "zone" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
  ],
  bossdespair: [
    { key: "durationMultiplier", type: "number", label: { ru: "Множ. длительности", en: "Duration Mult" }, default: 1.5, step: 0.1, group: "despair" },
  ],
  bossmimicattack: [
    { key: "mirrorDurationSec", type: "number", label: { ru: "Длительность зеркала (сек)", en: "Mirror Duration (sec)" }, default: 5, step: 0.5, group: "mirror" },
    { key: "reflectPercent", type: "number", label: { ru: "Процент отражения", en: "Reflect %" }, default: 0.8, min: 0, max: 1, step: 0.1, group: "mirror" },
    { key: "incomingDamageMultiplier", type: "number", label: { ru: "Множ. входящего урона", en: "Dmg Multiplier" }, default: 0.5, min: 0, max: 2, step: 0.1, group: "mirror" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
  ],
  bosssplit: [
    { key: "splitEntityCode", type: "text", label: { ru: "Код сущности", en: "Entity Code" }, group: "split" },
    { key: "splitCount", type: "number", label: { ru: "Кол-во частей", en: "Split Count" }, default: 2, group: "split" },
    { key: "splitHpPercent", type: "number", label: { ru: "HP частей (%)", en: "Split HP (%)" }, default: 0.3, min: 0, max: 1, step: 0.05, group: "split" },
    { key: "isFinalStage", type: "boolean", label: { ru: "Финальная стадия", en: "Final Stage" }, default: false, group: "split" },
  ],
  bosscastphase: [
    { key: "castDurationMs", type: "number", label: { ru: "Длительность каста (мс)", en: "Cast Duration (ms)" }, default: 5000, group: "timing" },
    { key: "freezeBoss", type: "boolean", label: { ru: "Заморозка босса", en: "Freeze Boss" }, default: true, group: "cast" },
    { key: "lockYaw", type: "boolean", label: { ru: "Фикс. поворот", en: "Lock Yaw" }, default: true, group: "cast" },
    { key: "incomingDamageMultiplier", type: "number", label: { ru: "Множ. урона", en: "Dmg Multiplier" }, default: 0.5, min: 0, max: 2, step: 0.1, group: "cast" },
    { key: "animation", type: "text", label: { ru: "Анимация", en: "Animation" }, group: "anim" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
  ],
  bossformswap: [
    { key: "nextEntityCode", type: "text", label: { ru: "След. сущность", en: "Next Entity" }, group: "form" },
    { key: "spawnDelayMs", type: "number", label: { ru: "Задержка спавна (мс)", en: "Spawn Delay (ms)" }, default: 2000, group: "timing" },
    { key: "isFinalStage", type: "boolean", label: { ru: "Финальная стадия", en: "Final Stage" }, default: false, group: "form" },
    { key: "spawnLightning", type: "boolean", label: { ru: "Молния при спавне", en: "Spawn Lightning" }, default: true, group: "form" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
  ],
  bosscorpseexplosion: [
    { key: "explosionRadius", type: "number", label: { ru: "Радиус взрыва", en: "Explosion Radius" }, default: 5, step: 0.5, group: "damage" },
    { key: "explosionDamage", type: "number", label: { ru: "Урон взрыва", en: "Explosion Damage" }, default: 20, step: 1, group: "damage" },
    { key: "damageTier", type: "number", label: { ru: "Тир урона", en: "Damage Tier" }, default: 0, group: "damage" },
    { key: "damageType", type: "text", label: { ru: "Тип урона", en: "Damage Type" }, default: "BluntAttack", group: "damage" },
    { key: "fuseMs", type: "number", label: { ru: "Фитиль (мс)", en: "Fuse (ms)" }, default: 1000, group: "timing" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
  ],
  bossfaketeleport: [
    { key: "minRadius", type: "number", label: { ru: "Мин. радиус", en: "Min Radius" }, default: 3, step: 0.5, group: "teleport" },
    { key: "maxRadius", type: "number", label: { ru: "Макс. радиус", en: "Max Radius" }, default: 12, step: 0.5, group: "teleport" },
    { key: "windupMs", type: "number", label: { ru: "Подготовка (мс)", en: "Windup (ms)" }, default: 500, group: "timing" },
    { key: "decoyEntityCode", type: "text", label: { ru: "Код приманки", en: "Decoy Entity" }, group: "teleport" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
  ],
  bossrespawn: [
    { key: "respawnInGameHours", type: "number", label: { ru: "Респавн (игр. часы)", en: "Respawn (game hours)" }, default: 24, step: 1, group: "respawn" },
    { key: "spawnNewBoss", type: "boolean", label: { ru: "Спавн нового босса", en: "Spawn New Boss" }, default: true, group: "respawn" },
    { key: "respawnEntityCode", type: "text", label: { ru: "Код сущности", en: "Entity Code" }, group: "respawn" },
  ],
  bossniletorrent: [
    { key: "waveRange", type: "number", label: { ru: "Дальность волны", en: "Wave Range" }, default: 15, step: 1, group: "wave" },
    { key: "waveWidth", type: "number", label: { ru: "Ширина волны", en: "Wave Width" }, default: 4, step: 0.5, group: "wave" },
    { key: "waveSpeed", type: "number", label: { ru: "Скорость волны", en: "Wave Speed" }, default: 8, step: 0.5, group: "wave" },
    { key: "damage", type: "number", label: { ru: "Урон", en: "Damage" }, default: 10, step: 1, group: "damage" },
    { key: "knockbackStrength", type: "number", label: { ru: "Сила отброса", en: "Knockback" }, default: 5, step: 0.5, group: "wave" },
    { key: "puddleRadius", type: "number", label: { ru: "Радиус лужи", en: "Puddle Radius" }, default: 3, step: 0.5, group: "puddle" },
    { key: "puddleDurationMs", type: "number", label: { ru: "Длительность лужи (мс)", en: "Puddle Duration (ms)" }, default: 5000, group: "puddle" },
    { key: "puddleSlowFactor", type: "number", label: { ru: "Замедление лужи", en: "Puddle Slow" }, default: 0.5, min: 0, max: 1, step: 0.1, group: "puddle" },
    { key: "puddleDotPerSecond", type: "number", label: { ru: "DoT лужи/сек", en: "Puddle DoT/sec" }, default: 3, step: 1, group: "puddle" },
    { key: "windupMs", type: "number", label: { ru: "Подготовка (мс)", en: "Windup (ms)" }, default: 800, group: "timing" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
  ],
  bossandstormveil: [
    { key: "radius", type: "number", label: { ru: "Радиус", en: "Radius" }, default: 10, step: 1, group: "veil" },
    { key: "dotPerSecond", type: "number", label: { ru: "DoT/сек", en: "DoT/sec" }, default: 5, step: 1, group: "damage" },
    { key: "slowFactor", type: "number", label: { ru: "Замедление", en: "Slow Factor" }, default: 0.5, min: 0, max: 1, step: 0.1, group: "veil" },
    { key: "veilDurationMs", type: "number", label: { ru: "Длительность (мс)", en: "Duration (ms)" }, default: 6000, group: "timing" },
    { key: "windupMs", type: "number", label: { ru: "Подготовка (мс)", en: "Windup (ms)" }, default: 500, group: "timing" },
    { key: "vulnerabilityMs", type: "number", label: { ru: "Уязвимость (мс)", en: "Vulnerability (ms)" }, default: 2000, group: "timing" },
    { key: "vulnerabilityDamageMult", type: "number", label: { ru: "Множ. урона уязвимости", en: "Vuln Dmg Mult" }, default: 2, step: 0.5, group: "damage" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
  ],
  bossformswaplist: [
    { key: "entityCode", type: "text", label: { ru: "Код сущности", en: "Entity Code" }, group: "form" },
    { key: "requireTarget", type: "boolean", label: { ru: "Нужна цель", en: "Require Target" }, default: false, group: "form" },
    { key: "keepHealthFraction", type: "boolean", label: { ru: "Сохранить HP", en: "Keep HP" }, default: false, group: "form" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
    { key: "soundStartMs", type: "number", label: { ru: "Задержка звука (мс)", en: "Sound Start (ms)" }, group: "sound" },
  ],
  explodeondeath: [
    { key: "fuseMs", type: "number", label: { ru: "Фитиль (мс)", en: "Fuse (ms)" }, default: 1000, group: "timing" },
    { key: "explosionRadius", type: "number", label: { ru: "Радиус взрыва", en: "Explosion Radius" }, default: 5, step: 0.5, group: "damage" },
    { key: "explosionDamage", type: "number", label: { ru: "Урон взрыва", en: "Explosion Damage" }, default: 20, step: 1, group: "damage" },
    { key: "damageTier", type: "number", label: { ru: "Тир урона", en: "Damage Tier" }, default: 1, group: "damage" },
    { key: "damageType", type: "text", label: { ru: "Тип урона", en: "Damage Type" }, default: "PiercingAttack", group: "damage" },
    { key: "explodeSound", type: "text", label: { ru: "Звук взрыва", en: "Explode Sound" }, default: "effect/smallexplosion", group: "sound" },
    { key: "explodeSoundVolume", type: "number", label: { ru: "Громкость взрыва", en: "Explode Volume" }, default: 0.5, min: 0, max: 1, step: 0.05, group: "sound" },
  ],
};

// Flat (non-staged) ability properties
export const ABILITY_FLAT_FIELDS: Record<string, AbilityFieldDef[]> = {
  bosscombatmarker: [
    { key: "trackCombatTime", type: "boolean", label: { ru: "Отслеживать бой", en: "Track Combat" }, default: true },
  ],
  bosspassiveregen: [
    { key: "regenPerSecond", type: "number", label: { ru: "Реген HP/сек", en: "Regen HP/sec" }, default: 25, step: 1 },
    { key: "outOfCombatRegenMult", type: "number", label: { ru: "Реген вне боя (мн.)", en: "Out-of-Combat Mult" }, default: 0, step: 0.1 },
    { key: "regenIntervalMs", type: "number", label: { ru: "Интервал (мс)", en: "Interval (ms)" }, default: 500 },
    { key: "combatWindowMs", type: "number", label: { ru: "Окно боя (мс)", en: "Combat Window (ms)" }, default: 240000 },
  ],
  bossenrage: [
    { key: "enrageTimerSeconds", type: "number", label: { ru: "Таймер ярости (сек)", en: "Enrage Timer (sec)" }, default: 240, step: 10 },
  ],
  bosspotionsuppression: [
    { key: "suppressionRadius", type: "number", label: { ru: "Радиус подавления", en: "Suppression Radius" }, default: 24, step: 1 },
    { key: "suppressionPercent", type: "number", label: { ru: "Сила подавления (%)", en: "Suppression %" }, default: 0.5, min: 0, max: 1, step: 0.1 },
    { key: "tickIntervalMs", type: "number", label: { ru: "Интервал (мс)", en: "Interval (ms)" }, default: 2000 },
    { key: "suppressionDurationMs", type: "number", label: { ru: "Длительность (мс)", en: "Duration (ms)" }, default: 30000 },
  ],
  bossdamagesourceimmunity: [
    { key: "ignoreWeather", type: "boolean", label: { ru: "Игнорировать погоду", en: "Ignore Weather" }, default: true },
    { key: "ignoreExplosion", type: "boolean", label: { ru: "Игнорировать взрывы", en: "Ignore Explosion" }, default: true },
    { key: "ignoreElectricity", type: "boolean", label: { ru: "Игнорировать электричество", en: "Ignore Electricity" }, default: true },
    { key: "onlyAllowPlayerDamage", type: "boolean", label: { ru: "Только урон от игроков", en: "Player Damage Only" }, default: false },
  ],
  bossvulnerabilitywindow: [
    { key: "damageMultiplier", type: "number", label: { ru: "Множ. урона", en: "Damage Mult" }, default: 2, step: 0.5 },
    { key: "damageMultiplierTier2", type: "number", label: { ru: "Множ. урона (тир 2)", en: "Damage Mult T2" }, default: 2.7, step: 0.1 },
    { key: "damageMultiplierTier3", type: "number", label: { ru: "Множ. урона (тир 3)", en: "Damage Mult T3" }, default: 3.2, step: 0.1 },
    { key: "durationSeconds", type: "number", label: { ru: "Длительность (сек)", en: "Duration (sec)" }, default: 2.5, step: 0.5 },
    { key: "maxBonusSeconds", type: "number", label: { ru: "Макс. бонус (сек)", en: "Max Bonus (sec)" }, default: 2, step: 0.5 },
    { key: "cooldownSeconds", type: "number", label: { ru: "Кулдаун (сек)", en: "Cooldown (sec)" }, default: 0, step: 1 },
  ],
  bossdamageinvulnerability: [
    { key: "durationMs", type: "number", label: { ru: "Длительность (мс)", en: "Duration (ms)" }, default: 1000 },
    { key: "damageReductionPercent", type: "number", label: { ru: "Снижение урона (%)", en: "Damage Reduction (%)" }, default: 0, min: 0, max: 1, step: 0.1 },
    { key: "visualFlash", type: "boolean", label: { ru: "Визуальная вспышка", en: "Visual Flash" }, default: true },
  ],
  bossmusicurl: [
    { key: "musicKey", type: "text", label: { ru: "Ключ музыки", en: "Music Key" }, group: "music" },
    { key: "range", type: "number", label: { ru: "Радиус", en: "Range" }, default: 60, group: "music" },
    { key: "startRange", type: "number", label: { ru: "Радиус старта", en: "Start Range" }, default: 25, group: "music" },
    { key: "fadeOutSeconds", type: "number", label: { ru: "Затухание (сек)", en: "Fade Out (sec)" }, default: 4, group: "music" },
  ],
  bossnametag: [
    { key: "nameLangKey", type: "text", label: { ru: "Ключ имени", en: "Name Lang Key" }, group: "tag" },
    { key: "color", type: "color", label: { ru: "Цвет", en: "Color" }, default: "#FFFFFF", group: "tag" },
    { key: "backgroundColor", type: "color", label: { ru: "Фон", en: "Background" }, default: "#000000", group: "tag" },
    { key: "renderRange", type: "number", label: { ru: "Радиус отрисовки", en: "Render Range" }, default: 60, group: "tag" },
  ],
  bossdynamicscaling: [
    { key: "playerCount", type: "number", label: { ru: "Кол-во игроков", en: "Player Count" }, default: 1, group: "scaling" },
    { key: "healthMultiplier", type: "number", label: { ru: "Множ. HP", en: "Health Mult" }, default: 1, step: 0.1, group: "scaling" },
    { key: "damageMultiplier", type: "number", label: { ru: "Множ. урона", en: "Damage Mult" }, default: 1, step: 0.1, group: "scaling" },
  ],
  bossdamageshield: [
    { key: "shieldHp", type: "number", label: { ru: "HP щита", en: "Shield HP" }, default: 100, group: "shield" },
    { key: "regenPerSecond", type: "number", label: { ru: "Реген/сек", en: "Regen/sec" }, default: 0, group: "shield" },
    { key: "damageReductionPercent", type: "number", label: { ru: "Снижение урона (%)", en: "Damage Reduction (%)" }, default: 0.5, min: 0, max: 1, step: 0.1, group: "shield" },
  ],
  bossoxygendrainaura: [
    { key: "range", type: "number", label: { ru: "Радиус", en: "Range" }, default: 10, step: 1, group: "aura" },
    { key: "drainPerSecond", type: "number", label: { ru: "Поглощение/сек", en: "Drain/sec" }, default: 5, step: 0.5, group: "aura" },
    { key: "intervalMs", type: "number", label: { ru: "Интервал (мс)", en: "Interval (ms)" }, default: 2000, group: "timing" },
  ],
  bossmovementstyle: [
    { key: "style", type: "select", label: { ru: "Стиль", en: "Style" }, options: ["circle", "zigzag", "wander", "charge"], default: "wander", group: "movement" },
    { key: "speedMult", type: "number", label: { ru: "Множ. скорости", en: "Speed Mult" }, default: 1, step: 0.1, group: "movement" },
    { key: "circleRadius", type: "number", label: { ru: "Радиус круга", en: "Circle Radius" }, default: 8, step: 0.5, group: "movement" },
  ],
  bossshieldphase: [
    { key: "shieldMs", type: "number", label: { ru: "Длительность щита (мс)", en: "Shield (ms)" }, default: 10000, group: "timing" },
    { key: "incomingDamageMultiplier", type: "number", label: { ru: "Множ. урона", en: "Dmg Multiplier" }, default: 0.1, min: 0, max: 2, step: 0.1, group: "shield" },
    { key: "immobileDuringShield", type: "boolean", label: { ru: "Неподвижность", en: "Immobile" }, default: true, group: "shield" },
    { key: "animation", type: "text", label: { ru: "Анимация", en: "Animation" }, group: "anim" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 24, group: "sound" },
  ],
  boss: [
    { key: "bossHpBarRange", type: "number", label: { ru: "Радиус полосы HP", en: "HP Bar Range" }, default: 60 },
  ],
  bossmusic: [
    { key: "musicKey", type: "text", label: { ru: "Ключ музыки", en: "Music Key" } },
    { key: "range", type: "number", label: { ru: "Радиус", en: "Range" }, default: 60 },
  ],
  bosshealthbaroverride: [
    { key: "overrideRange", type: "number", label: { ru: "Радиус полосы HP", en: "HP Bar Range" }, default: 60 },
  ],
  bossghostflight: [
    { key: "hoverHeight", type: "number", label: { ru: "Высота парения", en: "Hover Height" }, default: 1.5, step: 0.5, group: "movement" },
    { key: "invisDurationSec", type: "number", label: { ru: "Длительность невидимости (сек)", en: "Invis Duration (sec)" }, default: 3, step: 0.5, group: "invis" },
    { key: "invisCooldownSec", type: "number", label: { ru: "Кулдаун невидимости (сек)", en: "Invis Cooldown (sec)" }, default: 12, step: 1, group: "invis" },
    { key: "invisMoveSpeed", type: "number", label: { ru: "Скорость в невидимости", en: "Invis Move Speed" }, default: 0.08, step: 0.01, group: "invis" },
    { key: "reappearBehindDistance", type: "number", label: { ru: "Дистанция появления за спиной", en: "Reappear Behind Dist" }, default: 3, step: 0.5, group: "invis" },
    { key: "vanishSound", type: "text", label: { ru: "Звук исчезновения", en: "Vanish Sound" }, default: "game:sounds/effect/translocate-active", group: "sound" },
    { key: "vanishSoundRange", type: "number", label: { ru: "Радиус звука исчезновения", en: "Vanish Sound Range" }, default: 56, group: "sound" },
    { key: "reappearSound", type: "text", label: { ru: "Звук появления", en: "Reappear Sound" }, default: "game:sounds/effect/translocate-active", group: "sound" },
    { key: "reappearSound2", type: "text", label: { ru: "Доп. звук появления", en: "Reappear Sound 2" }, default: "game:sounds/creature/drifter-hurt", group: "sound" },
    { key: "reappearSoundRange", type: "number", label: { ru: "Радиус звука появления", en: "Reappear Sound Range" }, default: 56, group: "sound" },
  ],
  bosstelegraph: [
    { key: "windupMs", type: "number", label: { ru: "Подготовка (мс)", en: "Windup (ms)" }, default: 1000, group: "timing" },
    { key: "shape", type: "select", label: { ru: "Форма", en: "Shape" }, options: ["circle", "line", "cone"], default: "circle", group: "shape" },
    { key: "radius", type: "number", label: { ru: "Радиус", en: "Radius" }, default: 5, step: 0.5, group: "shape" },
    { key: "length", type: "number", label: { ru: "Длина (линия)", en: "Length (line)" }, default: 10, step: 1, group: "shape" },
    { key: "width", type: "number", label: { ru: "Ширина (линия)", en: "Width (line)" }, default: 2, step: 0.5, group: "shape" },
    { key: "angle", type: "number", label: { ru: "Угол (конус, °)", en: "Angle (cone, °)" }, default: 45, step: 5, group: "shape" },
    { key: "sound", type: "text", label: { ru: "Звук", en: "Sound" }, default: "game:sounds/effect/translocate-active", group: "sound" },
    { key: "soundRange", type: "number", label: { ru: "Радиус звука", en: "Sound Range" }, default: 48, group: "sound" },
    { key: "debuffNameKey", type: "text", label: { ru: "Ключ имени дебаффа", en: "Debuff Name Key" }, group: "hud" },
  ],
};

// Fields read from the framework sources (npm run sync-abilities) that have no hand-written entry yet:
// they show up with the raw key as label, so new abilities are editable without touching this file.
function generatedFields(code: string, known: AbilityFieldDef[]): AbilityFieldDef[] {
  const gen = GENERATED_BOSS_ABILITIES[code];
  if (!gen) return [];
  const have = new Set(known.map((f) => f.key));
  return gen.fields
    .filter((f) => !have.has(f.key))
    .map((f) => ({ key: f.key, type: f.type, label: { ru: f.key, en: f.key }, default: f.default, group: "generated" }));
}

// Helper: get all stage fields (common + specific) for an ability code
export function getStageFields(code: string): AbilityFieldDef[] {
  const specific = ABILITY_STAGE_FIELDS[code] || [];
  const known = [...COMMON_STAGE_FIELDS, ...specific];
  return [...known, ...generatedFields(code, known)];
}

// Helper: get flat fields for a non-staged ability
export function getFlatFields(code: string): AbilityFieldDef[] {
  const known = ABILITY_FLAT_FIELDS[code] || [];
  return [...known, ...generatedFields(code, known)];
}

// Helper: check if an ability uses stages (hand-written lists win; otherwise what the C# class does)
export function isStagedAbility(code: string): boolean {
  if (NON_STAGED_ABILITIES.has(code)) return false;
  if (ABILITY_STAGE_FIELDS[code] || ABILITY_FLAT_FIELDS[code]) return true;
  return GENERATED_BOSS_ABILITIES[code]?.staged ?? true;
}

// Helper: get field def by key from a list
export function findField(fields: AbilityFieldDef[], key: string): AbilityFieldDef | undefined {
  return fields.find((f) => f.key === key);
}

// Helper: get all known field keys for an ability (to identify custom/unknown fields)
export function getKnownFieldKeys(code: string, staged: boolean): Set<string> {
  const fields = staged ? getStageFields(code) : getFlatFields(code);
  const keys = new Set(fields.map((f) => f.key));
  keys.add("code");
  if (staged) keys.add("stages");
  return keys;
}
