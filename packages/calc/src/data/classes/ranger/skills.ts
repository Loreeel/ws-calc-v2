import type { Skill } from "../../../types";

/*
 * Навыки Рейнджера. Числа — из архива игры (skills.csd; ../ws-dd-counter, архив 2026-12-01).
 *
 *  - «Мощный выстрел» (36): %1 ед. + %3 (20…100 ед., 100…112%).
 *  - «Огненные стрелы» (90): выстрел %3 (35…60%) + «Горение» %6 (35…60%) каждые %7 = 2 сек. на %8 = 8 сек. (4 тика).
 *  - «Град стрел» (107): цель — %3 (135…180%), противники рядом — %1 (90…130%) ЭТОГО урона, т.е. 121.5 / 145 / 184 /
 *    234% силы (прежде было 90…130% силы).
 *  - «Удар луком» (187): %3 (115…150%).
 *  - «Мстительный выстрел» (584): %1 (70…100%) + «Кровотечение» %6 (20…50%) каждые %7 = 2 сек. на %5 = 10 сек.
 *  - «Взрывная ловушка» (104): %3 (115…170%) всем в области.
 *  - «Благословение рейнджера» (43): с шансом %1 (20…50%) атаки наносят доп. урон %3 (15…40%).
 * Числа без упоминания в описании (у «Огненных стрел» %4 = 100…200) фиксированным уроном не считаются.
 */

export const WS_RANGER_SKILLS: Skill[] = [
  {
    id: "ranger_powerful_shot", name: "Мощный выстрел", type: "physical", maxLevel: 5, damageDelivery: "instant",
    damageFormula: {
      baseByLevel: { 1: 20, 2: 40, 3: 60, 4: 80, 5: 100 },
      percentByLevel: { 1: 100, 2: 103, 3: 106, 4: 109, 5: 112 }
    }
  },
  {
    id: "ranger_fiery_arrows", name: "Огненные стрелы", type: "physical", maxLevel: 4, damageDelivery: "instant",
    damageFormula: {
      baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0 },
      percentByLevel: { 1: 35, 2: 40, 3: 50, 4: 60 },
      secondary: {
        label: "Горение (тик раз в 2 сек., 4 тика)",
        delivery: "periodic",
        baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0 },
        percentByLevel: { 1: 35, 2: 40, 3: 50, 4: 60 }
      }
    }
  },
  {
    id: "ranger_arrow_rain", name: "Град стрел", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "Противники рядом получают 90/100/115/130% урона по цели — в силе это 121.5/145/184/234%.",
    damageFormula: {
      baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0 },
      percentByLevel: { 1: 135, 2: 145, 3: 160, 4: 180 },
      secondary: {
        label: "Противники рядом с целью",
        baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0 },
        percentByLevel: { 1: 121.5, 2: 145, 3: 184, 4: 234 }
      }
    }
  },
  {
    id: "ranger_bow_strike", name: "Удар луком", type: "physical", maxLevel: 4, damageDelivery: "instant",
    damageFormula: {
      baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0 },
      percentByLevel: { 1: 115, 2: 125, 3: 135, 4: 150 }
    }
  },
  {
    id: "ranger_vengeful_shot", name: "Мстительный выстрел", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "Архив игры 13.7.2 (584): от атаки нельзя уклониться и её нельзя заблокировать; неснимаемое кровотечение получают и противники рядом (по очереди), без уменьшения урона.",
    damageFormula: {
      baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0 },
      percentByLevel: { 1: 70, 2: 80, 3: 90, 4: 100 },
      secondary: {
        label: "Кровотечение (тик раз в 2 сек., 5 тиков)",
        delivery: "periodic",
        baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0 },
        percentByLevel: { 1: 40, 2: 60, 3: 80, 4: 100 }
      }
    }
  },
  {
    id: "ranger_explosive_trap", name: "Взрывная ловушка", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "Всем противникам в области при срабатывании.",
    damageFormula: {
      baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0 },
      percentByLevel: { 1: 115, 2: 130, 3: 150, 4: 170 }
    }
  },
  {
    id: "ranger_blessing", name: "Благословение рейнджера", type: "physical", maxLevel: 5, damageDelivery: "instant", noRelics: true,
    note: "Доп. урон атак персонажа с шансом 20/28/34/40/50% на 14 сек.",
    damageFormula: {
      label: "Доп. урон (с шансом)",
      baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      percentByLevel: { 1: 15, 2: 20, 3: 25, 4: 30, 5: 40 }
    }
  }
];
