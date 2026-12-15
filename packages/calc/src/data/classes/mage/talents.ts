import type { Talent } from "../../../types";

/*
 * Таланты Мага. Схема effect.type — см. комментарий в data/talents.js.
 *
 * category: "skills" (вкладка "Навыки"), "talents_main" (Таланты -> Основные),
 * "talents_minor" (Таланты -> Малые). Без category — попадает в "talents_main" (см.
 * дефолт в js/ui-talents.js:categoryOf).
 *
 * branch: "pyromancy" | "geomancy" | "arcane_magic" | "guild_adventurers" |
 * "guild_assassins" | "guild_mages" (или массив из нескольких — талант доступен в
 * любой из них) — используется ТОЛЬКО для фильтра "текущая ветка/гильдия" на вкладках
 * Основные/Малые (см. js/ui-talents.js), никак не связано с exclusiveGroup. Таланты
 * БЕЗ branch — группа "Общие", видны всегда независимо от выбора.
 */

export const WS_MAGE_TALENTS: Talent[] = [
  {
    id: "mage_dragon_eye",
    name: "Глаз дракона",
    category: "skills",
    maxLevel: 4,
    defaultLevel: 4,
    description: "Эффект на персонаже или члене группы на 24 / 26 / 28 / 30 сек.: точность +7 / 10 / 13 / 18%, расход энергии на классовые навыки −35 / 42 / 52 / 65%.",
    note: "По архиву игры навык даёт точность, а не силу навыков (старый сайт считал +14% силы навыков).",
    effect: { type: "statPercent", stat: "accuracy", valueByLevel: { 1: 7, 2: 10, 3: 13, 4: 18 } }
  },
  {
    id: "mage_magma_boulder",
    name: "Пиромантия: Магмовая глыба",
    category: "talents_main",
    maxLevel: 1,
    branch: "pyromancy",
    exclusiveGroup: "mage_school",
    description: "«Ледяная стрела» больше не накладывает «Обледенение»; параметр «Сила навыков» влияет на её урон эффективнее (число приходит с талантом, в архиве его нет). С этим талантом «Пироманьяк» работает, а «Аура огня» накладывает «Горение» от «Огненного шара», «Яростного пламени» и «Ледяной стрелы» чаще.",
    note: "13.7.2: прежде — урон «Ледяной стрелы» +15% от ДД. Теперь — усиление «Силы навыков» для неё; число неизвестно до записи персонажа с этим талантом, в расчёте не учитывается.",
    effect: null
  },
  {
    id: "mage_pyromaniac",
    name: "Пиромантия: Пироманьяк",
    category: "talents_main",
    maxLevel: 1,
    branch: "pyromancy",
    exclusiveGroup: "mage_school",
    description: "Увеличивает критический урон навыков «Огненный шар», «Пламенеющая земля», «Яростное пламя», «Аура огня» и «Ледяная стрела» на 50%, если активен талант «Магмовая глыба»; по целям со здоровьем от 80% — гарантированный крит.",
    effect: {
      type: "skillCritDamagePercent",
      skills: ["mage_fireball", "mage_blazing_ground", "mage_raging_flame", "mage_fire_aura", "mage_ice_arrow"],
      valuePerLevel: 50
    }
  },
  {
    id: "mage_spatial_manipulation",
    name: "Тайная магия: Манипуляция пространством",
    category: "talents_main",
    maxLevel: 1,
    branch: "arcane_magic",
    exclusiveGroup: "mage_school",
    description: "Эффект на 18 сек. после «Искажения времени», «Иллюзорных цепей», «Эфирного барьера», «Глаза дракона», «Облагораживания» и «Волшебного запрета»: магическая сила +6%, каждые 2 сек. ещё +2%, до 18% (пакет 255).",
    note: "В игре 1 ранг; прежде — 7 уровней калькулятора (уровень = набранный эффект), старые сборки переводятся в нарастания.",
    effect: {
      type: "statPercent",
      stat: "magicPowerPercent",
      valueByLevel: { 1: 6 },
      maxStacks: 7,
      stackValues: { 1: 6, 2: 8, 3: 10, 4: 12, 5: 14, 6: 16, 7: 18 },
      stackLabel: "Нарастаний (6% → 18%)",
      stackText: "магическая сила +{v}%"
    }
  },
  {
    id: "mage_nature_magic",
    name: "Геомантия: Магия природы",
    category: "talents_main",
    maxLevel: 1,
    branch: "geomancy",
    exclusiveGroup: "mage_school",
    description: "«Смертоносность розы» (один из трёх случайных эффектов после «Перегрузки», «Ледяной стрелы», «Огненного шара», «Каменных осколков», «Солнечной брони»): параметр «Сила навыков» +10%.",
    effect: { type: "statPercent", stat: "skillPower", valuePerLevel: 10 }
  },
  {
    id: "mage_toughness_test",
    name: "Пиромантия: Проверка на прочность",
    category: "talents_minor",
    maxLevel: 3,
    branch: "pyromancy",
    exclusiveGroup: "mage_school",
    description: "Увеличивает урон по цели со здоровьем БОЛЬШЕ 70% на 1.5% / 3% / 4.5% (по уровням 1-3).",
    effect: { type: "targetHpBelowDamagePercent", direction: "above", threshold: 70, baseValue: 1.5, valuePerLevel: 1.5 }
  },
  {
    id: "mage_fireball_plus_base",
    name: "Огненный шар +",
    category: "talents_minor",
    maxLevel: 1,
    description: "Увеличивает множитель от % ДД у «Огненного шара» на 5% (напр. 170 → 175).",
    effect: { type: "skillPowerScalingBonus", skills: ["mage_fireball"], valuePerLevel: 5 }
  },
  {
    // В игре 3 ранга по 3% (пакет 255, запись ddmeter №105). Прежний id mage_fireball_plus_pyro_geo — один уровень
    // сразу на 9%; старые сборки переводятся в 3-й ранг (state.ts, mergeWithDefaults).
    id: "mage_fireball_plus_pyro_geo_ranked",
    name: "Пиромантия/Геомантия: Огненный шар +",
    category: "talents_minor",
    maxLevel: 3,
    branch: ["pyromancy", "geomancy"],
    description: "Увеличивает множитель от % ДД у «Огненного шара» на 3% / 6% / 9% (по уровням 1-3).",
    effect: { type: "skillPowerScalingBonus", skills: ["mage_fireball"], valuePerLevel: 3 }
  },
  {
    // ячейка 6 гильдии Авантюристов (talents_by_class.csd, талант 1027): 2 ранга, 4.5% / 9% (пакет 255)
    id: "mage_fireball_plus_adventurers_guild_ranked",
    name: "Гильдия Авантюристов: Огненный шар +",
    category: "talents_minor",
    maxLevel: 2,
    branch: "guild_adventurers",
    description: "Увеличивает множитель от % ДД у «Огненного шара» на 4.5% / 9% (по рангам 1-2).",
    effect: { type: "skillPowerScalingBonus", skills: ["mage_fireball"], valuePerLevel: 4.5 }
  },
  {
    id: "mage_stone_shards_plus_geo",
    name: "Геомантия: Каменные осколки +",
    category: "talents_minor",
    maxLevel: 1,
    branch: "geomancy",
    description: "Увеличивает множитель от % ДД у «Каменных осколков» на 7%.",
    effect: { type: "skillPowerScalingBonus", skills: ["mage_stone_shards"], valuePerLevel: 7 }
  },
  {
    // ячейка 11 гильдии Магов (талант 1169): 2 ранга, 3.5% / 7% (пакет 255)
    id: "mage_stone_shards_plus_mages_guild_ranked",
    name: "Гильдия Магов: Каменные осколки +",
    category: "talents_minor",
    maxLevel: 2,
    branch: "guild_mages",
    description: "Увеличивает множитель от % ДД у «Каменных осколков» на 3.5% / 7% (по рангам 1-2).",
    effect: { type: "skillPowerScalingBonus", skills: ["mage_stone_shards"], valuePerLevel: 3.5 }
  },
  {
    id: "mage_time_warp_plus_arcane",
    name: "Тайная магия: Искажение времени +",
    category: "talents_minor",
    maxLevel: 3,
    branch: "arcane_magic",
    description: "Увеличивает множитель от % ДД у «Искажения времени» на 2.5% / 5% / 7.5% (по уровням 1-3).",
    effect: { type: "skillPowerScalingBonus", skills: ["mage_time_warp"], baseValue: 2.5, valuePerLevel: 2.5 }
  },
  {
    id: "mage_blazing_ground_plus_pyro",
    name: "Пиромантия: Пламенеющая земля +",
    category: "talents_minor",
    maxLevel: 1,
    branch: "pyromancy",
    description: "Увеличивает множитель от % ДД у «Пламенеющей земли» на 2%.",
    effect: { type: "skillPowerScalingBonus", skills: ["mage_blazing_ground"], valuePerLevel: 2 }
  },
  {
    id: "mage_overload_plus_minor",
    name: "Перегрузка +",
    category: "talents_minor",
    maxLevel: 3,
    description: "Увеличивает множитель от % ДД у «Перегрузки» на 1% / 2% / 3% (по уровням 1-3).",
    effect: { type: "skillPowerScalingBonus", skills: ["mage_overload"], baseValue: 1, valuePerLevel: 1 }
  },
  {
    id: "mage_overload_plus_adventurers_guild",
    name: "Гильдия Авантюристов: Перегрузка +",
    category: "talents_minor",
    maxLevel: 2,
    branch: "guild_adventurers",
    description: "Увеличивает множитель от % ДД у «Перегрузки» на 1.5% / 3% (по уровням 1-2).",
    effect: { type: "skillPowerScalingBonus", skills: ["mage_overload"], baseValue: 1.5, valuePerLevel: 1.5 }
  },
  {
    id: "mage_overload_plus_mages_guild",
    name: "Гильдия Магов: Перегрузка +",
    category: "talents_minor",
    maxLevel: 2,
    branch: "guild_mages",
    description: "Увеличивает множитель от % ДД у «Перегрузки» на 1.5% / 3% (по уровням 1-2).",
    effect: { type: "skillPowerScalingBonus", skills: ["mage_overload"], baseValue: 1.5, valuePerLevel: 1.5 }
  },
  {
    id: "mage_overload_plus_almahada_guild",
    name: "Гильдия Альмахада: Перегрузка +",
    category: "talents_minor",
    maxLevel: 2,
    branch: "guild_assassins",
    description: "Увеличивает множитель от % ДД у «Перегрузки» на 1.5% / 3% (по уровням 1-2).",
    effect: { type: "skillPowerScalingBonus", skills: ["mage_overload"], baseValue: 1.5, valuePerLevel: 1.5 }
  },
  {
    id: "mage_raging_flame_plus_pyro",
    name: "Пиромантия: Яростное пламя +",
    category: "talents_minor",
    maxLevel: 1,
    branch: "pyromancy",
    description: "Увеличивает множитель от % ДД у «Яростного пламени» на 2%.",
    note: "13.7.2: прежде усиливал «Испепеление», теперь — силу навыка от магической силы. 2% — число из записи до обновления.",
    effect: { type: "skillPowerScalingBonus", skills: ["mage_raging_flame"], valuePerLevel: 2 }
  },
  {
    id: "mage_raging_flame_plus_adventurers_guild",
    name: "Гильдия Авантюристов: Яростное пламя +",
    category: "talents_minor",
    maxLevel: 2,
    branch: "guild_adventurers",
    description: "Увеличивает шанс «Горения» от «Яростного пламени» (эффект «Ауры огня»); на урон самого навыка не влияет.",
    note: "13.7.2: прежде — множитель от % ДД «Яростного пламени» +4% / 8%.",
    effect: null
  },
  {
    id: "mage_raging_flame_plus_mages_guild",
    name: "Гильдия Магов: Яростное пламя +",
    category: "talents_minor",
    maxLevel: 2,
    branch: "guild_mages",
    description: "Увеличивает шанс «Горения» от «Яростного пламени» (эффект «Ауры огня»); на урон самого навыка не влияет.",
    note: "13.7.2: прежде — множитель от % ДД «Яростного пламени» +4% / 8%.",
    effect: null
  },
  {
    id: "mage_raging_flame_plus_almahada_guild",
    name: "Гильдия Альмахада: Яростное пламя +",
    category: "talents_minor",
    maxLevel: 2,
    branch: "guild_assassins",
    description: "Увеличивает шанс «Горения» от «Яростного пламени» (эффект «Ауры огня»); на урон самого навыка не влияет.",
    note: "13.7.2: прежде — множитель от % ДД «Яростного пламени» +4% / 8%.",
    effect: null
  },
  {
    id: "mage_fire_aura_plus_pyro",
    name: "Пиромантия: Аура огня +",
    category: "talents_minor",
    maxLevel: 3,
    branch: "pyromancy",
    description: "Увеличивает множитель от % ДД у «Ауры огня» на 1% / 2% / 3% (по уровням 1-3).",
    effect: { type: "skillPowerScalingBonus", skills: ["mage_fire_aura"], baseValue: 1, valuePerLevel: 1 }
  }
];
