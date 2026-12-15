import type { Talent } from "../../../types";

/*
 * Таланты Рейнджера. Схема effect.type — см. комментарий в data/talents.js.
 */

export const WS_RANGER_TALENTS: Talent[] = [
  {
    id: "ranger_powerful_shot_plus_adventurers_guild",
    name: "Гильдия Авантюристов: Мощный выстрел +",
    category: "talents_minor",
    maxLevel: 2,
    description: "Увеличивает множитель от % ДД у «Мощного выстрела» на 3% / 6% (по уровням 1-2).",
    effect: { type: "skillPowerScalingBonus", skills: ["ranger_powerful_shot"], baseValue: 3, valuePerLevel: 3 }
  },
  {
    id: "ranger_powerful_shot_plus_assassins_guild",
    name: "Гильдия Ассасинов: Мощный выстрел +",
    category: "talents_minor",
    maxLevel: 2,
    description: "Увеличивает множитель от % ДД у «Мощного выстрела» на 3% / 6% (по уровням 1-2).",
    effect: { type: "skillPowerScalingBonus", skills: ["ranger_powerful_shot"], baseValue: 3, valuePerLevel: 3 }
  },
  {
    id: "ranger_powerful_shot_plus_massive_barrage",
    name: "Массивный обстрел: Мощный выстрел +",
    category: "talents_minor",
    maxLevel: 3,
    description: "Увеличивает множитель от % ДД у «Мощного выстрела» на 2% / 4% / 6% (по уровням 1-3).",
    effect: { type: "skillPowerScalingBonus", skills: ["ranger_powerful_shot"], baseValue: 2, valuePerLevel: 2 }
  },
  {
    id: "ranger_arrow_rain_plus_adventurers_guild",
    name: "Гильдия Авантюристов: Град стрел +",
    category: "talents_minor",
    maxLevel: 1,
    description: "Увеличивает множитель от % ДД у «Града стрел» на 9%.",
    effect: { type: "skillPowerScalingBonus", skills: ["ranger_arrow_rain"], valuePerLevel: 9 }
  },
  {
    id: "ranger_arrow_rain_plus_massive_barrage",
    name: "Массивный обстрел: Град стрел +",
    category: "talents_minor",
    maxLevel: 1,
    description: "Увеличивает множитель от % ДД у «Града стрел» на 9%.",
    effect: { type: "skillPowerScalingBonus", skills: ["ranger_arrow_rain"], valuePerLevel: 9 }
  },
  {
    id: "ranger_vengeful_shot_plus_assassins_guild",
    name: "Гильдия Ассасинов: Мстительный выстрел +",
    category: "talents_minor",
    maxLevel: 2,
    description: "Увеличивает множитель от % ДД периодического урона «Мстительного выстрела» на 1.5% / 3% (по уровням 1-2).",
    note: "13.7.2: в игре теперь «сила эффекта от физической силы» (в тексте игры — «Горение», у навыка это «Кровотечение»). Числа — из записи до обновления.",
    effect: { type: "skillPowerScalingBonus", skills: ["ranger_vengeful_shot"], part: "secondary", baseValue: 1.5, valuePerLevel: 1.5 }
  },
  {
    id: "ranger_vengeful_shot_plus_massive_barrage",
    name: "Массивный обстрел: Мстительный выстрел +",
    category: "talents_minor",
    maxLevel: 3,
    description: "Увеличивает множитель от % ДД «Мстительного выстрела» (удара и кровотечения) на 1% / 2% / 3% (по уровням 1-3).",
    note: "13.7.2: прежде усиливал только кровотечение, теперь в игре — «прирост силы навыка». Числа — из записи до обновления.",
    effect: { type: "skillPowerScalingBonus", skills: ["ranger_vengeful_shot"], baseValue: 1, valuePerLevel: 1 }
  },
  {
    id: "ranger_aimed_shooting",
    name: "Прицельная стрельба",
    category: "skills",
    maxLevel: 4,
    defaultLevel: 4,
    description: "Навык постоянного действия (126): физическая сила +8 / 12 / 16 / 20%, «Точность» +5 / 7 / 9 / 12%.",
    effect: { type: "statPercent", stat: "physPower", valueByLevel: { 1: 8, 2: 12, 3: 16, 4: 20 } },
    extraEffects: [{ type: "statPercent", stat: "accuracy", valueByLevel: { 1: 5, 2: 7, 3: 9, 4: 12 } }]
  },
  {
    id: "ranger_piercing_wrath",
    name: "Пронзающий гнев",
    category: "skills",
    maxLevel: 4,
    description: "Эффект на 25 сек. (387): после каждого крита — «Обузданная ярость», сила крит. урона +2 / 4 / 6 / 8% за эффект, до 4 эффектов: 8 / 16 / 24 / 32%.",
    note: "Прежде — один эффект, набранный полностью; теперь число эффектов выставляется (по умолчанию 4).",
    effect: { type: "allSkillsCritDamagePercent", valueByLevel: { 1: 2, 2: 4, 3: 6, 4: 8 }, maxStacks: 4, stackLabel: "Эффектов «Обузданная ярость»" }
  }
];
