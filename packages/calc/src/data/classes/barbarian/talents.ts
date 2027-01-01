import type { Talent } from "../../../types";
import { by } from "../_by";
import { swornEnemy } from "../_legion-talents";

/* Пассивные навыки и ключевые таланты Варвара: числа — навыки skills.csd и ранги узлов дерева (trees.json). */
export const WS_BARBARIAN_TALENTS: Talent[] = [
  {
    id: "barbarian_berserk_2h", name: "Сила берсерка: двуручное оружие", category: "skills", maxLevel: 4, defaultLevel: 4,
    branch: "barbarian_weapon_2h", exclusiveGroup: "barbarian_berserk",
    description: "Навык постоянного действия (572): пробивная способность и физическая сила +7 / 10 / 15 / 20%. Входящий урон +16 / 15 / 13 / 10%, здоровье −5 / 5.5 / 6.5 / 8%.",
    effect: { type: "statPercent", stat: "physPower", valueByLevel: by([7, 10, 15, 20]) },
    extraEffects: [{ type: "statPercent", stat: "penetrationPower", valueByLevel: by([7, 10, 15, 20]) }],
  },
  {
    id: "barbarian_berserk_1h", name: "Сила берсерка: одноручное оружие", category: "skills", maxLevel: 4,
    branch: "barbarian_weapon_1h", exclusiveGroup: "barbarian_berserk",
    description: "Навык постоянного действия (572): пробивная способность и скорость атаки +7 / 10 / 15 / 20%. Входящий урон +16 / 15 / 13 / 10%, здоровье −5 / 5.5 / 6.5 / 8%.",
    effect: { type: "statPercent", stat: "penetrationPower", valueByLevel: by([7, 10, 15, 20]) },
    extraEffects: [{ type: "statPercent", stat: "attackSpeed", valueByLevel: by([7, 10, 15, 20]) }],
  },
  {
    id: "barbarian_battle_frenzy", name: "Боевое неистовство", category: "skills", maxLevel: 4,
    description: "Эффект на 12 / 14 / 16 / 20 сек. (100): точность +5 / 7 / 9 / 12%. Лечение навыка — в разделе «Лечение и щиты».",
    effect: { type: "statPercent", stat: "accuracy", valueByLevel: by([5, 7, 9, 12]), toggle: "Эффект на персонаже" },
  },
  {
    id: "barbarian_execution", name: "Казнь", category: "talents_main", maxLevel: 1,
    description: "Дополнительный урон «Сокрушения» по цели с «Кровотечением» больше на 5% за каждый эффект, но не более чем на 20%.",
    note: "При 4 эффектах «Сокрушение» всегда бьёт критически — смотрите критический урон.",
    effect: { type: "skillConditionalPercent", skills: ["barbarian_crush"], valueByLevel: by([5]), maxStacks: 4, stackLabel: "Эффектов «Кровотечение»" },
  },
  swornEnemy("barbarian_sworn_enemy"),
];
