import type { ByLevel } from "../types";
import { by } from "./classes/_by";

/*
 * Урон навыков по игрокам. В 13.7 у навыка два ряда чисел: по монстрам и по игрокам — второй стоит вместо первого.
 * Источники по убыванию доверия:
 *   1) пакет 253 из записей игрока (последние 5 байт значения — «отдельное значение для PvP»);
 *   2) форум, список изменений 16.12 (тема 481156), затем анонс 13.7 (тема 480887);
 *   3) строки «(PvP)» в темах классов (13.4) — для навыков, которых в списках 13.7 нет.
 * base / percent — «ед.» и % от силы; у навыка с двумя силами — physical/magic и physicalBase/magicBase;
 * conditional — прибавка при условии на цели. Чего в ряду нет, то берётся из чисел по монстрам. Навыка нет в таблице —
 * PvP-чисел не нашлось: расчёт идёт по числам для монстров, страница об этом пишет (pvpUnknown).
 */
export interface PvpRow {
  base?: ByLevel;
  percent?: ByLevel;
  physical?: ByLevel;
  magic?: ByLevel;
  physicalBase?: ByLevel;
  magicBase?: ByLevel;
  conditional?: ByLevel;
}

const PHYS_BASE = by([20, 40, 60, 80, 100]);
const MAGIC_BASE = by([30, 55, 80, 105, 130]);
const p = (...values: number[]): PvpRow => ({ percent: by(values) });

export const WS_PVP: Record<string, { primary?: PvpRow; secondary?: PvpRow }> = {
  // Паладин
  paladin_cleansing: { primary: { base: PHYS_BASE, ...p(120, 125, 130, 135, 145) }, secondary: { base: by([10, 20, 27, 35, 45]), ...p(35, 40, 45, 50, 55) } },
  paladin_harad_banner: { primary: p(40, 45, 50, 60) },
  paladin_solar_seal: { primary: p(135, 145, 160, 180) },
  paladin_harad_call: { primary: { physical: by([115, 125, 135, 150]), magic: by([115, 125, 135, 150]) } },
  paladin_stunning_blow: { primary: p(130, 135, 145, 160) },
  paladin_prayer: {
    primary: { physical: by([90, 100, 110, 120]), magic: by([100, 110, 125, 140]) },
    secondary: { physical: by([105, 120, 135, 150]), magic: by([120, 140, 160, 180]) },
  },
  // Маг
  mage_fireball: { primary: p(117, 124, 131, 142, 153) },
  mage_time_warp: { primary: p(104, 109, 114, 122, 130) },
  mage_stone_shards: { primary: p(125, 135, 145, 160, 175) },
  mage_blazing_ground: { primary: p(18, 22, 26, 31) },
  mage_ice_arrow: { primary: p(135, 145, 160, 180) },
  mage_overload: { primary: p(27, 35, 44, 54) },
  mage_raging_flame: { primary: p(120, 136, 160, 200) },
  mage_fire_aura: { primary: p(20, 23, 27, 32) },
  // Искатель
  seeker_slash: { primary: p(52, 60, 66, 76, 88), secondary: p(12, 13, 15, 17, 20) },
  seeker_dangerous_strike: { primary: p(88, 92, 96, 104), secondary: p(24, 32, 40, 48) },
  seeker_crushing_blow: { primary: p(55, 65, 75, 95) },
  seeker_bloodlust: { primary: p(128, 144, 160, 180) },
  seeker_draining_strike: { primary: p(110, 115, 120, 125) },
  // Жрец
  priest_word_of_power: { primary: p(120, 125, 135, 145, 160) },
  priest_tears_of_harad: { primary: p(88, 92, 96, 100, 104) },
  priest_retribution: { primary: p(145, 160, 180, 200) },
  priest_mystical_mark: { primary: p(140, 150, 165, 185) },
  priest_light_judgment: { primary: p(135, 145, 160, 180), secondary: p(100, 105, 115, 130) },
  priest_elusive_threat: { primary: p(50, 55, 65, 80) },
  // Храмовник
  templar_censure: { primary: p(104, 116, 128, 144, 160), secondary: p(96, 100, 104, 112, 120) },
  templar_whirlwind_of_repentance: { primary: { base: PHYS_BASE, physical: by([85, 95, 105, 115, 125]), magic: by([105, 115, 125, 135, 150]) } },
  templar_forbidden_technique: { primary: p(150, 165, 180, 200) },
  templar_life_particle: {
    primary: { physical: by([120, 125, 135, 150]), magic: by([90, 100, 115, 130]) },
    secondary: { base: by([55, 80, 105, 130]), ...p(80, 90, 105, 120) },
  },
  templar_onslaught: { primary: p(115, 125, 140, 155) },
  templar_haradan_teachings: { primary: { physical: by([45, 55, 65, 80]), magic: by([30, 40, 50, 65]) } },
  templar_solar_brand: { primary: p(76, 88, 104, 128) },
  // Друид
  druid_lightning: { primary: { base: MAGIC_BASE, ...p(110, 115, 120, 125, 130) } },
  druid_insect_swarm: { primary: p(30, 35, 40, 45, 50) },
  druid_whirlwind: { primary: p(30, 40, 50, 60) },
  druid_water_force: { primary: p(110, 115, 125, 135), secondary: p(50, 60, 70, 80) },
  // Разящий клинок
  bd_lightning_strike: { primary: p(112, 116, 120, 124, 128) },
  bd_whirlwind_blade: { primary: { ...p(72, 76, 80, 88, 96), conditional: by([6, 9, 12, 16, 20]) } },
  bd_hamstring: { primary: p(30, 35, 40, 45, 50) },
  bd_sonic_strike: { primary: p(28, 32, 36, 44) },
  bd_storm_of_strikes: { primary: p(32, 32, 36, 36) },
  bd_counterattack: { primary: p(20, 25, 32, 40) },
  // Рейнджер
  ranger_powerful_shot: { primary: p(80, 82, 84, 87, 90) },
  ranger_fiery_arrows: { primary: p(28, 32, 40, 48), secondary: p(28, 32, 40, 48) },
  // Соседям — та же доля урона по основной цели, что и у монстров: 90/100/115/130%
  ranger_arrow_rain: { primary: p(108, 116, 128, 144), secondary: p(97.2, 116, 147.2, 187.2) },
  ranger_bow_strike: { primary: p(80, 90, 105, 120) },
  ranger_vengeful_shot: { primary: p(56, 64, 72, 80), secondary: p(36, 48, 64, 80) },
  ranger_blessing: { primary: p(12, 16, 20, 24, 32) },
  ranger_explosive_trap: { primary: p(92, 104, 120, 136) },
  // Страж
  warden_powerful_strike: { primary: { base: PHYS_BASE, ...p(120, 125, 130, 135, 145) } },
  warden_powerful_lunge: { primary: p(160, 180, 205, 235), secondary: p(65, 75, 92, 112) },
  warden_shield_throw: { primary: p(115, 120, 130, 140) },
  warden_wrath_song: { primary: p(40, 45, 55, 65) },
  // Ловчий
  beastmaster_luna_attack: { primary: { physical: by([56, 64, 72, 80, 88]), magic: by([28, 36, 44, 52, 60]) } },
  beastmaster_chain_lightning: { primary: { physical: by([55, 65, 75, 85, 95]), magic: by([100, 115, 130, 145, 160]) } },
  beastmaster_moonlight: { primary: p(16, 20, 24, 32) },
  beastmaster_moon_touch: { primary: { base: by([40, 55, 70, 100, 120]), physical: by([96, 100, 104, 112, 120]), magic: by([130, 140, 155, 165, 175]) } },
  beastmaster_forest_aura: { primary: p(35, 45, 60, 80) },
  // Варвар
  barbarian_power_strike: { primary: { base: PHYS_BASE, ...p(120, 125, 130, 135, 145) } },
  barbarian_charge: { primary: p(65, 70, 75, 80, 90) },
  barbarian_shield_strike: { primary: p(115, 120, 130, 140) },
  barbarian_fierce_shout: { primary: p(64, 76, 92, 112), secondary: p(32, 38, 46, 56) },
  barbarian_chop: { primary: p(16, 20, 24, 28, 32) },
  barbarian_crush: { primary: p(96, 100, 108, 120), secondary: p(64, 72, 84, 100) },
  barbarian_bloodshed: { primary: p(33) },
  // Разбойник
  rogue_merciless_strike: { primary: p(112, 116, 120, 124, 128) },
  rogue_elusive_jump: { primary: p(92, 96, 104, 112) },
  rogue_steel_flurry: { primary: p(115, 120, 135, 150) },
  rogue_poison_blades: { primary: p(28, 32, 40, 48) },
  rogue_ricochet: { primary: p(60, 64, 68, 76) },
  rogue_cunning_trick: { primary: p(120, 140, 170, 200) },
  rogue_bee_sting: { primary: p(40) },
  // Шаман
  shaman_ball_lightning: { primary: { base: MAGIC_BASE, ...p(110, 115, 120, 125, 130) } },
  shaman_earthquake: { primary: p(120, 125, 135, 145, 160) },
  shaman_lightning_shield: { primary: p(44, 48, 56, 64) },
  shaman_fire_totem: { primary: p(84, 88, 96, 108), secondary: p(16, 17, 19, 21) },
  shaman_storm_keeper: { primary: p(52) },
  // Охотник
  hunter_deadly_shot: { primary: p(80, 82, 84, 87, 90) },
  hunter_poisoned_arrow: { primary: p(26, 36, 40, 50, 56) },
  hunter_poison_bomb: { primary: p(40, 46, 54, 64) },
  hunter_stunning_shot: { primary: p(108, 116, 128, 144) },
  hunter_pathfinder_arrow: { primary: p(100, 104, 112, 124) },
  hunter_forester_trap: { primary: p(75, 85, 95, 110) },
  // Вождь
  chieftain_spirit_strike: { primary: { physical: by([72, 75, 81, 90, 96]), magic: by([100, 104, 108, 116, 124]) } },
  chieftain_eagle_gaze: { primary: p(24, 32, 36, 40, 48), secondary: p(8, 12, 16, 20, 24) },
  chieftain_wolf_speed: { primary: p(68, 73, 83, 97, 116), secondary: p(20, 24, 28, 32, 36) },
  chieftain_plague_curse: { primary: { physical: by([8, 9, 11, 14]), magic: by([10, 12, 15, 18]) } },
  chieftain_frenzy: { primary: p(32, 32, 36, 36) },
  chieftain_diving_army: { primary: p(28, 36, 40, 48) },
  // Рыцарь смерти
  death_knight_death_thorn: { primary: { base: PHYS_BASE, ...p(120, 125, 130, 135, 140) }, secondary: p(44, 50, 56, 66, 76) },
  death_knight_dark_breath: { primary: { base: MAGIC_BASE, ...p(110, 120, 130, 145, 160) } },
  death_knight_steel_hurricane: { primary: { physical: by([105, 110, 120, 135]), magic: by([130, 140, 155, 175]) } },
  death_knight_sharp_shadow: { primary: p(85, 100, 120, 144) },
  death_knight_knight_curse: { primary: p(100, 115, 135, 160), secondary: p(44, 52, 60, 68) },
  // Некромант
  necromancer_poison_spit: { primary: { base: MAGIC_BASE, ...p(110, 115, 120, 125, 130) }, secondary: { base: by([10, 18, 26, 35, 45]), ...p(20, 25, 30, 35, 40) } },
  necromancer_poison_shield: { primary: p(25, 30, 35, 40) },
  necromancer_infection: { primary: p(135, 145, 160, 180) },
  necromancer_acid_rain: { primary: p(30, 35, 40, 45) },
  // Чернокнижник
  warlock_dark_arrow: { primary: p(99, 103, 107, 112, 117) },
  warlock_life_drain: { primary: p(34, 39, 44, 51, 58) },
  warlock_dark_puddle: { primary: p(13, 17, 21, 26, 31) },
  warlock_shadow_sphere: { primary: p(100, 120, 140, 168) },
  warlock_corruption: { primary: p(60, 65, 70, 80) },
  // Заклинатель
  charmer_dark_prism: {
    primary: { magicBase: MAGIC_BASE, magic: by([120, 125, 130, 135, 140]), physicalBase: PHYS_BASE, physical: by([105, 110, 115, 120, 125]) },
  },
  charmer_oppression: { primary: { base: MAGIC_BASE, ...p(65, 70, 75, 85, 100) } },
  charmer_call: { primary: p(36, 44, 52, 60, 68) },
  charmer_chaos_help: { primary: p(44, 52, 60, 72) },
  charmer_otherworld_fire: { primary: p(60, 65, 75, 90) },
  // Жнец
  reaper_evisceration: { primary: p(92, 96, 100, 104, 112) },
  reaper_otherworld_dash: { primary: p(25, 30, 35, 40, 45) },
  reaper_annihilation: { primary: p(96, 116, 136, 160) },
  reaper_hell_hand: { primary: p(55, 65, 75, 90) },
  reaper_chaos_explosion: { primary: p(108, 116, 128, 144) },
};
