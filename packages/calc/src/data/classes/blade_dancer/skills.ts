import type { Skill, TargetDebuffInfo } from "../../../types";

/*
 * Навыки Разящего клинка. Числа — из архива игры (skills.csd; ../ws-dd-counter, архив 2026-12-01).
 *
 *  - «Молниеносный удар» (13): %1 ед. + %3 физ. силы (20…100 ед., 140…160%) — фиксированный урон прежде был 0.
 *  - «Лезвие вихря» (213): %3 (90…120%) всем рядом; по целям под «Кровотечением» урон больше на %2 (15…40%) —
 *    отметка у навыка.
 *  - «Подрезать сухожилие» (14): «Кровотечение» %5 (40…60%) каждые %7 = 2 сек. на %6 = 6 сек. (3 тика).
 *  - «Звуковой удар» (114): «Кровотечение» %3 (35…55%) каждые %2 = 3 сек. на %1 = 12 сек. (4 тика) цели и всем рядом.
 *  - «Ураган ударов» (191): серия из %1 = 3/3/4/5 атак по %2 (40/40/45/45%).
 *  - «Контратака» (127): %2 (25…50%) при получении мгновенного урона.
 */

export const WS_BLADE_DANCER_SKILLS: Skill[] = [
  {
    id: "bd_lightning_strike", name: "Молниеносный удар", type: "physical", maxLevel: 5, damageDelivery: "instant",
    damageFormula: {
      baseByLevel: { 1: 20, 2: 40, 3: 60, 4: 80, 5: 100 },
      percentByLevel: { 1: 140, 2: 145, 3: 150, 4: 155, 5: 160 }
    }
  },
  {
    id: "bd_whirlwind_blade", name: "Лезвие вихря", type: "physical", maxLevel: 5, damageDelivery: "instant",
    note: "Всем противникам рядом с персонажем.",
    damageFormula: {
      baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      percentByLevel: { 1: 90, 2: 95, 3: 100, 4: 110, 5: 120 },
      conditional: { label: "Цель под «Кровотечением»", percentByLevel: { 1: 15, 2: 20, 3: 25, 4: 30, 5: 40 } }
    }
  },
  {
    id: "bd_hamstring", name: "Подрезать сухожилие", type: "physical", maxLevel: 5, damageDelivery: "periodic",
    note: "Урон — «Кровотечение»: тик раз в 2 сек., 3 тика за 6 сек.; показан один тик. Мгновенного удара нет.",
    damageFormula: {
      baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
      percentByLevel: { 1: 40, 2: 45, 3: 50, 4: 55, 5: 60 }
    },
    debuff: { targetStat: "attackSpeed", valueRange: "не указано", note: "Также накладывает кровотечение как контроль — детали см. Ошеломление/др. эффекты класса." }
  },
  {
    id: "bd_sonic_strike", name: "Звуковой удар", type: "physical", maxLevel: 4, damageDelivery: "periodic",
    note: "Урон — «Кровотечение» цели и всем рядом: тик раз в 3 сек., 4 тика за 12 сек.; показан один тик.",
    damageFormula: {
      baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0 },
      percentByLevel: { 1: 35, 2: 40, 3: 45, 4: 55 }
    },
    debuff: { targetStat: "evasion", valueRange: "-10..-25%", note: "«Притупление» — снижение уклонения цели (10-25% по уровням 1-4) — не реализовано, будет добавлено в настройки цели." }
  },
  {
    id: "bd_storm_of_strikes", name: "Ураган ударов", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "Серия из 3 / 3 / 4 / 5 атак (по уровням); показан урон одной атаки.",
    damageFormula: {
      baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0 },
      percentByLevel: { 1: 40, 2: 40, 3: 45, 4: 45 }
    },
    debuff: { targetStat: "movementSpeed", valueRange: "-10..-25%", note: "«Замедление» — снижение скорости движения цели (10-25% по уровням 1-4) — не реализовано, будет добавлено в настройки цели." }
  },
  {
    id: "bd_counterattack", name: "Контратака", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "Срабатывает при получении мгновенного урона: с шансом параметра «Парирование» или всегда при парировании.",
    damageFormula: {
      baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0 },
      percentByLevel: { 1: 25, 2: 32, 3: 40, 4: 50 }
    }
  }
];

/*
 * Ослабление цели БЕЗ отдельного урона (только контроль/дебаф-статы) — хранится как
 * данные для будущей реализации в настройках свойств цели (data/targets.js).
 */
export const WS_BLADE_DANCER_TARGET_DEBUFFS: TargetDebuffInfo[] = [
  { id: "bd_stun_debuff", name: "Ошеломление", note: "Снижение физ./маг. силы цели (20-50% по уровням 1-5) + снижение скорости атаки (12-35%) — не реализовано." }
];
