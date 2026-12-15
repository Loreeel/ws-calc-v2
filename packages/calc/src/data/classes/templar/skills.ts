import type { Skill, TargetDebuffInfo } from "../../../types";

/*
 * Навыки Храмовника. Числа — из архива игры (skills.csd; ../ws-dd-counter, архив 2026-12-01).
 *
 *  - «Порицание» (594): %3 ед. + %1 маг. силы (30…130 ед., 130…200%).
 *  - «Вихрь покаяния» (595): «урон в размере суммы %9 ед. и %1 от физической силы и %9 ед. и %8 от магической силы» —
 *    сумма обеих частей (прежде бралась большая), фиксированный %9 (30…120) по тексту входит дважды: 60…240.
 *    В игре не сверено.
 *  - «Частица жизни» (624): %1 физ. (135…180%) или %3 маг. (110…155%) по преобладающей; призванный монстр бьёт
 *    раз в 2.5 сек. магическим уроном %6 ед. + %4 маг. силы (80…155 ед., 85…140%).
 *  - «Учения Харада» (604): при оглушении противника — %2 физ. (55…100%) или %8 маг. (45…80%) по преобладающей.
 *  - «Запрещённый приём» (608) %1 (190…280%), «Натиск» (626) %1 (145…190%).
 * «Солнечное клеймо» — без прямого урона (дебафф + лечение по автоатаке).
 */

export const WS_TEMPLAR_SKILLS: Skill[] = [
  {
    id: "templar_censure", name: "Порицание", type: "magic", maxLevel: 5, damageDelivery: "instant",
    note: "Архив игры 13.7.2 (594): со щитом даёт эффект на 12 сек. — следующая автоатака наносит доп. физический урон %5 ед. + %6 физ. силы.",
    damageFormula: {
      baseByLevel: { 1: 30, 2: 55, 3: 80, 4: 105, 5: 130 },
      percentByLevel: { 1: 130, 2: 145, 3: 160, 4: 180, 5: 200 },
      secondary: {
        label: "Следующая автоатака (со щитом)",
        type: "physical",
        baseByLevel: { 1: 30, 2: 55, 3: 80, 4: 105, 5: 130 },
        percentByLevel: { 1: 120, 2: 125, 3: 130, 4: 140, 5: 150 }
      }
    }
  },
  {
    id: "templar_whirlwind_of_repentance", name: "Вихрь покаяния", type: "physical", maxLevel: 5, damageDelivery: "instant",
    note: "Урон — сумма от физической и магической силы; фиксированная часть по описанию входит дважды (не сверено в игре).",
    damageFormula: {
      baseByLevel: { 1: 60, 2: 100, 3: 140, 4: 190, 5: 240 },
      hybridPercentByLevel: {
        combine: "sum",
        physical: { 1: 115, 2: 125, 3: 140, 4: 155, 5: 175 },
        magic: { 1: 125, 2: 135, 3: 145, 4: 160, 5: 180 }
      }
    }
  },
  {
    id: "templar_forbidden_technique", name: "Запрещённый приём", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "baseByLevel не подтверждён — принят за 0.",
    damageFormula: {
      baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0 },
      percentByLevel: { 1: 190, 2: 210, 3: 240, 4: 280 }
    }
  },
  {
    id: "templar_life_particle", name: "Частица жизни", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "Удар — по преобладающей силе. Монстр живёт 13/16/23/28 сек. и бьёт раз в 2.5 сек.",
    damageFormula: {
      baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0 },
      hybridPercentByLevel: {
        combine: "max",
        physical: { 1: 135, 2: 145, 3: 160, 4: 180 },
        magic: { 1: 110, 2: 120, 3: 135, 4: 155 }
      },
      secondary: {
        label: "Монстр: автоатака (маг., раз в 2.5 сек.)",
        type: "magic",
        baseByLevel: { 1: 80, 2: 100, 3: 125, 4: 155 },
        percentByLevel: { 1: 85, 2: 100, 3: 120, 4: 140 }
      }
    }
  },
  {
    id: "templar_onslaught", name: "Натиск", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "baseByLevel не подтверждён — принят за 0.",
    damageFormula: {
      baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0 },
      percentByLevel: { 1: 145, 2: 155, 3: 170, 4: 190 }
    },
    debuff: { targetStat: "movementSpeed", valueRange: "-15..-30%", note: "Снижение скорости движения цели по уровням 1-4, 5-8 сек — не реализовано." }
  },
  {
    id: "templar_haradan_teachings", name: "Учения Харада", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "Срабатывает по условию (при оглушении). Урон засчитывается как физический (условно — большее из физ./маг. вклада). baseByLevel не подтверждён — принят за 0.",
    damageFormula: {
      baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0 },
      hybridPercentByLevel: {
        combine: "max",
        physical: { 1: 55, 2: 65, 3: 80, 4: 100 },
        magic: { 1: 45, 2: 55, 3: 65, 4: 80 }
      }
    }
  },
  {
    id: "templar_solar_brand", name: "Солнечное клеймо", type: "magic", maxLevel: 4, damageDelivery: "instant",
    note: "Архив игры 13.7.2 (625): зона на 12 / 14 / 17 / 20 сек. (до 3 зон) взрывается, когда в неё попадает противник: %4 маг. силы всем в области и «Стигмация» на 6 сек. (лечение — в «Лечении и щитах»).",
    damageFormula: {
      baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0 },
      percentByLevel: { 1: 95, 2: 110, 3: 130, 4: 160 }
    }
  }
];

/*
 * Ослабления цели БЕЗ собственного урона — хранятся как данные для будущей реализации
 * в настройках свойств цели (data/targets.js). Ни на что не влияют.
 */
export const WS_TEMPLAR_TARGET_DEBUFFS: TargetDebuffInfo[] = [
  { id: "templar_healing_mantra_slow", name: "Мантра исцеления", note: "Снижение скорости движения цели -50/35/25/15% по уровням 1-4 — не реализовано." },
  { id: "templar_reverse_current_stun", name: "Обратный поток", note: "Оглушение цели 1/1.2/1.4/1.6/1.8 сек по уровням 1-5 — не реализовано." },
  { id: "templar_touch_of_truth", name: "Касание истины", note: "Блокирует использование навыков цели на 4-7 сек — не реализовано." }
];
