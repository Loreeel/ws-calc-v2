import type { Skill } from "../../../types";
import { by, noBase } from "../_by";

/* Навыки Некроманта: %N навыка из архива игры (skills.csd), id — в data/game-ids.ts. Лечение и щиты — support.ts. */
export const WS_NECROMANCER_SKILLS: Skill[] = [
  {
    id: "necromancer_poison_spit", name: "Ядовитый плевок", type: "magic", maxLevel: 5, damageDelivery: "instant",
    note: "«Отравление» каждые 2 сек. 8 сек. (4 тика) — только по цели под «Смертельным взглядом».",
    damageFormula: {
      baseByLevel: by([35, 65, 95, 125, 155]),
      percentByLevel: by([135, 140, 145, 150, 160]),
      secondary: { label: "Тик отравления", delivery: "periodic", baseByLevel: by([12, 22, 31, 42, 55]), percentByLevel: by([25, 30, 35, 40, 50]) },
    },
  },
  {
    id: "necromancer_poison_shield", name: "Ядовитый щит", type: "magic", maxLevel: 4, damageDelivery: "periodic",
    note: "Каждые 2 сек. всем противникам рядом с носителем щита.",
    damageFormula: { label: "Тик", baseByLevel: noBase(4), percentByLevel: by([30, 36, 42, 50]) },
  },
  {
    id: "necromancer_infection", name: "Заражение", type: "magic", maxLevel: 4, damageDelivery: "instant",
    note: "Урон — по окончании эффекта. Входящий урон по цели выше на 12 / 14 / 16 / 20% — включается в панели «Цель».",
    damageFormula: { baseByLevel: noBase(4), percentByLevel: by([160, 175, 190, 210]) },
    debuffDamageTakenByLevel: by([12, 14, 16, 20]),
  },
  {
    id: "necromancer_acid_rain", name: "Кислотный ливень", type: "magic", maxLevel: 4, damageDelivery: "periodic",
    note: "Каждую секунду 4 / 4 / 5 / 6 сек., после ливня — «Отравление» с тем же уроном ещё 3 / 3 / 4 / 5 сек.",
    damageFormula: { label: "Тик", baseByLevel: noBase(4), percentByLevel: by([35, 40, 45, 50]) },
  },
  {
    id: "necromancer_dead_soldier", name: "Мёртвый солдат", type: "magic", maxLevel: 4, damageDelivery: "instant",
    note: "Скелеты бьют каждые 2.5 сек.; скелет-воин появляется с шансом крита. Действуют ли на них «Сила навыков» и пробивание персонажа, не проверено — считается, что да.",
    damageFormula: {
      label: "Удар скелета",
      baseByLevel: noBase(4),
      percentByLevel: by([30, 35, 40, 50]),
      secondary: { label: "Удар скелета-воина", baseByLevel: noBase(4), percentByLevel: by([45, 50, 60, 70]) },
    },
  },
];
