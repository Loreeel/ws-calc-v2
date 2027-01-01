import type { Talent } from "../../../types";
import { by } from "../_by";
import { ALL_MONSTERS } from "../_legion-talents";

/* Пассивные навыки и ключевые таланты Некроманта: числа — навыки skills.csd и ранги узлов дерева (trees.json). */
export const WS_NECROMANCER_TALENTS: Talent[] = [
  {
    id: "necromancer_dark_power", name: "Тёмная сила", category: "skills", maxLevel: 4, defaultLevel: 4,
    description: "Навык постоянного действия (188): физическая и магическая сила персонажа и группы +9 / 12 / 15 / 18%.",
    effect: { type: "bothPowerPercent", valueByLevel: by([9, 12, 15, 18]) },
  },
  {
    id: "necromancer_pestilence", name: "Мор", category: "talents_main", maxLevel: 1,
    description: "«Заражение» бьёт и при наложении; урон навыка меньше на 25%.",
    note: "Показан урон одного из двух ударов.",
    effect: { type: "skillDamagePercent", skills: ["necromancer_infection"], valueByLevel: by([-25]) },
  },
  {
    id: "necromancer_unleashed_power", name: "Освобождённая сила", category: "talents_main", maxLevel: 1,
    description: "Магическая сила +1.5% каждые 2 сек., до 15%; через 6 сек. после максимума — снова с начала.",
    effect: { type: "statPercent", stat: "magicPower", valueByLevel: by([1.5]), maxStacks: 10, stackLabel: "Нарастаний" },
  },
  {
    id: "necromancer_undead_wrath", name: "Гнев нежити", category: "talents_main", maxLevel: 1,
    description: "По цели под «Смертельным взглядом» скелеты бьют на 20% сильнее и с шансом 15% игнорируют защиту.",
    effect: { type: "skillDamagePercent", skills: ["necromancer_dead_soldier"], valueByLevel: by([20]), toggle: "Эффект на цели" },
  },
  {
    id: "necromancer_bonds_of_damned", name: "Узы проклятых", category: "talents_main", maxLevel: 1,
    description: "Урон и лечение персонажа и группы +8% с шансом, равным «Критическому удару» персонажа.",
    effect: { type: "finalSkillDamagePercent", valueByLevel: by([8]), toggle: "Сработало на этом ударе", toggleOff: true },
  },
  {
    id: "necromancer_ruthless_extermination", name: "Безжалостное истребление", category: "talents_main", maxLevel: 1,
    description: "Монстры в радиусе 5 ярдов получают на 15% больше критического урона.",
    effect: { type: "targetTypeCritDamagePercent", targetTypes: ALL_MONSTERS, valueByLevel: by([15]), toggle: "Эффект на цели" },
  },
];
