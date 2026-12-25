import type { Skill } from "../../../types";
import { by, noBase, same } from "../_by";

/* Навыки Жнеца: %N навыка из архива игры (skills.csd), id — в data/game-ids.ts. */
export const WS_REAPER_SKILLS: Skill[] = [
  {
    id: "reaper_evisceration", name: "Потрошение", type: "physical", maxLevel: 5, damageDelivery: "instant",
    damageFormula: { baseByLevel: by([20, 40, 60, 80, 100]), percentByLevel: by([115, 120, 125, 130, 140]) },
  },
  {
    id: "reaper_otherworld_dash", name: "Потусторонний рывок", type: "physical", maxLevel: 5, damageDelivery: "periodic",
    note: "Только в демоническом обличии: «Кровотечение» каждые 2 сек. 8 сек. — 4 тика, эффекты складываются. Показан тик одного эффекта.",
    damageFormula: { label: "Тик кровотечения", baseByLevel: noBase(5), percentByLevel: by([35, 40, 45, 50, 55]) },
  },
  {
    id: "reaper_annihilation", name: "Аннигиляция", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "Ненависть увеличивает критический урон навыка — отметьте «Аннигиляция: ненависть» в талантах. В демоническом обличии всегда крит.",
    damageFormula: { baseByLevel: noBase(4), percentByLevel: by([120, 145, 170, 200]) },
  },
  {
    id: "reaper_hell_hand", name: "Длань преисподней", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "Серия из двух ударов.",
    damageFormula: { baseByLevel: noBase(4), percentByLevel: by([75, 85, 95, 110]), stacks: { label: "Ударов", maxByLevel: same(4, 2) } },
  },
  {
    id: "reaper_chaos_explosion", name: "Взрыв хаоса", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "В демоническом обличии срабатывает второй раз через секунду. Показан один удар.",
    damageFormula: { baseByLevel: noBase(4), percentByLevel: by([135, 145, 160, 180]) },
  },
];
