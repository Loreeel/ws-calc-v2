import type { Talent } from "../../../types";
import { by } from "../_by";

/* Пассивные навыки и ключевые таланты Охотника: числа — навыки skills.csd и ранги узлов дерева (trees.json). */
export const WS_HUNTER_TALENTS: Talent[] = [
  {
    id: "hunter_battle_stance", name: "Боевая стойка", category: "skills", maxLevel: 5, defaultLevel: 5,
    description: "Навык постоянного действия (200): физическая сила +5 / 7 / 10 / 12.5 / 15%, критический удар +3 / 5 / 7 / 9 / 12%.",
    note: "Шанс критического удара в расчёте не участвует.",
    effect: { type: "statPercent", stat: "physPower", valueByLevel: by([5, 7, 10, 12.5, 15]) },
  },
  {
    id: "hunter_mountain_instincts", name: "Горные инстинкты", category: "skills", maxLevel: 4,
    description: "Эффект на 24 / 26 / 28 / 30 сек. (216): пробивная способность +4 / 5 / 6 / 8%, скорость атаки +10 / 12 / 15 / 18%.",
    effect: { type: "statPercent", stat: "penetrationPower", valueByLevel: by([4, 5, 6, 8]), toggle: "Эффект на персонаже" },
    extraEffects: [{ type: "statPercent", stat: "attackSpeed", valueByLevel: by([10, 12, 15, 18]) }],
  },
  {
    id: "hunter_mark", name: "Метка охотника", category: "skills", maxLevel: 4, defaultLevel: 4,
    description: "«Сосредоточенный охотник» (238): урон по помеченной цели +2 / 3 / 4 / 5% за эффект, до 5 эффектов.",
    note: "С талантом «Снайперская подготовка» эффект действует только на автоатаки — тогда снимите отметку.",
    effect: { type: "allSkillsDamagePercent", valueByLevel: by([2, 3, 4, 5]), maxStacks: 5, stackLabel: "Эффектов" },
  },
  {
    id: "hunter_strike_first", name: "Бей первым", category: "talents_main", maxLevel: 1,
    description: "Урон +0.8% за каждые 10% имеющегося здоровья цели; по цели с полным здоровьем пробивная способность +5%.",
    effect: { type: "allSkillsDamagePercent", valueByLevel: by([0.8]), maxStacks: 10, stackLabel: "Здоровье цели, десятков %" },
    extraEffects: [{ type: "statPercent", stat: "penetrationPower", valueByLevel: by([5]), stackValues: { 10: 5 } }],
  },
  {
    id: "hunter_armor_piercing_arrows", name: "Бронебойные стрелы", category: "talents_main", maxLevel: 1,
    description: "Критический урон +30% с шансом 25%; шанс выше на 2% за каждые 10% здоровья цели.",
    note: "Считается прибавкой к множителю крита, как «Сила критического урона» — в описании не уточнено.",
    effect: { type: "allSkillsCritDamagePercent", valueByLevel: by([30]), toggle: "Сработало на этом ударе", toggleOff: true },
  },
  {
    id: "hunter_contempt", name: "Презрение к слабости", category: "talents_main", maxLevel: 1,
    description: "Физическая сила +9% при полном здоровье цели, меньше на 1% за каждые 10% отсутствующего.",
    effect: { type: "statPercent", stat: "physPower", valueByLevel: by([9]), maxStacks: 10, stackLabel: "Здоровье цели, десятков %", stackValues: by([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) },
  },
];
