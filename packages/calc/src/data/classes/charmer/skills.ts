import type { Skill } from "../../../types";
import { by, noBase, same } from "../_by";

/* Навыки Заклинателя: %N навыка из архива игры (skills.csd), id — в data/game-ids.ts. Лечение — support.ts. */
const MONSTER = "Действуют ли на монстров «Сила навыков» и пробивание персонажа, не проверено — считается, что да.";

export const WS_CHARMER_SKILLS: Skill[] = [
  {
    id: "charmer_dark_prism", name: "Тёмная призма", type: "magic", maxLevel: 5, damageDelivery: "instant",
    note: "Магический или физический урон — по преобладающей силе.",
    damageFormula: {
      baseByLevel: noBase(5),
      hybridBaseByLevel: { physical: by([30, 50, 70, 95, 120]), magic: by([45, 70, 95, 125, 155]) },
      hybridPercentByLevel: { combine: "dominant", physical: by([120, 125, 130, 140, 150]), magic: by([140, 145, 150, 160, 170]) },
    },
  },
  {
    id: "charmer_oppression", name: "Угнетение", type: "magic", maxLevel: 5, damageDelivery: "instant",
    damageFormula: { baseByLevel: by([50, 80, 110, 140, 180]), percentByLevel: by([85, 95, 105, 120, 140]) },
  },
  {
    id: "charmer_call", name: "Вызов", type: "physical", maxLevel: 5, damageDelivery: "instant",
    note: "Автоатака монстра каждые 2.5 сек., до 3 монстров. " + MONSTER,
    damageFormula: { label: "Удар монстра", baseByLevel: by([10, 20, 30, 40, 50]), percentByLevel: by([45, 55, 65, 75, 85]) },
  },
  {
    id: "charmer_chaos_help", name: "Помощь хаоса", type: "magic", maxLevel: 4, damageDelivery: "instant",
    note: "Автоатака монстра каждые 3.5 сек. " + MONSTER,
    damageFormula: { label: "Удар монстра", baseByLevel: by([5, 10, 15, 20]), percentByLevel: by([55, 65, 75, 90]) },
  },
  {
    id: "charmer_otherworld_fire", name: "Потусторонний огонь", type: "magic", maxLevel: 4, damageDelivery: "instant",
    note: "Атака повторяется каждые 2 сек. ещё 2 / 2 / 3 / 3 раза. Показан один удар.",
    damageFormula: { baseByLevel: noBase(4), percentByLevel: by([65, 75, 90, 110]) },
  },
  {
    id: "charmer_plague_minion", name: "Чумной приспешник (талант)", type: "physical", maxLevel: 1, damageDelivery: "instant", fromTalent: true, noRelics: true,
    note: "Талант: монстр «Вызова» при исчезновении взрывается и оставляет зону на 6 сек. с уроном каждые 2 сек. (3 тика).",
    damageFormula: {
      label: "Взрыв",
      baseByLevel: noBase(1),
      percentByLevel: same(1, 45),
      secondary: { label: "Тик зоны", type: "magic", delivery: "periodic", baseByLevel: noBase(1), percentByLevel: same(1, 25) },
    },
  },
];
