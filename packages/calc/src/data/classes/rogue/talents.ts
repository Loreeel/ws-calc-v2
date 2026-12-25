import type { Talent } from "../../../types";
import { by } from "../_by";
import { ALL_MONSTERS } from "../_legion-talents";

/* Пассивные навыки и ключевые таланты Разбойника: числа — навыки skills.csd и ранги узлов дерева (trees.json). */
export const WS_ROGUE_TALENTS: Talent[] = [
  {
    id: "rogue_assassin_mark", name: "Метка ассасина", category: "skills", maxLevel: 5,
    description: "Эффект на цели 14 сек. (17): урон персонажа по ней +1.5 / 1.75 / 2 / 2.5 / 3% и столько же за каждый удар или раз в 1–2 сек., до 12 / 14 / 16 / 20 / 24%.",
    effect: { type: "allSkillsDamagePercent", valueByLevel: by([1.5, 1.75, 2, 2.5, 3]), maxStacks: 8, stackLabel: "Нарастаний" },
  },
  {
    id: "rogue_ruthlessness", name: "Беспощадность", category: "skills", maxLevel: 4, defaultLevel: 4,
    description: "Навык постоянного действия (190): урон +1% за каждые 6 / 5 / 4 / 3% недостающего здоровья цели.",
    effect: { type: "targetMissingHpDamagePercent", valueByLevel: by([1, 1, 1, 1]), stackHpStepByLevel: by([6, 5, 4, 3]) },
  },
  {
    id: "rogue_frenzy", name: "Взбешённость", category: "skills", maxLevel: 4, defaultLevel: 4,
    description: "Навык постоянного действия (388): сила критического урона +13 / 16 / 20 / 25%, критический удар +5 / 7 / 9 / 12%.",
    note: "Шанс критического удара в расчёте не участвует.",
    effect: { type: "allSkillsCritDamagePercent", valueByLevel: by([13, 16, 20, 25]) },
  },
  {
    id: "rogue_stealth", name: "Незаметность", category: "skills", maxLevel: 5,
    description: "В невидимости (112) физическая сила +20 / 30 / 40 / 50 / 60%: действует на первый удар из неё.",
    note: "Талант «Вуаль теней» сохраняет 25% этой прибавки на 6 сек. после выхода из невидимости — не учтено.",
    effect: { type: "statPercent", stat: "physPower", valueByLevel: by([20, 30, 40, 50, 60]), toggle: "Удар из невидимости", toggleOff: true },
  },
  {
    id: "rogue_blade_echo", name: "Эхо клинка", category: "talents_main", maxLevel: 1,
    description: "Каждая автоатака увеличивает урон следующего мгновенного навыка на 10%, до 2 эффектов.",
    effect: { type: "damageDeliveryTypePercent", deliveryType: "instant", valueByLevel: by([10]), maxStacks: 2, stackLabel: "Эффектов" },
  },
  {
    id: "rogue_technique_series", name: "Серия приёмов", category: "talents_main", maxLevel: 1,
    description: "Каждый мгновенный навык увеличивает урон следующего на 5%, до 20%; навык с полным бонусом сбрасывает его.",
    effect: { type: "damageDeliveryTypePercent", deliveryType: "instant", valueByLevel: by([5]), maxStacks: 4, stackLabel: "Навыков подряд" },
  },
  {
    id: "rogue_quick_kill", name: "Быстрое убийство", category: "talents_main", maxLevel: 1,
    description: "Критический урон по монстрам +24%; за каждый следующий крит по тому же монстру меньше на 3.2%, но не ниже 8%.",
    note: "Считается прибавкой к множителю крита, как «Сила критического урона» — в описании не уточнено.",
    effect: {
      type: "targetTypeCritDamagePercent", targetTypes: ALL_MONSTERS, valueByLevel: by([24]),
      maxStacks: 6, defaultStacks: 6, stackLabel: "Крит по цели по счёту", stackValues: by([24, 20.8, 17.6, 14.4, 11.2, 8]),
    },
  },
];
