import type { Talent } from "../../types";

const ALL_MONSTERS = ["normal", "regular", "strong", "elite", "boss"];

/** «Заклятый враг»: +10% урона по монстрам, меньше на 1% за каждого монстра в бою, не ниже 4% */
export const swornEnemy = (id: string): Talent => ({
  id,
  name: "Заклятый враг",
  category: "talents_main",
  maxLevel: 1,
  description: "Урон по монстрам +10%; меньше на 1% за каждого монстра, с которым персонаж в бою, но не ниже 4%.",
  note: "Считается, что при одном монстре бонус уже 9%: описание не уточняет, входит ли в счёт сама цель.",
  effect: {
    type: "targetTypeDamagePercent",
    targetTypes: ALL_MONSTERS,
    valueByLevel: { 1: 10 },
    maxStacks: 6,
    defaultStacks: 1,
    stackLabel: "Монстров в бою",
    stackValues: { 1: 9, 2: 8, 3: 7, 4: 6, 5: 5, 6: 4 },
  },
});

export { ALL_MONSTERS };
