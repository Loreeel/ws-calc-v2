import type { Skill } from "../../../types";

/*
 * Реальные навыки Ловчего (см. схему damageFormula в data/classes/mage/skills.js).
 *
 * "Луна: автоатака" — питомец постоянного действия. Гибридная формула: физическая сила
 * питомца растёт НЕЗАВИСИМО от физ. (D%) И маг. (E%) силы персонажа одновременно, итог
 * засчитывается как физический урон автоатак (damageFormula.hybridPercentByLevel, см.
 * js/formulas.js computeSkillFormulaDamage). Бонусы skillPowerScalingBonus от талантов
 * применяются к ОБЕИМ частям (D и E) одинаково.
 *
 * "Цепная молния" — урон = БОЛЬШЕЕ из (physPower×D%, magicPower×E%), т.е. «преобладающий»
 * тип (hybridPercentByLevel.combine: "max"), а не сумма обеих частей и не два отдельных
 * удара.
 *
 * baseByLevel везде не подтверждён игроком — принят за 0.
 */

export const WS_BEASTMASTER_SKILLS: Skill[] = [
  {
    id: "beastmaster_luna_attack", name: "Луна: автоатака", type: "physical", maxLevel: 5, damageDelivery: "instant",
    note: "«Пробуждение зверя» (776): физ. сила Луны — её базовая сила (в архиве не указана) + 70…110% физ. и 35…75% маг. силы персонажа; здесь — только прибавка от персонажа. Каждая 8/8/7/6/5-я автоатака бьёт всех рядом.",
    damageFormula: {
      baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      hybridPercentByLevel: {
        physical: { 1: 70, 2: 80, 3: 90, 4: 100, 5: 110 },
        magic: { 1: 35, 2: 45, 3: 55, 4: 65, 5: 75 }
      }
    }
  },
  {
    id: "beastmaster_chain_lightning", name: "Цепная молния", type: "physical", maxLevel: 5, damageDelivery: "instant",
    note: "Урон = БОЛЬШЕЕ из (physPower×физ.%, magicPower×маг.%) — «преобладающий» тип, ОДИН удар (не два отдельных источника, в отличие от Water Force/Fiery Arrows). baseByLevel не подтверждён — принят за 0.",
    damageFormula: {
      baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      hybridPercentByLevel: {
        combine: "max",
        physical: { 1: 70, 2: 80, 3: 90, 4: 100, 5: 115 },
        magic: { 1: 120, 2: 135, 3: 150, 4: 170, 5: 190 }
      }
    },
    debuff: { targetStat: "control", valueRange: "2 / 2.5 / 3 / 3.5 / 4.5 сек", note: "Оглушение цели по уровням 1-5 — не реализовано." }
  },
  {
    id: "beastmaster_moonlight", name: "Лунный свет", type: "magic", maxLevel: 4, damageDelivery: "periodic",
    note: "Архив игры (785): «Свет луны» — %5 маг. силы каждые 2 сек.; до 3 эффектов на цели, урон — за все. baseByLevel не подтверждён — принят за 0.",
    damageFormula: {
      baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0 },
      percentByLevel: { 1: 20, 2: 25, 3: 30, 4: 40 },
      stacks: { label: "Эффектов на цели", maxByLevel: { 1: 3, 2: 3, 3: 3, 4: 3 }, defaultStacks: 1 }
    },
    debuff: { targetStat: "movementSpeed", valueRange: "-8..-30%", note: "Замедление цели по уровням 1-4 — не реализовано." }
  },
  {
    id: "beastmaster_moon_touch", name: "Лунное касание", type: "magic", maxLevel: 5, damageDelivery: "instant",
    note: "Архив игры 13.7.2 (777): %2 ед. + %1 маг. силы + %5 физ. силы. Цель 4–6 сек. получает от Луны на 7/9/11/13/15% больше урона (не учтено).",
    damageFormula: {
      baseByLevel: { 1: 50, 2: 70, 3: 90, 4: 115, 5: 140 },
      hybridPercentByLevel: {
        combine: "sum",
        physical: { 1: 120, 2: 125, 3: 130, 4: 140, 5: 150 },
        magic: { 1: 140, 2: 155, 3: 170, 4: 185, 5: 200 }
      }
    }
  },
  {
    id: "beastmaster_forest_aura", name: "Аура леса", type: "magic", maxLevel: 4, damageDelivery: "periodic",
    note: "Архив игры 13.7.2 (786): эффект на Луне (или на персонаже, если Луны нет) 8 сек. — %4 маг. силы персонажа всем рядом каждые 2 сек.; каждый следующий тик сильнее на %9 маг. силы (5 / 5.5 / 6.5 / 8%). Показан первый тик.",
    damageFormula: {
      label: "Первый тик ауры",
      baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0 },
      percentByLevel: { 1: 45, 2: 60, 3: 75, 4: 95 }
    }
  }
];
