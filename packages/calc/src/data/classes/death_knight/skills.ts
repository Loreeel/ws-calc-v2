import type { Skill } from "../../../types";
import { by, noBase } from "../_by";

/* Навыки Рыцаря смерти: %N навыка из архива игры (skills.csd), id — в data/game-ids.ts. */
export const WS_DEATH_KNIGHT_SKILLS: Skill[] = [
  {
    id: "death_knight_death_thorn", name: "Шип смерти", type: "physical", maxLevel: 5, damageDelivery: "instant",
    note: "«Шип смерти» на цели 8 сек. бьёт магическим уроном, когда она атакует: до 3 раз по монстру, до 2 по игроку.",
    damageFormula: {
      baseByLevel: by([30, 55, 80, 110, 140]),
      percentByLevel: by([135, 145, 160, 185, 200]),
      secondary: { label: "Срабатывание шипа", type: "magic", baseByLevel: by([15, 25, 35, 50, 65]), percentByLevel: by([55, 63, 71, 83, 95]) },
    },
  },
  {
    id: "death_knight_dark_breath", name: "Выдох мрака", type: "magic", maxLevel: 5, damageDelivery: "instant",
    note: "Урон добавляется к следующей успешной атаке.",
    damageFormula: { baseByLevel: by([50, 80, 110, 140, 180]), percentByLevel: by([150, 165, 180, 200, 225]) },
  },
  {
    id: "death_knight_steel_hurricane", name: "Ураган стали", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "Физический или магический урон — по преобладающей силе. С талантом «Наслаждение кровью» через 2 сек. повторяется с 35% урона — не учтено.",
    damageFormula: { baseByLevel: noBase(4), hybridPercentByLevel: { combine: "dominant", physical: by([145, 155, 170, 190]), magic: by([170, 190, 215, 245]) } },
  },
  {
    id: "death_knight_sharp_shadow", name: "Острая тень", type: "physical", maxLevel: 4, damageDelivery: "instant",
    damageFormula: { baseByLevel: noBase(4), percentByLevel: by([105, 125, 150, 180]) },
  },
  {
    id: "death_knight_knight_curse", name: "Проклятие рыцаря", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "Удар — по окончании эффекта, цели и всем рядом; зона — каждые 1.5 сек. 15 сек. Входящий урон по цели выше на 10 / 15 / 20 / 25% — включается в панели «Цель».",
    damageFormula: {
      baseByLevel: noBase(4),
      percentByLevel: by([140, 160, 190, 220]),
      secondary: { label: "Тик проклятой зоны", type: "magic", delivery: "periodic", baseByLevel: noBase(4), percentByLevel: by([55, 65, 75, 85]) },
    },
    debuffDamageTakenByLevel: by([10, 15, 20, 25]),
  },
];
