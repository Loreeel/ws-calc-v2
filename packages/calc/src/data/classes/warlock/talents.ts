import type { Talent } from "../../../types";
import { by } from "../_by";

/* Пассивные навыки и ключевые таланты Чернокнижника: числа — навыки skills.csd и ранги узлов дерева (trees.json). */
export const WS_WARLOCK_TALENTS: Talent[] = [
  {
    id: "warlock_peace_power", name: "Сила покоя", category: "skills", maxLevel: 4, defaultLevel: 4,
    description: "Навык постоянного действия (145): магическая сила +10 / 15 / 20 / 25%, критический удар +3 / 5 / 7 / 10%.",
    note: "Шанс критического удара в расчёте не участвует.",
    effect: { type: "statPercent", stat: "magicPower", valueByLevel: by([10, 15, 20, 25]) },
  },
  {
    id: "warlock_darkness_scar", name: "Рубец тьмы", category: "talents_main", maxLevel: 1,
    description: "«Гримуар» дополнительно увеличивает получаемый целью критический урон на 12%.",
    effect: { type: "allSkillsCritDamagePercent", valueByLevel: by([12]), toggle: "«Гримуар» на цели" },
  },
  {
    id: "warlock_acid_tread", name: "Кислотная поступь", category: "talents_main", maxLevel: 1,
    description: "Базовый урон «Лужи мрака» меньше на 30%, но растёт от максимальной энергии.",
    effect: { type: "skillDamagePercent", skills: ["warlock_dark_puddle"], valueByLevel: by([-30]) },
  },
];
