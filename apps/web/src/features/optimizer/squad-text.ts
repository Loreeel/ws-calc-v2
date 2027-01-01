/* Подписи прибавок питомцев и отряда */
import type { Gain, GainTarget } from "@wscalc/calc";

const NAMES: Record<GainTarget, string> = {
  power: "физ. и маг. сила", physPower: "физ. сила", magicPower: "маг. сила", rageTime: "«Ярость»", crit: "крит", critDamagePower: "сила крита",
  skillPower: "сила навыков", penetrationPower: "пробивание", accuracy: "точность", attackSpeed: "скорость атаки", cooldown: "перезарядка",
  autoAttackPower: "сила атаки", rage: "ярость", piercing: "пронзающая атака", assistance: "содействие", damage: "урон",
  damageByCrit: "урон с шансом крита", critHits: "урон критов", cooldownByCrit: "короче перезарядка с шансом крита",
};

export const gainText = (gains: Gain[]) =>
  gains.map((g) => (g.target === "rageTime" ? NAMES.rageTime : `${NAMES[g.target]} +${Math.round(g.value * 10) / 10}%`)).join(", ");
