/*
 * id игры для навыков, талантов и реликвий калькулятора — для переноса персонажа из ddmeter (transfer.ts).
 * Сопоставлено по названию со справочником игры (../ws-dd-counter, skills.csd / talents.csd /
 * skill_amplifier_items.csd); у всех совпадение единственное. Заглушки навыков не сопоставлены.
 */

/** Навык калькулятора → навык игры */
export const SKILL_GAME_IDS: Record<string, number> = {
  paladin_cleansing: 39,
  paladin_solar_seal: 106,
  paladin_harad_banner: 103,
  paladin_harad_call: 124,
  paladin_stunning_blow: 125,
  paladin_prayer: 385,
  mage_fireball: 56,
  mage_time_warp: 57,
  mage_stone_shards: 58,
  mage_blazing_ground: 86,
  mage_ice_arrow: 122,
  mage_overload: 123,
  mage_raging_flame: 165,
  mage_fire_aura: 383,
  priest_tears_of_harad: 67,
  priest_retribution: 110,
  priest_word_of_power: 66,
  priest_mystical_mark: 163,
  priest_light_judgment: 571,
  priest_elusive_threat: 95,
  seeker_slash: 208,
  seeker_dangerous_strike: 219,
  seeker_crushing_blow: 224,
  seeker_bloodlust: 241,
  seeker_draining_strike: 389,
  seeker_attack_instinct: 573,
  templar_censure: 594,
  templar_whirlwind_of_repentance: 595,
  templar_forbidden_technique: 608,
  templar_life_particle: 624,
  templar_onslaught: 626,
  templar_haradan_teachings: 604,
  templar_solar_brand: 625,
  bd_lightning_strike: 13,
  bd_whirlwind_blade: 213,
  bd_hamstring: 14,
  bd_sonic_strike: 114,
  bd_storm_of_strikes: 191,
  bd_counterattack: 127,
  ranger_powerful_shot: 36,
  ranger_fiery_arrows: 90,
  ranger_arrow_rain: 107,
  ranger_bow_strike: 187,
  ranger_vengeful_shot: 584,
  druid_lightning: 30,
  druid_water_force: 137,
  druid_insect_swarm: 29,
  druid_whirlwind: 101,
  druid_elemental_support: 381,
  warden_powerful_strike: 203,
  warden_powerful_lunge: 228,
  warden_shield_throw: 230,
  beastmaster_chain_lightning: 780,
  beastmaster_moon_touch: 777,
  beastmaster_forest_aura: 786,
  ranger_explosive_trap: 104,
  ranger_blessing: 43,
  beastmaster_moonlight: 785,
};

/** Навык калькулятора, который в игре — талант (навыки гильдий): уровень 1, если талант взят */
export const SKILL_GAME_TALENT_IDS: Record<string, number> = {
  mage_magic_phantom: 1116,
  warden_combat_healing: 448,
};

/**
 * Пассивный навык игры, который в калькуляторе разделён по оружию (Ожесточение): при переносе ставится тот талант,
 * чьё оружие экипировано («двуручное» — любое двуручное ближнего боя, «кинжалы» — кинжал в правой руке)
 */
export const TALENT_GAME_SKILL_WEAPON: Record<string, WeaponSpec> = {
  seeker_hardening_2h_skill: "twoHanded",
  seeker_hardening_daggers_skill: "dagger",
  bd_blade_power_swords: "swords",
  bd_blade_power_axes: "axes",
  bd_blade_power_sword_axe: "swordAxe",
};

/** Оружие в руках: двуручное, кинжал в правой, два одноручных меча, два топора, меч и топор */
export type WeaponSpec = "twoHanded" | "dagger" | "swords" | "axes" | "swordAxe";

/** Талант калькулятора, который в игре — навык (пассивные навыки класса): уровень — уровень навыка */
export const TALENT_GAME_SKILL_IDS: Record<string, number> = {
  mage_dragon_eye: 113,
  seeker_inspiration: 210,
  priest_valor_aura: 87,
  ranger_aimed_shooting: 126,
  bd_blade_power_swords: 167,
  bd_blade_power_axes: 167,
  bd_blade_power_sword_axe: 167,
  seeker_inner_rage: 240,
  seeker_solar_might: 221,
  seeker_hardening_2h_skill: 211,
  seeker_hardening_daggers_skill: 211,
  // Навыки серий доспехов — отмечаются, если серия надета; стаки — по умолчанию максимум. Условные эффекты
  // («Закалённое оружие» — после убийства, «Сокрушительная воля» при крите) отмечают вручную.
  cloth_crushing_will: 586,
  cloth_twist_of_fate: 478,
  cloth_hex_breach: 897,
  cloth_plague: 900,
  leather_unyielding_rage: 587,
  leather_deadly_illusion: 461,
  leather_guillotine: 901,
  plate_thirst_for_life: 588,
  plate_ancestors_might: 504,
  plate_iron_steadfastness: 896,
  plate_steel_whirlwind: 899,
  bd_parrying: 15,
  bd_enlightenment: 133,
  // Баффы с переключателем «Эффект на персонаже» (effect.toggle) и стаками: уровень — уровень навыка
  priest_divine_help: 136,
  templar_grace: 597,
  ranger_piercing_wrath: 387,
};

/** Только иконка навыка игры — для талантов, которые при переносе не отмечаются (условные эффекты) */
export const TALENT_SKILL_ICON_IDS: Record<string, number> = {
  crushing_will_rank2: 586,
  leather_tempered_weapon: 898,
};

