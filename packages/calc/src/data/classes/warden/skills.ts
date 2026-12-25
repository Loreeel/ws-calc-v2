import type { Skill } from "../../../types";

/*
 * Реальные навыки Стража (см. схему damageFormula в data/classes/mage/skills.js).
 *
 * "Мощный удар" — подтверждённый baseByLevel (не 0), как у Огненного шара Мага.
 * Остальные — baseByLevel не подтверждён, принят за 0.
 *
 * "Гнев стража" — чисто дебафф-навык (снижает "силу" цели на 20/25/30/35% по уровням),
 * без собственного урона — НЕ включён сюда, см. WS_WARDEN_TARGET_DEBUFFS в talents.js.
 */

export const WS_WARDEN_SKILLS: Skill[] = [
  {
    id: "warden_powerful_strike", name: "Мощный удар", type: "physical", maxLevel: 5, damageDelivery: "instant",
    damageFormula: {
      baseByLevel: { 1: 25, 2: 50, 3: 70, 4: 95, 5: 120 },
      percentByLevel: { 1: 135, 2: 140, 3: 150, 4: 160, 5: 175 }
    }
  },
  {
    id: "warden_powerful_lunge", name: "Мощный выпад", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "Архив игры 13.7.2 (228): основная цель — %3 физ. силы, но на 20% физ. силы меньше за каждого задетого противника (не ниже %1); противники рядом — %1. Показан урон по одной цели.",
    damageFormula: {
      baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0 },
      percentByLevel: { 1: 185, 2: 210, 3: 240, 4: 280 },
      secondary: {
        label: "Противники рядом с целью",
        baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0 },
        percentByLevel: { 1: 80, 2: 95, 3: 115, 4: 140 }
      }
    }
  },
  {
    id: "warden_shield_throw", name: "Бросок щита", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "Архив игры 13.7.2 (230): урон и оглушение — цели и всем противникам в радиусе 1 ярда (PvP до 1–2 целей, PvE до 1–3).",
    damageFormula: {
      baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0 },
      percentByLevel: { 1: 150, 2: 160, 3: 180, 4: 200 }
    }
  },
  {
    id: "warden_wrath_song", name: "Песнь гнева", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "Урон всем противникам рядом в ответ на полученный урон, не чаще раза в 2 сек.",
    damageFormula: {
      label: "Одно срабатывание",
      baseByLevel: { 1: 0, 2: 0, 3: 0, 4: 0 },
      percentByLevel: { 1: 50, 2: 58, 3: 68, 4: 80 }
    }
  },
  {
    id: "warden_combat_healing", name: "Опаление гневом: Боевое лечение", type: "physical", maxLevel: 1, damageDelivery: "instant", noRelics: true,
    note: "Ключевой талант ветки «Опаление гневом». Наносит физ. урон 3 противникам в радиусе 4 ярдов в размере 60% от восстановленного здоровья (от навыков и «Кражи здоровья»), не более 25% от макс. HP персонажа за срабатывание. По игрокам — 48% от лечения.",
    healBasedDamage: { percentOfHeal: 60, capPercentMaxHp: 25 }
  }
];
