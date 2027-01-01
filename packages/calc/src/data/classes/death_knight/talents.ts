import type { Talent } from "../../../types";
import { by } from "../_by";
import { ALL_MONSTERS } from "../_legion-talents";

/* Эффекты и ключевые таланты Рыцаря смерти: числа — навыки skills.csd и ранги узлов дерева (trees.json). */
export const WS_DEATH_KNIGHT_TALENTS: Talent[] = [
  {
    id: "death_knight_hatred_aura", name: "Аура ненависти", category: "skills", maxLevel: 4,
    description: "Эффект на 50 / 60 / 70 / 80 сек. (184): физическая и магическая сила +5 / 6 / 8 / 10%, точность +9 / 11 / 13 / 15%.",
    effect: { type: "bothPowerPercent", valueByLevel: by([5, 6, 8, 10]), toggle: "Эффект на персонаже" },
    extraEffects: [{ type: "statPercent", stat: "accuracy", valueByLevel: by([9, 11, 13, 15]) }],
  },
  {
    id: "death_knight_silence_strike", name: "Удар безмолвия", category: "skills", maxLevel: 4,
    description: "«Сила безмолвия» (134): физическая и магическая сила +5 / 15 / 20 / 25% на следующую атаку.",
    effect: { type: "bothPowerPercent", valueByLevel: by([5, 15, 20, 25]), toggle: "Следующая атака", toggleOff: true },
  },
  {
    id: "death_knight_deadly_howl", name: "Мертвецкий вой", category: "talents_main", maxLevel: 1,
    description: "«Зов смерти» увеличивает получаемый противниками критический урон на 8% на 12 сек.",
    effect: { type: "allSkillsCritDamagePercent", valueByLevel: by([8]), toggle: "Эффект на цели" },
  },
  {
    id: "death_knight_dark_baptism", name: "Крещение тьмой", category: "talents_main", maxLevel: 1,
    description: "Базовая магическая сила больше на 25% базовой физической.",
    note: "Базой считаются уровень и фиксированный урон экипировки — предположение.",
    effect: { type: "basePowerFromOther", stat: "magicPower", valueByLevel: by([25]) },
  },
  {
    id: "death_knight_screaming_harvest", name: "Вопящая жатва", category: "talents_main", maxLevel: 1,
    description: "Урон по монстрам под «Агрессией» от «Провокации» и «Зова смерти» +8%.",
    effect: { type: "targetTypeDamagePercent", targetTypes: ALL_MONSTERS, valueByLevel: by([8]), toggle: "Эффект на цели" },
  },
];
