import type { Skill } from "../../../types";
import { by, noBase, same } from "../_by";

/* Навыки Шамана: %N навыка из архива игры (skills.csd), id — в data/game-ids.ts. Лечение и щиты — support.ts. */
export const WS_SHAMAN_SKILLS: Skill[] = [
  {
    id: "shaman_ball_lightning", name: "Шаровая молния", type: "magic", maxLevel: 5, damageDelivery: "instant",
    damageFormula: { baseByLevel: by([45, 70, 95, 125, 155]), percentByLevel: by([130, 135, 140, 145, 155]) },
  },
  {
    id: "shaman_earthquake", name: "Землетрясение", type: "magic", maxLevel: 5, damageDelivery: "instant",
    damageFormula: { baseByLevel: noBase(5), percentByLevel: by([135, 145, 155, 170, 190]) },
  },
  {
    id: "shaman_lightning_shield", name: "Щит молний", type: "magic", maxLevel: 4, damageDelivery: "instant",
    note: "Урон в ответ на атаку по носителю щита с шансом 30 / 35 / 40 / 50%.",
    damageFormula: { baseByLevel: noBase(4), percentByLevel: by([55, 60, 70, 80]) },
  },
  {
    id: "shaman_fire_totem", name: "Огненный тотем", type: "magic", maxLevel: 4, damageDelivery: "periodic",
    note: "Удар тотема каждые 2 сек. 6 / 8 / 10 / 12 сек.; с шансом крита накладывает «Горение» — каждую секунду 5 сек. Удар тотема считается периодическим уроном — предположение.",
    damageFormula: {
      label: "Удар тотема",
      baseByLevel: noBase(4),
      percentByLevel: by([105, 110, 120, 135]),
      secondary: { label: "Тик «Горения»", delivery: "periodic", baseByLevel: noBase(4), percentByLevel: by([20, 22, 24, 26]) },
    },
  },
  {
    id: "shaman_storm_keeper", name: "Хранитель бури (талант)", type: "magic", maxLevel: 1, damageDelivery: "instant", fromTalent: true, noRelics: true,
    note: "Талант: автоатаки и мгновенные навыки с шансом 40% бьют ещё раз — 65% магической силы (по игрокам 52%).",
    damageFormula: { baseByLevel: noBase(1), percentByLevel: same(1, 65) },
  },
];
