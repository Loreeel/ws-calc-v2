import type { Skill } from "../../../types";
import { by, noBase, same } from "../_by";

/* Навыки Разбойника: %N навыка из архива игры (skills.csd), id — в data/game-ids.ts. */
export const WS_ROGUE_SKILLS: Skill[] = [
  {
    id: "rogue_merciless_strike", name: "Безжалостная атака", type: "physical", maxLevel: 5, damageDelivery: "instant",
    damageFormula: { baseByLevel: by([20, 40, 60, 80, 100]), percentByLevel: by([140, 145, 150, 155, 160]) },
  },
  {
    id: "rogue_elusive_jump", name: "Неуловимый прыжок", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "Урон больше на 15 / 20 / 30 / 40%, если на цели эффект «Ядовитых клинков».",
    damageFormula: {
      baseByLevel: noBase(4),
      percentByLevel: by([115, 120, 130, 140]),
      conditional: { label: "Цель под «Ядовитыми клинками»", percentByLevel: by([15, 20, 30, 40]) },
    },
  },
  {
    id: "rogue_steel_flurry", name: "Стальной шквал", type: "physical", maxLevel: 4, damageDelivery: "instant",
    damageFormula: { baseByLevel: noBase(4), percentByLevel: by([135, 145, 160, 180]) },
  },
  {
    id: "rogue_poison_blades", name: "Ядовитые клинки", type: "physical", maxLevel: 4, damageDelivery: "periodic",
    note: "«Отравление» каждые 3 сек. 12 сек. — 4 тика; урон меньше на 10% за каждую поражённую цель, до −60%. Показан тик по одной цели.",
    damageFormula: { label: "Тик отравления", baseByLevel: noBase(4), percentByLevel: by([35, 40, 50, 60]) },
  },
  {
    id: "rogue_ricochet", name: "Рикошет", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "Каждая следующая цель получает на 10% меньше. Показан урон по первой.",
    damageFormula: { baseByLevel: noBase(4), percentByLevel: by([75, 80, 85, 95]) },
  },
  {
    id: "rogue_cunning_trick", name: "Хитрейший приём", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "Урон повышен в обновлении 16.12.2026 (было 150 / 175 / 210 / 250%).",
    damageFormula: { baseByLevel: noBase(4), percentByLevel: by([190, 230, 275, 320]) },
  },
  {
    id: "rogue_killer_combo", name: "Комбо убийцы (талант)", type: "physical", maxLevel: 1, damageDelivery: "instant", fromTalent: true, noRelics: true,
    note: "Талант гильдий: после автоатаки или мгновенного навыка — ещё 30% физической силы 1–3 случайным противникам рядом, не чаще раза в 2 сек.",
    damageFormula: { baseByLevel: noBase(1), percentByLevel: same(1, 30) },
  },
  {
    id: "rogue_bee_sting", name: "Жаль как пчела (талант)", type: "physical", maxLevel: 1, damageDelivery: "instant", fromTalent: true, noRelics: true,
    note: "Талант гильдий: 60% физической силы при уклонении, не чаще раза в 1.5 сек. для каждого противника.",
    damageFormula: { baseByLevel: noBase(1), percentByLevel: same(1, 60) },
  },
];
