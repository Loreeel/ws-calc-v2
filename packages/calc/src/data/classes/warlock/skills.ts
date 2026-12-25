import type { Skill } from "../../../types";
import { by, noBase, same } from "../_by";

/*
 * Навыки Чернокнижника: %N навыка из архива игры (skills.csd), id — в data/game-ids.ts. Урон «Стрелы мрака», «Теневой
 * сферы» и «Порчи» растёт от максимальной энергии по формуле, которой нет ни в описании, ни в клиенте: прибавка
 * вводится вручную (manualBonus).
 */
const ENERGY = { label: "Прибавка от энергии, %", hint: "Урон растёт от максимальной энергии; формулы в игре нет. Сравните урон в игре с расчётом при 0% и впишите разницу" };

export const WS_WARLOCK_SKILLS: Skill[] = [
  {
    id: "warlock_dark_arrow", name: "Стрела мрака", type: "magic", maxLevel: 5, damageDelivery: "instant",
    damageFormula: { baseByLevel: by([30, 55, 80, 105, 130]), percentByLevel: by([110, 115, 120, 125, 130]), manualBonus: ENERGY },
  },
  {
    id: "warlock_life_drain", name: "Вытягивание жизни", type: "magic", maxLevel: 5, damageDelivery: "periodic",
    note: "Каждые 2 сек. 8 сек. — 4 тика; лечит на 65 / 75 / 85 / 100 / 115% нанесённого урона.",
    damageFormula: { label: "Тик", baseByLevel: noBase(5), percentByLevel: by([40, 45, 50, 57, 65]) },
  },
  {
    id: "warlock_dark_puddle", name: "Лужа мрака", type: "magic", maxLevel: 5, damageDelivery: "periodic",
    note: "Каждую секунду 5 сек. в зоне и ещё 5 сек. после выхода. С «Кислотной поступью» урон растёт от энергии — впишите прибавку.",
    damageFormula: { label: "Тик", baseByLevel: noBase(5), percentByLevel: by([15, 20, 25, 30, 35]), manualBonus: ENERGY },
  },
  {
    id: "warlock_shadow_sphere", name: "Теневая сфера", type: "magic", maxLevel: 4, damageDelivery: "instant",
    damageFormula: { baseByLevel: noBase(4), percentByLevel: by([125, 150, 175, 210]), manualBonus: ENERGY },
  },
  {
    id: "warlock_corruption", name: "Порча", type: "magic", maxLevel: 4, damageDelivery: "periodic",
    note: "Каждые 1.5 сек. 6 сек. — 4 тика.",
    damageFormula: { label: "Тик", baseByLevel: noBase(4), percentByLevel: by([70, 75, 85, 100]), manualBonus: ENERGY },
  },
  {
    id: "warlock_hellfire", name: "Пламя преисподней (талант)", type: "magic", maxLevel: 1, damageDelivery: "periodic", fromTalent: true, noRelics: true,
    note: "Талант: «Зона слабости» наносит 60% магической силы каждые 2 сек.",
    damageFormula: { label: "Тик", baseByLevel: noBase(1), percentByLevel: same(1, 60) },
  },
];
