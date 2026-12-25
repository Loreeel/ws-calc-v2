import type { Skill } from "../../../types";
import { by, noBase, same } from "../_by";

/*
 * Навыки Варвара: %N навыка из архива игры (skills.csd), id — в data/game-ids.ts. В formulas: baseByLevel — «ед.»,
 * percentByLevel — % от физической силы. Кровотечения и урон по площади — за один удар или тик по одной цели.
 */
export const WS_BARBARIAN_SKILLS: Skill[] = [
  {
    id: "barbarian_power_strike", name: "Сильный удар", type: "physical", maxLevel: 5, damageDelivery: "instant",
    damageFormula: { baseByLevel: by([25, 50, 70, 95, 120]), percentByLevel: by([135, 140, 150, 160, 175]) },
  },
  {
    id: "barbarian_chop", name: "Рубящий удар", type: "physical", maxLevel: 5, damageDelivery: "periodic",
    note: "Мгновенного урона нет: «Кровотечение» каждые 3 сек. 12 сек. — 4 тика. Показан один тик.",
    damageFormula: { label: "Тик кровотечения", baseByLevel: noBase(5), percentByLevel: by([20, 25, 30, 35, 40]) },
  },
  {
    id: "barbarian_charge", name: "Рывок", type: "physical", maxLevel: 5, damageDelivery: "instant",
    damageFormula: { baseByLevel: noBase(5), percentByLevel: by([90, 95, 105, 115, 130]) },
  },
  {
    id: "barbarian_shield_strike", name: "Удар щитом", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "Нужен щит.",
    damageFormula: { baseByLevel: noBase(4), percentByLevel: by([150, 160, 180, 200]) },
  },
  {
    id: "barbarian_crush", name: "Сокрушение", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "По цели с «Кровотечением» урон больше на 20 / 25 / 35 / 50%, и все в радиусе 1 ярда получают второй урон.",
    damageFormula: {
      baseByLevel: noBase(4),
      percentByLevel: by([120, 125, 135, 150]),
      conditional: { label: "Цель с «Кровотечением»", percentByLevel: by([20, 25, 35, 50]) },
      secondary: { label: "Противники рядом (цель с «Кровотечением»)", baseByLevel: noBase(4), percentByLevel: by([80, 90, 105, 125]) },
    },
  },
  {
    id: "barbarian_fierce_shout", name: "Яростный крик", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "«Кровотечение» каждые 2 сек. 8 сек. — 4 тика.",
    damageFormula: {
      baseByLevel: noBase(4),
      percentByLevel: by([80, 95, 115, 140]),
      secondary: { label: "Тик кровотечения", delivery: "periodic", baseByLevel: noBase(4), percentByLevel: by([40, 48, 58, 70]) },
    },
  },
  {
    id: "barbarian_bloodshed", name: "Кровопролитие (талант)", type: "physical", maxLevel: 1, damageDelivery: "periodic", fromTalent: true, noRelics: true,
    note: "Талант: «Боевой клич» накладывает «Кровотечение» на 9 сек. — 45% физической силы каждые 3 сек. (3 тика).",
    damageFormula: { label: "Тик кровотечения", baseByLevel: noBase(1), percentByLevel: same(1, 45) },
  },
  {
    id: "barbarian_bloodletting", name: "Кровопускание (талант)", type: "physical", maxLevel: 1, damageDelivery: "periodic", fromTalent: true, noRelics: true,
    note: "Талант: автоатаки и мгновенные навыки с шансом 25% накладывают «Кровотечение» на 8 сек. — 20% физической силы каждые 2 сек., до 4 эффектов на цели.",
    damageFormula: { label: "Тик кровотечения", baseByLevel: noBase(1), percentByLevel: same(1, 20), stacks: { label: "Эффектов на цели", maxByLevel: same(1, 4), defaultStacks: 1 } },
  },
  {
    id: "barbarian_spiked_armor", name: "Шипованный доспех (талант)", type: "physical", maxLevel: 1, damageDelivery: "periodic", fromTalent: true, noRelics: true,
    note: "Талант гильдий: при получении урона с шансом 25% (мгновенный) или 15% (периодический) «Кровотечение» на 8 сек. — 20% физической силы каждые 2 сек. На одного противника не чаще раза в 4 сек.",
    damageFormula: { label: "Тик кровотечения", baseByLevel: noBase(1), percentByLevel: same(1, 20) },
  },
];
