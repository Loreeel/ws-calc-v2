import type { Talent } from "../../../types";

/*
 * Таланты Искателя. Схема effect.type — см. комментарий в data/talents.js.
 *
 * Пассивные навыки (category "skills", уровень — уровень навыка; при переносе из ddmeter — из билда навыков,
 * game-ids.ts TALENT_GAME_SKILL_IDS). Числа по уровням — из архива игры (skills.csd):
 *  - «Внутренняя ярость» (240): +%2 = 1% физ. силы за каждые %1 = 6 / 5.5 / 4.5 / 3.5% потерянного здоровья.
 *  - «Ожесточение» (211): физ. сила +%4 = 8/10/13/16/20% с двуручным оружием или «Сила атаки» +%1 =
 *    6.5/7.5/9/10.5/12.5% за каждый кинжал (в калькуляторе — за два кинжала). Окно характеристик игры эффекты
 *    пассивных навыков не показывает (у Мага «Сила навыков» в окне — ровно экипировка, без «Глаза дракона»),
 *    поэтому при переносе из ddmeter они не задваиваются.
 *  - «Солнечная мощь» (221): «Сила критического урона» +%2 = 8/13/17/20%; «Критический удар» +%1 = 5/7/9/12%
 *    (шанса крита в расчёте нет).
 *  - «Воодушевление» (210): пробивная способность, скорость атаки (кинжалы), перезарядка (двуручное) — на урон
 *    навыка в калькуляторе не влияют.
 *
 * «Внутренняя ярость» — особый эффект "missingHpStackStatPercent": бонус зависит от ввода «% потерянного HP» на
 * вкладке талантов. Стак засчитывается только за полностью пройденный порог (js/formulas.js:getMissingHpStacks):
 * на 4 ур. 3.49% — 0 стаков, 70% — 19 (подтверждено).
 * «Одурманивающая боль» фиксирует потерянное здоровье на 70% (forcesMissingHpFor).
 *
 * Узлы дерева «Путь искателя» (id 21), ветки с ряда 20: столбцы 0–2 «Стальной смерч», 3–5 «Беспощадность»,
 * 6–8 «Праведная ярость» (apps/web/src/data/game/index.ts, CLASS_NODES). Чисел рангов у талантов Искателя в архиве
 * нет — сервер присылает их только своему персонажу (пакет 255). Без чисел остаются: «Ожесточение +» к «Силе атаки»,
 * «Солнечная мощь +», «Опасный удар +» и «Дробящий удар +» Беспощадности, «Внутренняя ярость +» Праведной ярости,
 * «Кровавое буйство», «Алый клинок», «Омовение кровью», «Рассекающий сталь», «Боевой потенциал».
 */

export const WS_SEEKER_TALENTS: Talent[] = [
  {
    id: "seeker_inner_rage",
    name: "Внутренняя ярость",
    category: "skills",
    maxLevel: 4,
    defaultLevel: 4,
    description: "Даёт {percent}% физ. силы за каждый стак потерянного здоровья. Порог HP% на 1 стак зависит от уровня: 6% (ур.1) / 5.5% (ур.2) / 4.5% (ур.3) / 3.5% (ур.4).",
    effect: {
      type: "missingHpStackStatPercent",
      stat: "physPower",
      percentPerStack: 1,
      stackHpStepByLevel: { 1: 6, 2: 5.5, 3: 4.5, 4: 3.5 }
    }
  },
  {
    id: "seeker_inner_rage_plus",
    name: "Стальной смерч: Внутренняя ярость +",
    maxLevel: 1,
    branch: "seeker_steel_whirlwind",
    subTalentOf: "seeker_inner_rage",
    description: "Усиливает «Внутреннюю ярость» на 10%: 1.1% физ. силы за стак вместо 1%.",
    effect: { type: "missingHpStackBonusPercent", bonusPerStack: 0.1 }
  },
  {
    id: "seeker_debilitating_pain",
    name: "Одурманивающая боль",
    maxLevel: 1,
    description: "Бонус «Внутренней ярости» больше не зависит от реального потерянного HP — всегда считается так, будто здоровья осталось 30% (потеряно 70%, это 19 стаков на 4 уровне).",
    forcesMissingHpFor: "seeker_inner_rage",
    forcedMissingHpValue: 70,
    effect: null
  },
  {
    id: "seeker_hardening_2h_skill",
    name: "Ожесточение: двуручное оружие",
    category: "skills",
    maxLevel: 5,
    defaultLevel: 5,
    branch: "weapon_2h",
    exclusiveGroup: "seeker_hardening",
    description: "Навык постоянного действия: физическая сила +8 / 10 / 13 / 16 / 20% с двуручным оружием.",
    effect: { type: "statPercent", stat: "physPower", valueByLevel: { 1: 8, 2: 10, 3: 13, 4: 16, 5: 20 } }
  },
  {
    id: "seeker_hardening_daggers_skill",
    name: "Ожесточение: кинжалы",
    category: "skills",
    maxLevel: 5,
    defaultLevel: 5,
    branch: "weapon_daggers",
    exclusiveGroup: "seeker_hardening",
    description: "Навык постоянного действия: «Сила атаки» +6.5 / 7.5 / 9 / 10.5 / 12.5% за каждый кинжал — здесь за два (13 / 15 / 18 / 21 / 25%).",
    effect: { type: "statPercent", stat: "autoAttackPower", valueByLevel: { 1: 13, 2: 15, 3: 18, 4: 21, 5: 25 } }
  },
  {
    id: "seeker_hardening_plus",
    name: "Беспощадность: Ожесточение +",
    maxLevel: 1,
    branch: "seeker_ruthlessness",
    description: "Усиливает прибавку физической силы от «Ожесточения» (двуручное оружие) на 10%: 20% → 22% на 5 уровне.",
    note: "10% — по прежнему калькулятору, где «Ожесточение» с двуручным давало 22% (= 20% навыка × 1.1). В архиве игры числа таланта нет.",
    effect: { type: "talentEffectPercent", talent: "seeker_hardening_2h_skill", valuePerLevel: 10 }
  },
  {
    id: "seeker_solar_might",
    name: "Солнечная мощь",
    category: "skills",
    maxLevel: 4,
    description: "Навык постоянного действия: «Сила критического урона» +8 / 13 / 17 / 20%, «Критический удар» +5 / 7 / 9 / 12% (шанс крита в расчёте урона не участвует, виден в «Параметрах»).",
    effect: { type: "allSkillsCritDamagePercent", valueByLevel: { 1: 8, 2: 13, 3: 17, 4: 20 } },
    extraEffects: [{ type: "statPercent", stat: "crit", valueByLevel: { 1: 5, 2: 7, 3: 9, 4: 12 } }]
  },
  {
    id: "seeker_dangerous_strike_plus_minor",
    name: "Опасный удар +",
    category: "talents_minor",
    maxLevel: 3,
    description: "Увеличивает множитель от % ДД у кровотечения «Опасного удара» на 1% / 2% / 3% (по уровням 1-3).",
    effect: { type: "skillPowerScalingBonus", skills: ["seeker_dangerous_strike"], part: "secondary", baseValue: 1, valuePerLevel: 1 }
  },
  {
    id: "seeker_dangerous_strike_crit_adventurers_guild",
    name: "Гильдия Авантюристов: Опасный удар +",
    category: "talents_minor",
    maxLevel: 2,
    description: "Увеличивает силу кровотечения «Опасного удара» от физической силы персонажа (прирост % от ДД периодического урона).",
    note: "13.7.2: прежде — усиление кровотечения с шансом крита на 1% / 2%. Число нового эффекта приходит с талантом и пока не записано — в расчёте не учитывается.",
    effect: null
  },
  {
    id: "seeker_slash_plus_righteous_fury",
    name: "Праведная ярость: Рассекание +",
    category: "talents_minor",
    maxLevel: 3,
    branch: "seeker_righteous_fury",
    description: "Увеличивает множитель от % ДД мгновенного урона «Рассекания» (не кровотечения) на 3% / 6% / 9% (по уровням 1-3).",
    effect: { type: "skillPowerScalingBonus", skills: ["seeker_slash"], part: "primary", baseValue: 3, valuePerLevel: 3 }
  },
  {
    id: "seeker_slash_plus_guild",
    name: "Гильдия: Рассекание +",
    category: "talents_minor",
    maxLevel: 2,
    description: "Увеличивает множитель от % ДД мгновенного урона «Рассекания» (не кровотечения) на 4.5% / 9% (по уровням 1-2).",
    effect: { type: "skillPowerScalingBonus", skills: ["seeker_slash"], part: "primary", baseValue: 4.5, valuePerLevel: 4.5 }
  },
  {
    id: "seeker_crushing_blow_plus_assassins_guild",
    name: "Гильдия Ассасинов: Дробящий удар +",
    category: "talents_minor",
    maxLevel: 2,
    description: "Увеличивает множитель от % ДД у «Дробящего удара» на 1.5% / 3% (по уровням 1-2).",
    effect: { type: "skillPowerScalingBonus", skills: ["seeker_crushing_blow"], baseValue: 1.5, valuePerLevel: 1.5 }
  },
  {
    id: "seeker_bloodlust_plus_ruthlessness",
    name: "Беспощадность: Жажда крови +",
    category: "talents_minor",
    maxLevel: 1,
    branch: "seeker_ruthlessness",
    description: "Увеличивает множитель от % ДД у «Жажды крови» на 9%.",
    effect: { type: "skillPowerScalingBonus", skills: ["seeker_bloodlust"], valuePerLevel: 9 }
  },
  {
    id: "seeker_inspiration",
    name: "Воодушевление",
    category: "skills",
    maxLevel: 5,
    description: "На 22 / 24 / 26 / 28 / 30 сек.: пробивная способность +2 / 3 / 4 / 5 / 6%; скорость атаки +2.5 / 3.5 / 4.5 / 6 / 7.5% за каждый кинжал; перезарядка навыков +15 / 22 / 28 / 32 / 40% с двуручным оружием.",
    note: "На урон навыка не влияет. Пробивная способность видна в «Параметрах»; скорость атаки и перезарядка зависят от оружия и не учитываются.",
    effect: { type: "statPercent", stat: "penetrationPower", valueByLevel: { 1: 2, 2: 3, 3: 4, 4: 5, 5: 6 }, toggle: "Эффект на персонаже" }
  }
];
