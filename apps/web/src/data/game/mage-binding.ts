import type { TreeBinding } from "./index";

/*
 * Привязка дерева «Путь мага» (id 14) и общих деревьев к талантам калькулятора (деревья — tools/import-skills.mjs).
 * Ключ — "<id дерева>:<id таланта в игре>". Узлы без привязки можно отмечать, но на расчёт они не влияют.
 *
 * Сверено по названиям, описаниям и положению в дереве:
 * - ряды 21+ делятся на три ветки: столбцы 0–2 Пиромантия, 3–5 Тайная магия, 6–8 Геомантия;
 * - «Силовая атака: III ранг» встречается в общей части (ряд 19) и в каждой ветке — в калькуляторе это
 *   ранги 3 и 4 (значения у них одинаковые);
 * - «Огненный шар +» в Пиромантии (21:0) и Геомантии (25:6) — один талант калькулятора с branch [pyro, geo];
 * - «Каменные осколки +» в общей части (3:3) продлевает оглушение — урона не меняет, без привязки.
 */
export const MAGE_BINDING: TreeBinding = {
  classTreeId: 14,
  branchStartRow: 20,
  branches: [
    { id: "pyromancy", name: "Пиромантия", cols: [0, 1, 2] },
    { id: "arcane_magic", name: "Тайная магия", cols: [3, 4, 5] },
    { id: "geomancy", name: "Геомантия", cols: [6, 7, 8] },
  ],
  guildTrees: [
    { treeId: 49, guild: "guild_adventurers", name: "Гильдия Авантюристов" },
    { treeId: 50, guild: "guild_assassins", name: "Гильдия Ассасинов" },
    { treeId: 52, guild: "guild_mages", name: "Гильдия Магов" },
  ],
  shipGraveyardTreeId: 1,
  holidayTreeIds: [41, 42, 45],
  talents: {
    // Общая часть
    "14:45": "feral_fury_1",
    "14:140": "feral_fury_2",
    "14:141": "feral_fury_3",
    "14:142": "feral_fury_4",
    "14:157": "animal_rage_1",
    "14:159": "animal_rage_2",
    "14:161": "animal_rage_3",
    "14:163": "animal_rage_4",
    "14:52": "power_attack_rank1",
    "14:150": "power_attack_rank2",
    "14:463": "power_attack_rank3",
    "14:51": "long_death",
    "14:53": "moment_of_power",
    "14:480": "steady_piercing",
    "14:481": "instant_piercing",
    "14:478": "predator_frenzy_1",
    "14:479": "predator_frenzy_2",
    "14:121": "mage_fireball_plus_base",
    "14:239": "mage_overload_plus_minor",
    // Пиромантия
    "14:668": "mage_fireball_plus_pyro_geo_ranked",
    "14:670": "mage_fire_aura_plus_pyro",
    "14:671": "mage_blazing_ground_plus_pyro",
    "14:396": "mage_magma_boulder",
    "14:412": "mage_pyromaniac",
    "14:490": "mage_toughness_test",
    "14:464": "power_attack_rank4",
    // Тайная магия
    "14:673": "mage_time_warp_plus_arcane",
    "14:399": "mage_spatial_manipulation",
    "14:528": "power_attack_rank4",
    // Геомантия
    "14:679": "mage_fireball_plus_pyro_geo_ranked",
    "14:677": "mage_stone_shards_plus_geo",
    "14:400": "mage_nature_magic",
    "14:535": "power_attack_rank4",
    // Гильдия Магов (Альмахад)
    "52:1137": "guild_of_mages_battle_phalanx_ranked",
    // Айвондил
    "1:40": "underwater_territory_long_standoff",
  },
};
