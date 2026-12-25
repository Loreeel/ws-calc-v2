import type { Skill } from "../../../types";
import { by, noBase, same } from "../_by";

/* Навыки Охотника: %N навыка из архива игры (skills.csd), id — в data/game-ids.ts. */
export const WS_HUNTER_SKILLS: Skill[] = [
  {
    id: "hunter_deadly_shot", name: "Смертельный выстрел", type: "physical", maxLevel: 5, damageDelivery: "instant",
    damageFormula: { baseByLevel: by([20, 40, 60, 80, 100]), percentByLevel: by([100, 103, 106, 109, 112]) },
  },
  {
    id: "hunter_poisoned_arrow", name: "Отравленная стрела", type: "physical", maxLevel: 5, damageDelivery: "periodic",
    note: "Мгновенного урона нет: «Отравление» каждые 3 сек. 12 сек. — 4 тика, эффекты складываются. Показан тик одного эффекта.",
    damageFormula: { label: "Тик отравления", baseByLevel: noBase(5), percentByLevel: by([33, 45, 50, 62, 70]) },
  },
  {
    id: "hunter_poison_bomb", name: "Ядовитая шашка", type: "physical", maxLevel: 4, damageDelivery: "periodic",
    note: "«Отравление» каждые 3 сек. 12 сек. — 4 тика, цели и всем в радиусе 2 ярдов.",
    damageFormula: { label: "Тик отравления", baseByLevel: noBase(4), percentByLevel: by([50, 58, 68, 80]) },
  },
  {
    id: "hunter_stunning_shot", name: "Ошеломительный выстрел", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "Талант «Двойная выгода» увеличивает урон навыка на 70% от «Перезарядки навыков» персонажа: впишите эту прибавку в поле.",
    damageFormula: {
      baseByLevel: noBase(4), percentByLevel: by([135, 145, 160, 180]),
      manualBonus: { label: "«Двойная выгода», %", hint: "Талант «Двойная выгода»: +70% от вашей «Перезарядки навыков». При 60% перезарядки — 42" },
    },
  },
  {
    id: "hunter_pathfinder_arrow", name: "Стрела следопыта", type: "physical", maxLevel: 4, damageDelivery: "instant",
    note: "Каждая следующая цель получает на 10% меньше (с «Обтекаемым выстрелом» на 8%). Показан урон по первой.",
    damageFormula: { baseByLevel: noBase(4), percentByLevel: by([125, 130, 140, 155]) },
  },
  {
    id: "hunter_forester_trap", name: "Ловушка лесника", type: "physical", maxLevel: 4, damageDelivery: "instant",
    damageFormula: { baseByLevel: noBase(4), percentByLevel: by([90, 100, 115, 130]) },
  },
  {
    id: "hunter_poisoned_tip", name: "Отравленный наконечник (талант)", type: "physical", maxLevel: 1, damageDelivery: "periodic", fromTalent: true, noRelics: true,
    note: "Талант: под «Горными инстинктами» автоатаки и мгновенные навыки с шансом 30% накладывают «Отравление» — 33% физической силы каждые 3 сек. 9 сек.",
    damageFormula: { label: "Тик отравления", baseByLevel: noBase(1), percentByLevel: same(1, 33) },
  },
];
