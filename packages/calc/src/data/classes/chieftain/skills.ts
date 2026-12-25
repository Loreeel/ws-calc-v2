import type { Skill } from "../../../types";
import { by, noBase, same } from "../_by";

/*
 * Навыки Вождя: %N навыка из архива игры (skills.csd), id — в data/game-ids.ts. «Удар духов» и «Волчья прыть» бьют
 * тем типом урона, чья сила у персонажа преобладает (combine: "dominant", onlyIfDominant).
 */
export const WS_CHIEFTAIN_SKILLS: Skill[] = [
  {
    id: "chieftain_spirit_strike", name: "Удар духов", type: "magic", maxLevel: 5, damageDelivery: "instant",
    note: "Магический или физический урон — по преобладающей силе.",
    damageFormula: {
      baseByLevel: noBase(5),
      hybridBaseByLevel: { physical: by([20, 40, 60, 80, 100]), magic: by([30, 55, 80, 105, 130]) },
      hybridPercentByLevel: { combine: "dominant", physical: by([90, 96, 102, 111, 120]), magic: by([125, 130, 135, 145, 155]) },
    },
  },
  {
    id: "chieftain_eagle_gaze", name: "Взгляд орла", type: "magic", maxLevel: 5, damageDelivery: "periodic",
    note: "Урон сразу и каждые 2 сек. 4–8 сек. всем в радиусе 1 ярда; «Кровотечение» с шансом крита — каждые 2 сек. 8 сек. (4 тика).",
    damageFormula: {
      label: "Удар или тик",
      baseByLevel: noBase(5),
      percentByLevel: by([30, 40, 45, 50, 60]),
      secondary: { label: "Тик кровотечения", type: "physical", delivery: "periodic", baseByLevel: noBase(5), percentByLevel: by([10, 15, 20, 25, 30]) },
    },
  },
  {
    id: "chieftain_wolf_speed", name: "Волчья прыть", type: "physical", maxLevel: 5, damageDelivery: "instant",
    note: "Следующая автоатака: физический урон сразу, если преобладает физическая сила, или магический каждые 2 сек. 8 сек. (4 тика), если магическая.",
    damageFormula: {
      label: "Физический удар",
      onlyIfDominant: "physical",
      baseByLevel: noBase(5),
      percentByLevel: by([85, 92, 104, 122, 145]),
      secondary: { label: "Магический тик", type: "magic", onlyIfDominant: "magic", delivery: "periodic", baseByLevel: noBase(5), percentByLevel: by([25, 30, 35, 40, 45]) },
    },
  },
  {
    id: "chieftain_plague_curse", name: "Чумное проклятье", type: "physical", maxLevel: 4, damageDelivery: "periodic",
    note: "Физический урон от суммы долей двух сил каждую секунду 8 / 9 / 10 / 12 сек. Входящий урон по цели выше на 10 / 15 / 20 / 25% — включается в панели «Цель».",
    damageFormula: { label: "Тик", baseByLevel: noBase(4), hybridPercentByLevel: { combine: "sum", physical: by([10, 12, 14, 17]), magic: by([13, 15, 18, 22]) } },
    debuffDamageTakenByLevel: by([10, 15, 20, 25]),
  },
  {
    id: "chieftain_diving_army", name: "Пикирующее войско", type: "magic", maxLevel: 4, damageDelivery: "periodic",
    note: "Каждую секунду 3 / 3 / 4 / 5 сек.",
    damageFormula: { label: "Тик", baseByLevel: noBase(4), percentByLevel: by([35, 45, 50, 60]) },
  },
  {
    id: "chieftain_frenzy", name: "Остервенение", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "Серия из 3 / 4 / 4 / 5 ударов; показан урон за выбранное число ударов.",
    damageFormula: { baseByLevel: noBase(4), percentByLevel: by([40, 40, 45, 45]), stacks: { label: "Ударов", maxByLevel: by([3, 4, 4, 5]) } },
  },
  {
    id: "chieftain_ignition", name: "Возгорание (талант)", type: "magic", maxLevel: 1, damageDelivery: "periodic", fromTalent: true, noRelics: true,
    note: "Талант: «Пикирующее войско» накладывает «Горение» на 8 сек. — 60% магической силы каждые 2 сек. (числа обновления 16.12.2026).",
    damageFormula: { label: "Тик «Горения»", baseByLevel: noBase(1), percentByLevel: same(1, 60) },
  },
];
