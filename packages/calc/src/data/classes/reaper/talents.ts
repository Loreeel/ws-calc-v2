import type { Talent } from "../../../types";
import { by } from "../_by";

/* Пассивные навыки и ключевые таланты Жнеца: числа — навыки skills.csd и ранги узлов дерева (trees.json). */
export const WS_REAPER_TALENTS: Talent[] = [
  {
    id: "reaper_exaltation", name: "Превознесение", category: "skills", maxLevel: 4, defaultLevel: 4,
    description: "Навык постоянного действия (767): физическая сила +8 / 12 / 16 / 20%, пробивная способность +6 / 8 / 8 / 10%.",
    effect: { type: "statPercent", stat: "physPower", valueByLevel: by([8, 12, 16, 20]) },
    extraEffects: [{ type: "statPercent", stat: "penetrationPower", valueByLevel: by([6, 8, 8, 10]) }],
  },
  {
    id: "reaper_exaltation_demon", name: "Превознесение: демоническое обличие", category: "skills", maxLevel: 4, defaultLevel: 4,
    description: "В демоническом обличии «Превознесение» увеличивает «Силу навыков» на 10 / 15 / 20 / 25%.",
    effect: { type: "statPercent", stat: "skillPower", valueByLevel: by([10, 15, 20, 25]), toggle: "Демоническое обличие", toggleOff: true },
  },
  {
    id: "reaper_annihilation_hatred", name: "Аннигиляция: ненависть", category: "skills", maxLevel: 4,
    description: "Каждая единица ненависти увеличивает критический урон «Аннигиляции» на 2 / 2.5 / 3 / 3.5% (769). В демоническом обличии считается максимум ненависти.",
    effect: { type: "skillCritDamagePercent", skills: ["reaper_annihilation"], valueByLevel: by([2, 2.5, 3, 3.5]), maxStacks: 16, defaultStacks: 10, stackLabel: "Ненависти" },
  },
  {
    id: "reaper_chaos_gifts", name: "Снисхождение хаоса", category: "skills", maxLevel: 5,
    description: "Эффект на 12–20 сек. (764): скорость атаки +7 / 9 / 11 / 13 / 15%, критический удар +5 / 8 / 11 / 13 / 15%.",
    note: "Шанс критического удара в расчёте не участвует.",
    effect: { type: "statPercent", stat: "attackSpeed", valueByLevel: by([7, 9, 11, 13, 15]), toggle: "Эффект на персонаже" },
  },
  {
    id: "reaper_tearing_malice", name: "Раздирающая злоба", category: "talents_main", maxLevel: 1,
    description: "«Снисхождение хаоса» дополнительно увеличивает силу критического урона на 20%.",
    effect: { type: "allSkillsCritDamagePercent", valueByLevel: by([20]), toggle: "«Дары хаоса» на персонаже" },
  },
  {
    id: "reaper_bloodbath", name: "Кровавая баня", category: "talents_main", maxLevel: 1,
    description: "В демоническом обличии каждый мгновенный удар сильнее предыдущего на 1.5%, до 12%.",
    effect: { type: "damageDeliveryTypePercent", deliveryType: "instant", valueByLevel: by([1.5]), maxStacks: 8, defaultStacks: 0, stackLabel: "Нарастаний" },
  },
];
