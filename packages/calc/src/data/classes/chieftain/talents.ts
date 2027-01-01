import type { Talent } from "../../../types";
import { by } from "../_by";

/* Пассивные навыки и ключевые таланты Вождя: числа — навыки skills.csd и ранги узлов дерева (trees.json). */
export const WS_CHIEFTAIN_TALENTS: Talent[] = [
  {
    id: "chieftain_clans_help", name: "Помощь кланов: Волк и Крыса", category: "skills", maxLevel: 4,
    description: "«Сила кланов» на 6 / 8 / 10 / 12 сек. после трёх навыков Волка и Крысы (609): пробивная способность +3 / 4 / 5 / 6%.",
    effect: { type: "statPercent", stat: "penetrationPower", valueByLevel: by([3, 4, 5, 6]), toggle: "Эффект на персонаже" },
  },
  {
    id: "chieftain_fauna_fury", name: "Неистовость фауны", category: "talents_main", maxLevel: 1,
    description: "Бонус «Силы кланов» Волка и Крысы к пробивной способности больше на 2%.",
    effect: { type: "statPercent", stat: "penetrationPower", valueByLevel: by([2]), toggle: "«Сила кланов» на персонаже" },
  },
  {
    id: "chieftain_cat_reflexes", name: "Кошачьи рефлексы", category: "skills", maxLevel: 4, defaultLevel: 4,
    description: "Навык постоянного действия (614): точность +4 / 6 / 8 / 10%, критический удар +8 / 10 / 12 / 14%.",
    note: "Шанс критического удара в расчёте не участвует.",
    effect: { type: "statPercent", stat: "accuracy", valueByLevel: by([4, 6, 8, 10]) },
  },
  {
    id: "chieftain_beast_wrath", name: "Звериный гнев: тканевые доспехи", category: "skills", maxLevel: 4,
    description: "Эффект на 24 / 26 / 28 / 30 сек. (627): пробивная способность +1 / 1.5 / 2 / 2.5% за каждый надетый тканевый доспех.",
    effect: { type: "statPercent", stat: "penetrationPower", valueByLevel: by([1, 1.5, 2, 2.5]), maxStacks: 5, defaultStacks: 0, stackLabel: "Тканевых доспехов" },
  },
  {
    id: "chieftain_ground_tremor", name: "Дрожь земли", category: "talents_main", maxLevel: 1,
    description: "«Взбучка» увеличивает урон по противникам на 2% за каждую поражённую цель, до 10%.",
    effect: { type: "finalSkillDamagePercent", valueByLevel: by([2]), maxStacks: 5, defaultStacks: 1, stackLabel: "Поражённых целей" },
  },
  {
    id: "chieftain_resonating_strikes", name: "Резонирующие удары", category: "talents_main", maxLevel: 1,
    description: "После автоатаки физическая и магическая сила +12% до следующей автоатаки или одного из навыков.",
    note: "Действует на «Удар духов», «Чумное проклятье», «Пикирующее войско» и «Остервенение» сразу после автоатаки.",
    effect: { type: "bothPowerPercent", valueByLevel: by([12]), toggle: "Эффект на персонаже", toggleOff: true },
  },
  {
    id: "chieftain_consonance", name: "Консонанс", category: "talents_main", maxLevel: 1,
    description: "Базовая физическая сила больше на 14% базовой магической, базовая магическая — на 10% базовой физической.",
    note: "Базой считаются уровень и фиксированный урон экипировки — предположение.",
    effect: { type: "basePowerFromOther", stat: "physPower", valueByLevel: by([14]) },
    extraEffects: [{ type: "basePowerFromOther", stat: "magicPower", valueByLevel: by([10]) }],
  },
  {
    id: "chieftain_proportionality", name: "Соразмерность", category: "talents_main", maxLevel: 1,
    description: "Физический урон увеличивает магическую силу на 6%, магический — физическую на 4%, на 4 сек. раз в 5 сек.",
    effect: { type: "statPercent", stat: "magicPower", valueByLevel: by([6]), toggle: "Оба эффекта на персонаже" },
    extraEffects: [{ type: "statPercent", stat: "physPower", valueByLevel: by([4]) }],
  },
  {
    id: "chieftain_predatory_wrath", name: "Хищный гнев", category: "talents_main", maxLevel: 1,
    description: "После двух критов подряд сила критического урона +6% на 10 сек., до 18%.",
    effect: { type: "allSkillsCritDamagePercent", valueByLevel: by([6]), maxStacks: 3, stackLabel: "Эффектов" },
  },
];
