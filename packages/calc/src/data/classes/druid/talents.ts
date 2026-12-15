import type { Talent } from "../../../types";

/*
 * Таланты Друида. Схема effect.type — см. комментарий в data/talents.js.
 *
 * category: "skills" (вкладка "Навыки"), "talents_main" (Таланты -> Основные),
 * "talents_minor" (Таланты -> Малые). Без category — попадает в "talents_main" (см.
 * дефолт в js/ui-talents.js:categoryOf).
 */

export const WS_DRUID_TALENTS: Talent[] = [
  // Стакающиеся таланты дерева (числа — пакет 255 персонажа-друида)
  {
    id: "druid_myriads_of_forest",
    name: "Мириады леса",
    category: "talents_main",
    maxLevel: 1,
    description: "Физическая и магическая сила группы +2.5% за каждые 2 действующих положительных эффекта классовых навыков персонажа на членах группы, но не больше 12.5%.",
    effect: { type: "bothPowerPercent", valueByLevel: { 1: 2.5 }, maxStacks: 5, stackLabel: "Пар положительных эффектов" }
  },
  {
    id: "druid_vegetation",
    name: "Вегетация",
    category: "golden_sands",
    maxLevel: 1,
    description: "Гильдии Альмахада: за каждые 6 применённых навыков персонажа и группы на локации — «Вегетация» на 15 сек., физическая и магическая сила +1%; повторное получение — ещё +1%, до 6%.",
    effect: { type: "bothPowerPercent", valueByLevel: { 1: 1 }, maxStacks: 6, stackLabel: "Повторов «Вегетации»" }
  },
  {
    id: "druid_forest_adept",
    name: "Адепт леса",
    category: "golden_sands",
    maxLevel: 1,
    description: "Гильдия Авантюристов: параметр «Сила критического урона» персонажа и группы на локации +1% за каждые 10% пробивной способности персонажа и членов группы.",
    effect: { type: "allSkillsCritDamagePercent", valueByLevel: { 1: 1 }, maxStacks: 30, defaultStacks: 0, stackLabel: "Пробивной способности группы, по 10%" }
  },
  {
    id: "druid_lightning_plus_minor",
    name: "Молния +",
    category: "talents_minor",
    maxLevel: 3,
    description: "Увеличивает множитель от % ДД у «Молнии» на 2% / 4% / 6% (по уровням 1-3).",
    effect: { type: "skillPowerScalingBonus", skills: ["druid_lightning"], baseValue: 2, valuePerLevel: 2 }
  },
  {
    id: "druid_lightning_plus_almahada_guild",
    name: "Гильдия Альмахада: Молния +",
    category: "talents_minor",
    maxLevel: 2,
    description: "Увеличивает множитель от % ДД у «Молнии» на 3% / 6% (по уровням 1-2).",
    effect: { type: "skillPowerScalingBonus", skills: ["druid_lightning"], baseValue: 3, valuePerLevel: 3 }
  },
  {
    id: "druid_insect_swarm_plus_minor",
    name: "Рой насекомых +",
    category: "talents_minor",
    maxLevel: 3,
    description: "Увеличивает множитель от % ДД у «Роя насекомых» на 1% / 2% / 3% (по уровням 1-3).",
    effect: { type: "skillPowerScalingBonus", skills: ["druid_insect_swarm"], baseValue: 1, valuePerLevel: 1 }
  },
  {
    id: "druid_whirlwind_plus_almahada_guild",
    name: "Гильдия Альмахада: Смерч +",
    category: "talents_minor",
    maxLevel: 2,
    description: "Увеличивает множитель от % ДД у «Смерча» на 1.5% / 3% (по уровням 1-2).",
    effect: { type: "skillPowerScalingBonus", skills: ["druid_whirlwind"], baseValue: 1.5, valuePerLevel: 1.5 }
  },
  {
    id: "druid_elemental_support_plus_minor",
    name: "Поддержка стихии +",
    category: "talents_minor",
    maxLevel: 1,
    description: "Увеличивает множитель от % ДД у «Поддержки стихии» на 5%.",
    effect: { type: "skillPowerScalingBonus", skills: ["druid_elemental_support"], valuePerLevel: 5 }
  }
];
