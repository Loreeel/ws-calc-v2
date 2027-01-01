/**
 * Боевое поведение навыков для модели ротации (rotation.ts): что происходит при применении и сколько длится.
 *
 * Урон здесь не заводится — его считает formulas.ts по навыку калькулятора. Тут только то, чего в формулах нет:
 * сколько ударов и тиков, длительности, какой бафф или дебафф включается. Числа по уровням берутся из описаний
 * навыков игры (SKILL_ARGS, tools/import-skill-args.mjs): `a(8)` — это «%8» в описании навыка `game`.
 *
 * Бой — одна неподвижная цель, персонаж стоит рядом. Не заведены навыки, которые в таком бою урона не дают или
 * чей урон зависит от чужих атак: «Щит молний», «Контратака», «Песнь гнева», «Неуловимая угроза», «Рывок»,
 * «Потусторонний рывок» (только в обличии демона), «Насмешка судьбы» и другие активные навыки серий.
 */
export type Num = number | { arg: number };
const a = (arg: number): Num => ({ arg });

/** Оружие и доспехи, от которых зависит эффект */
export type GearNeed = "shield" | "twoHanded" | "oneHanded" | "staff";
/** «за каждый экипированный …»: во сколько раз взять прибавку */
export type PerWeapon = "dagger" | "sword" | "axe";

export type Part = "primary" | "secondary";

export type Effect =
  /** Мгновенный урон: n ударов, через delay сек. после применения, с шагом gap */
  | { do: "hit"; part?: Part; n?: Num; delay?: Num; gap?: number; need?: GearNeed }
  /**
   * Периодический урон: тик раз в every сек. в течение dur. max — сколько эффектов держится на цели сразу (по умолчанию
   * один: повторное применение обновляет его). chance "crit" — накладывается с шансом крита.
   */
  | { do: "dot"; part?: Part; every: number; dur: Num; delay?: Num; max?: number; tag?: "bleed"; chance?: "crit"; need?: "gaze" }
  /** Следующая автоатака наносит ещё и это */
  | { do: "next"; then: Effect[]; need?: GearNeed }
  /** Бафф персонажа или дебафф цели на dur сек. */
  | { do: "buff"; dur: Num; buff: Buff };

export interface StatBonus {
  stat: "crit" | "cooldown" | "attackSpeed" | "accuracy" | "penetrationPower" | "autoAttackPower" | "skillPower" | "critDamagePower";
  value: Num;
  per?: PerWeapon;
  need?: GearNeed;
  /** Взят узел дерева «<дерево>:<талант>» */
  node?: string;
}

export interface Buff {
  /** Таланты калькулятора, которые действуют, пока висит бафф */
  talents?: string[];
  /** Прибавки, которых в талантах калькулятора нет */
  stats?: StatBonus[];
  /** Дебафф цели: id из WS_TARGET_DEBUFFS */
  debuff?: string;
  /** Под баффом каждая автоатака бьёт ещё и этой частью навыка */
  autoHit?: Part;
  /** Под баффом автоатаки и мгновенные удары с этим шансом (%) бьют ещё и этой частью */
  procHit?: { part: Part; chance: Num };
  /** «Смертельный взгляд»: условие для отравления «Ядовитого плевка» */
  gaze?: true;
}

export interface RotationSkill {
  /** Навык калькулятора; нет — у навыка нет урона */
  skill?: string;
  /** id навыка в игре: перезарядка, числа, уровень */
  game: number;
  name: string;
  /** Навык постоянного действия или пассивный: ротация его не применяет */
  passive?: Buff;
  cast?: Effect[];
  need?: GearNeed;
  /** Урон больше (DamageFormula.conditional), если на цели есть кровотечение или яд */
  bleedBonus?: "condition" | "stacks";
  /** Оглушает цель («Учения Харада») */
  stuns?: true;
  /** Перезарядка не зависит от параметра «Перезарядка навыков» (видно в записях) */
  fixedCooldown?: true;
  /** Стихия Мага («Сила стихий») */
  element?: ("fire" | "nature" | "arcane")[];
}

/** Срабатывания от мгновенных ударов и автоатак, отдельные от навыков */
export interface Proc {
  skill: string;
  /** Узел дерева, который должен быть взят (ключи «дерево:талант»); нет — действует всегда */
  node?: number;
  chance: number;
  /** Только от этих навыков; нет — от всех мгновенных ударов и автоатак */
  from?: string[];
  dot?: { every: number; dur: number; max: number };
  /** Только пока висит бафф навыка игры */
  during?: number;
}

const hit: Effect = { do: "hit" };
const buff = (dur: Num, b: Buff): Effect => ({ do: "buff", dur, buff: b });
const S = (stat: StatBonus["stat"], value: Num, x: Partial<StatBonus> = {}): StatBonus => ({ stat, value, ...x });

export const ROTATION_SKILLS: Record<string, RotationSkill[]> = {
  mage: [
    { skill: "mage_fireball", game: 56, name: "Огненный шар", cast: [hit], element: ["fire"] },
    { skill: "mage_time_warp", game: 57, name: "Искажение времени", cast: [hit], element: ["arcane"] },
    { skill: "mage_stone_shards", game: 58, name: "Каменные осколки", cast: [hit], element: ["nature"] },
    {
      // 6 тиков зоны и ещё 6 «поджога» после неё (проверено игроком, ../ws-dd-counter, docs/theorycraft/mage)
      skill: "mage_blazing_ground", game: 86, name: "Пламенеющая земля", element: ["fire"],
      cast: [{ do: "dot", every: 1, dur: a(6), max: 9 }, { do: "dot", every: 1, dur: a(2), delay: a(6) }],
    },
    { skill: "mage_ice_arrow", game: 122, name: "Ледяная стрела", cast: [hit], element: ["nature", "fire"] },
    { skill: "mage_raging_flame", game: 165, name: "Яростное пламя", fixedCooldown: true, element: ["fire"], cast: [hit, buff(a(8), { debuff: "mage_raging_flame" })] },
    {
      game: 113, name: "Глаз дракона", element: ["arcane"],
      // «Избыточная энергия» (14:204): +14% силы навыков
      cast: [buff(a(4), { talents: ["mage_dragon_eye"], stats: [S("skillPower", 14, { node: "14:204" })] })],
    },
    { skill: "mage_overload", game: 123, name: "Перегрузка", passive: {} },
    { skill: "mage_fire_aura", game: 383, name: "Аура огня", passive: {} },
  ],
  paladin: [
    { skill: "paladin_cleansing", game: 39, name: "Очищение", cast: [hit, { do: "dot", part: "secondary", every: 2, dur: a(7) }] },
    { skill: "paladin_solar_seal", game: 106, name: "Солнечная печать", cast: [hit] },
    // Период растёт на 15% за каждую атакованную цель — с одной целью 1.15 сек.
    { skill: "paladin_harad_banner", game: 103, name: "Знамя Харада", cast: [{ do: "dot", every: 1.15, dur: a(6) }, buff(a(6), { debuff: "paladin_harad_banner" })] },
    { skill: "paladin_harad_call", game: 124, name: "Призыв Харада", cast: [hit] },
    { skill: "paladin_stunning_blow", game: 125, name: "Ошеломительный удар", cast: [hit], need: "shield" },
    { skill: "paladin_prayer", game: 385, name: "Молитва паладина", cast: [{ do: "next", then: [hit] }] },
    { game: 85, name: "Иллюминация", cast: [buff(a(3), { debuff: "debuff_85" })] },
    { game: 46, name: "Аура света", passive: { stats: [S("accuracy", a(4))] } },
  ],
  priest: [
    { skill: "priest_tears_of_harad", game: 67, name: "Слёзы Харада", cast: [hit] },
    { skill: "priest_word_of_power", game: 66, name: "Слово силы", cast: [buff(a(4), { debuff: "priest_word_of_power" }), { do: "hit", delay: a(4) }] },
    { skill: "priest_retribution", game: 110, name: "Расплата", cast: [hit] },
    { skill: "priest_mystical_mark", game: 163, name: "Мистическая метка", cast: [buff(a(2), { debuff: "priest_mystical_mark" }), { do: "hit", delay: a(2) }] },
    { skill: "priest_light_judgment", game: 571, name: "Кара света", cast: [hit] },
    { game: 136, name: "Помощь богов", cast: [buff(a(3), { talents: ["priest_divine_help"] })] },
    { game: 87, name: "Аура доблести", passive: { talents: ["priest_valor_aura"] } },
  ],
  seeker: [
    { skill: "seeker_slash", game: 208, name: "Рассекание", cast: [hit, { do: "dot", part: "secondary", every: 2, dur: a(4), tag: "bleed" }] },
    { skill: "seeker_dangerous_strike", game: 219, name: "Опасный удар", cast: [hit, { do: "dot", part: "secondary", every: 3, dur: a(7), max: 9, tag: "bleed" }] },
    { skill: "seeker_crushing_blow", game: 224, name: "Дробящий удар", cast: [{ do: "dot", every: 2, dur: a(5), tag: "bleed" }] },
    { skill: "seeker_bloodlust", game: 241, name: "Жажда крови", cast: [hit], bleedBonus: "stacks" },
    { skill: "seeker_draining_strike", game: 389, name: "Истощающий удар", cast: [hit] },
    { skill: "seeker_attack_instinct", game: 573, name: "Инстинкт атаки", cast: [buff(a(1), { autoHit: "primary" })] },
    {
      game: 210, name: "Воодушевление",
      cast: [buff(a(2), { talents: ["seeker_inspiration"], stats: [S("attackSpeed", a(3), { per: "dagger" }), S("cooldown", a(4), { need: "twoHanded" })] })],
    },
    { game: 225, name: "Притяжение", cast: [buff(a(2), { debuff: "debuff_225" })] },
    { game: 211, name: "Ожесточение", passive: { talents: ["seeker_hardening_2h_skill", "seeker_hardening_daggers_skill"] } },
    { game: 221, name: "Солнечная мощь", passive: { talents: ["seeker_solar_might"] } },
    { game: 240, name: "Внутренняя ярость", passive: { talents: ["seeker_inner_rage"] } },
  ],
  templar: [
    { skill: "templar_censure", game: 594, name: "Порицание", cast: [hit, { do: "next", then: [{ do: "hit", part: "secondary" }], need: "shield" }] },
    { skill: "templar_whirlwind_of_repentance", game: 595, name: "Вихрь покаяния", cast: [hit] },
    { skill: "templar_forbidden_technique", game: 608, name: "Запрещённый приём", cast: [hit], stuns: true },
    { skill: "templar_life_particle", game: 624, name: "Частица жизни", cast: [hit, { do: "dot", part: "secondary", every: 2.5, dur: a(2), max: 4 }] },
    { skill: "templar_onslaught", game: 626, name: "Натиск", cast: [hit] },
    { skill: "templar_solar_brand", game: 625, name: "Солнечное клеймо", cast: [hit] },
    { skill: "templar_haradan_teachings", game: 604, name: "Учения Харада", passive: {} },
    { game: 597, name: "Благодать", cast: [buff(a(3), { talents: ["templar_grace"] })] },
    { game: 623, name: "Сила небес", passive: { stats: [S("penetrationPower", a(3), { need: "staff" })] } },
  ],
  blade_dancer: [
    { skill: "bd_lightning_strike", game: 13, name: "Молниеносный удар", cast: [hit] },
    { skill: "bd_whirlwind_blade", game: 213, name: "Лезвие вихря", cast: [hit], bleedBonus: "condition" },
    { skill: "bd_hamstring", game: 14, name: "Подрезать сухожилие", cast: [{ do: "dot", every: 2, dur: a(6), tag: "bleed" }] },
    { skill: "bd_sonic_strike", game: 114, name: "Звуковой удар", cast: [{ do: "dot", every: 3, dur: a(1), tag: "bleed" }] },
    { skill: "bd_storm_of_strikes", game: 191, name: "Ураган ударов", cast: [{ do: "hit", n: a(1) }] },
    {
      game: 133, name: "Просветление",
      cast: [buff(a(3), {
        talents: ["bd_enlightenment"],
        stats: [
          S("attackSpeed", a(4), { per: "dagger" }), S("accuracy", a(5), { per: "dagger" }),
          S("attackSpeed", a(6), { per: "sword" }), S("cooldown", a(2), { per: "sword" }),
          S("cooldown", a(7), { per: "axe" }), S("accuracy", a(8), { per: "axe" }),
        ],
      })],
    },
    {
      game: 167, name: "Мощь клинков",
      passive: {
        talents: ["bd_blade_power_swords", "bd_blade_power_axes", "bd_blade_power_sword_axe"],
        stats: [S("autoAttackPower", a(1), { per: "dagger" }), S("autoAttackPower", a(2), { per: "sword" })],
      },
    },
  ],
  ranger: [
    { skill: "ranger_powerful_shot", game: 36, name: "Мощный выстрел", cast: [hit] },
    { skill: "ranger_fiery_arrows", game: 90, name: "Огненные стрелы", cast: [hit, { do: "dot", part: "secondary", every: 2, dur: a(8) }] },
    { skill: "ranger_arrow_rain", game: 107, name: "Град стрел", cast: [hit] },
    { skill: "ranger_bow_strike", game: 187, name: "Удар луком", cast: [hit] },
    { skill: "ranger_vengeful_shot", game: 584, name: "Мстительный выстрел", cast: [hit, { do: "dot", part: "secondary", every: 2, dur: a(5), tag: "bleed" }] },
    { skill: "ranger_explosive_trap", game: 104, name: "Взрывная ловушка", cast: [hit] },
    { skill: "ranger_blessing", game: 43, name: "Благословение рейнджера", cast: [buff(a(2), { procHit: { part: "primary", chance: a(1) } })] },
    { game: 126, name: "Прицельная стрельба", passive: { talents: ["ranger_aimed_shooting"] } },
    { game: 387, name: "Пронзающий гнев", passive: { talents: ["ranger_piercing_wrath"], stats: [S("crit", a(8))] } },
    // До 5 эффектов; набираются за первые секунды боя
    { game: 164, name: "Озлобленность", passive: { stats: [1, 2, 3, 4, 5].map(() => S("attackSpeed", a(1))) } },
  ],
  druid: [
    { skill: "druid_lightning", game: 30, name: "Молния", cast: [hit] },
    { skill: "druid_water_force", game: 137, name: "Сила воды", cast: [hit] },
    { skill: "druid_insect_swarm", game: 29, name: "Рой насекомых", cast: [{ do: "dot", every: 2, dur: a(6) }] },
    { skill: "druid_whirlwind", game: 101, name: "Смерч", cast: [{ do: "dot", every: 2, dur: a(1), max: 3 }] },
    { skill: "druid_elemental_support", game: 381, name: "Поддержка стихии", cast: [{ do: "dot", every: 3, dur: a(2), max: 3 }] },
    { game: 111, name: "Тайная связь", cast: [buff(a(2), { stats: [S("penetrationPower", a(3))] })] },
    { game: 132, name: "Живительный поток", passive: { stats: [S("cooldown", a(4))] } },
  ],
  warden: [
    { skill: "warden_powerful_strike", game: 203, name: "Мощный удар", cast: [hit] },
    { skill: "warden_powerful_lunge", game: 228, name: "Мощный выпад", cast: [hit] },
    { skill: "warden_shield_throw", game: 230, name: "Бросок щита", cast: [hit], need: "shield" },
    { game: 581, name: "Кража силы", cast: [buff(a(3), { stats: [S("autoAttackPower", a(2)), S("attackSpeed", a(4))] })] },
    { game: 243, name: "Подмена", cast: [buff(a(5), { debuff: "debuff_243" })] },
  ],
  beastmaster: [
    { skill: "beastmaster_moon_touch", game: 777, name: "Лунное касание", cast: [hit] },
    { skill: "beastmaster_chain_lightning", game: 780, name: "Цепная молния", cast: [hit] },
    { skill: "beastmaster_moonlight", game: 785, name: "Лунный свет", cast: [{ do: "dot", every: 2, dur: a(3), max: 3 }] },
    { skill: "beastmaster_forest_aura", game: 786, name: "Аура леса", cast: [{ do: "dot", every: 2, dur: a(1) }] },
    { game: 784, name: "Двойная концентрация", cast: [buff(a(1), { talents: ["beastmaster_double_concentration"], stats: [1, 2, 3, 4].map(() => S("cooldown", a(3))) })] },
    { game: 787, name: "Благословение луны", cast: [buff(a(1), { stats: [S("crit", a(2)), S("penetrationPower", a(3))] })] },
  ],
  barbarian: [
    { skill: "barbarian_power_strike", game: 7, name: "Сильный удар", cast: [hit] },
    { skill: "barbarian_chop", game: 6, name: "Рубящий удар", cast: [{ do: "dot", every: 3, dur: a(4), tag: "bleed" }] },
    { skill: "barbarian_shield_strike", game: 105, name: "Удар щитом", cast: [hit], need: "shield" },
    { skill: "barbarian_crush", game: 119, name: "Сокрушение", cast: [hit], bleedBonus: "condition" },
    { skill: "barbarian_fierce_shout", game: 377, name: "Яростный крик", cast: [hit, { do: "dot", part: "secondary", every: 2, dur: a(2), tag: "bleed" }] },
    { game: 100, name: "Боевое неистовство", cast: [buff(a(4), { talents: ["barbarian_battle_frenzy"] })] },
    { game: 572, name: "Сила берсерка", passive: { talents: ["barbarian_berserk_2h", "barbarian_berserk_1h"] } },
  ],
  rogue: [
    { skill: "rogue_merciless_strike", game: 18, name: "Безжалостная атака", cast: [hit] },
    { skill: "rogue_elusive_jump", game: 83, name: "Неуловимый прыжок", cast: [hit], bleedBonus: "condition" },
    { skill: "rogue_steel_flurry", game: 315, name: "Стальной шквал", cast: [hit] },
    // Метка bleed здесь — «Отравление» клинков: «Неуловимый прыжок» по такой цели сильнее
    { skill: "rogue_poison_blades", game: 109, name: "Ядовитые клинки", cast: [{ do: "next", then: [{ do: "dot", every: 3, dur: a(7), tag: "bleed" }] }] },
    { skill: "rogue_ricochet", game: 120, name: "Рикошет", cast: [hit] },
    { skill: "rogue_cunning_trick", game: 577, name: "Хитрейший приём", cast: [hit] },
    { game: 17, name: "Метка ассасина", cast: [buff(a(1), { talents: ["rogue_assassin_mark"] })] },
    {
      game: 121, name: "Истребление",
      cast: [buff(a(5), { stats: [S("attackSpeed", a(1), { per: "dagger" }), S("attackSpeed", a(2), { per: "sword" }), S("cooldown", a(3), { per: "sword" }), S("cooldown", a(4), { per: "axe" })] })],
    },
    { game: 190, name: "Беспощадность", passive: { talents: ["rogue_ruthlessness"] } },
    { game: 388, name: "Взбешённость", passive: { talents: ["rogue_frenzy"], stats: [S("crit", a(1))] } },
  ],
  shaman: [
    { skill: "shaman_ball_lightning", game: 25, name: "Шаровая молния", cast: [hit] },
    { skill: "shaman_earthquake", game: 24, name: "Землетрясение", cast: [hit] },
    {
      skill: "shaman_fire_totem", game: 102, name: "Огненный тотем",
      cast: [{ do: "dot", every: 2, dur: a(5) }, { do: "dot", part: "secondary", every: 1, dur: a(5), chance: "crit" }],
    },
    { game: 140, name: "Ритуал племени", cast: [buff(a(2), { talents: ["shaman_tribe_ritual"] })] },
    { game: 141, name: "Энергетическое поле", passive: { stats: [S("cooldown", a(6))] } },
    { game: 182, name: "Сила земли", passive: { stats: [1, 2, 3, 4, 5].map(() => S("crit", a(2))) } },
  ],
  hunter: [
    { skill: "hunter_deadly_shot", game: 198, name: "Смертельный выстрел", cast: [hit] },
    { skill: "hunter_poisoned_arrow", game: 202, name: "Отравленная стрела", cast: [{ do: "dot", every: 3, dur: a(7), max: 9 }] },
    { skill: "hunter_poison_bomb", game: 214, name: "Ядовитая шашка", cast: [{ do: "dot", every: 3, dur: a(2) }] },
    { skill: "hunter_stunning_shot", game: 215, name: "Ошеломительный выстрел", cast: [hit] },
    { skill: "hunter_pathfinder_arrow", game: 244, name: "Стрела следопыта", cast: [hit] },
    { skill: "hunter_forester_trap", game: 583, name: "Ловушка лесника", cast: [hit] },
    { game: 216, name: "Горные инстинкты", cast: [buff(a(2), { talents: ["hunter_mountain_instincts"] })] },
    { game: 200, name: "Боевая стойка", passive: { talents: ["hunter_battle_stance"], stats: [S("crit", a(2))] } },
    { game: 238, name: "Метка охотника", passive: { talents: ["hunter_mark"] } },
  ],
  chieftain: [
    { skill: "chieftain_spirit_strike", game: 599, name: "Удар духов", cast: [hit] },
    {
      skill: "chieftain_eagle_gaze", game: 600, name: "Взгляд орла",
      cast: [hit, { do: "dot", every: 2, dur: a(3) }, { do: "dot", part: "secondary", every: 2, dur: a(5), chance: "crit", tag: "bleed" }],
    },
    { skill: "chieftain_wolf_speed", game: 602, name: "Волчья прыть", cast: [{ do: "next", then: [hit, { do: "dot", part: "secondary", every: 2, dur: a(6) }] }] },
    { skill: "chieftain_plague_curse", game: 611, name: "Чумное проклятье", cast: [{ do: "dot", every: 1, dur: a(4) }, buff(a(4), { debuff: "chieftain_plague_curse" })] },
    { skill: "chieftain_diving_army", game: 612, name: "Пикирующее войско", cast: [{ do: "dot", every: 1, dur: a(2) }] },
    { skill: "chieftain_frenzy", game: 628, name: "Остервенение", cast: [hit] },
    { game: 627, name: "Звериный гнев", cast: [buff(a(3), { talents: ["chieftain_beast_wrath"] })] },
    { game: 614, name: "Кошачьи рефлексы", passive: { talents: ["chieftain_cat_reflexes"], stats: [S("crit", a(3))] } },
  ],
  necromancer: [
    { skill: "necromancer_poison_spit", game: 72, name: "Ядовитый плевок", cast: [hit, { do: "dot", part: "secondary", every: 2, dur: a(7), need: "gaze" }] },
    { game: 71, name: "Смертельный взгляд", cast: [buff(a(2), { gaze: true })] },
    { skill: "necromancer_infection", game: 108, name: "Заражение", cast: [buff(a(4), { debuff: "necromancer_infection" }), { do: "hit", delay: a(4) }] },
    { skill: "necromancer_acid_rain", game: 171, name: "Кислотный ливень", cast: [{ do: "dot", every: 1, dur: a(6), max: 2 }, { do: "dot", every: 1, dur: a(7), delay: a(6) }] },
    // Тотем раз в 3 сек. призывает скелета, скелеты бьют раз в 2.5 сек. — до 4 одновременно с одного тотема
    { skill: "necromancer_dead_soldier", game: 582, name: "Мёртвый солдат", cast: [0, 3, 6, 9].map((delay): Effect => ({ do: "dot", every: 2.5, dur: a(10), delay, max: 9 })) },
    { skill: "necromancer_poison_shield", game: 96, name: "Ядовитый щит", cast: [{ do: "dot", every: 2, dur: a(6) }] },
    { game: 188, name: "Тёмная сила", passive: { talents: ["necromancer_dark_power"] } },
  ],
  warlock: [
    { skill: "warlock_dark_arrow", game: 61, name: "Стрела мрака", cast: [hit] },
    { skill: "warlock_life_drain", game: 65, name: "Вытягивание жизни", cast: [{ do: "dot", every: 2, dur: a(6) }] },
    { skill: "warlock_dark_puddle", game: 64, name: "Лужа мрака", cast: [{ do: "dot", every: 1, dur: a(6), max: 9 }, { do: "dot", every: 1, dur: a(2), delay: a(6) }] },
    { skill: "warlock_shadow_sphere", game: 94, name: "Теневая сфера", cast: [hit] },
    { skill: "warlock_corruption", game: 117, name: "Порча", cast: [{ do: "dot", every: 1.5, dur: a(6) }] },
    { game: 130, name: "Гримуар", cast: [buff(a(3), { debuff: "debuff_130" })] },
    { game: 576, name: "Зона слабости", cast: [buff(a(1), { debuff: "debuff_576" })] },
    { game: 145, name: "Сила покоя", passive: { talents: ["warlock_peace_power"], stats: [S("crit", a(1))] } },
  ],
  death_knight: [
    // «Шип смерти» срабатывает, когда цель атакует: до 3 раз за 8 сек.
    { skill: "death_knight_death_thorn", game: 49, name: "Шип смерти", cast: [hit, { do: "hit", part: "secondary", n: 3, delay: 2, gap: 2 }] },
    { skill: "death_knight_dark_breath", game: 48, name: "Выдох мрака", cast: [{ do: "next", then: [hit] }] },
    { skill: "death_knight_steel_hurricane", game: 93, name: "Ураган стали", cast: [hit] },
    { skill: "death_knight_sharp_shadow", game: 128, name: "Острая тень", cast: [hit] },
    {
      skill: "death_knight_knight_curse", game: 580, name: "Проклятие рыцаря",
      cast: [buff(a(1), { debuff: "death_knight_knight_curse" }), { do: "hit", delay: a(1) }, { do: "dot", part: "secondary", every: 1.5, dur: a(6), delay: a(1), max: 2 }],
    },
    { game: 50, name: "Нити тьмы", cast: [buff(a(2), { debuff: "debuff_50" })] },
    { game: 184, name: "Аура ненависти", cast: [buff(a(3), { talents: ["death_knight_hatred_aura"] })] },
  ],
  charmer: [
    { skill: "charmer_dark_prism", game: 193, name: "Тёмная призма", cast: [hit] },
    { skill: "charmer_oppression", game: 197, name: "Угнетение", cast: [hit] },
    { skill: "charmer_call", game: 196, name: "Вызов", cast: [{ do: "dot", every: 2.5, dur: a(2), max: 3 }] },
    { skill: "charmer_chaos_help", game: 236, name: "Помощь хаоса", cast: [{ do: "dot", every: 3.5, dur: a(2) }] },
    { skill: "charmer_otherworld_fire", game: 234, name: "Потусторонний огонь", cast: [hit, { do: "hit", n: a(9), delay: 2, gap: 2 }] },
    { game: 232, name: "Потустороннее благословение", cast: [buff(a(4), { talents: ["charmer_otherworld_blessing"] })] },
    { game: 195, name: "Слабость", cast: [buff(a(3), { debuff: "debuff_195" })] },
    { game: 235, name: "Око тьмы", cast: [buff(a(3), { talents: ["charmer_dark_eye"] })] },
  ],
  reaper: [
    { skill: "reaper_evisceration", game: 762, name: "Потрошение", cast: [hit] },
    { skill: "reaper_annihilation", game: 769, name: "Аннигиляция", cast: [hit] },
    { skill: "reaper_hell_hand", game: 770, name: "Длань преисподней", cast: [hit] },
    { skill: "reaper_chaos_explosion", game: 772, name: "Взрыв хаоса", cast: [hit] },
    { game: 764, name: "Снисхождение хаоса", cast: [buff(a(1), { talents: ["reaper_chaos_gifts"], stats: [S("crit", a(2))] })] },
    { game: 767, name: "Превознесение", passive: { talents: ["reaper_exaltation"] } },
  ],
};

/** Срабатывания от талантов и навыков-аур. Мага «Аура огня» и «Перегрузка» — отдельно в rotation.ts */
export const ROTATION_PROCS: Record<string, Proc[]> = {
  mage: [{ skill: "mage_magic_phantom", node: 1116, chance: 14, from: ["mage_fireball", "mage_ice_arrow", "mage_raging_flame"] }],
  barbarian: [{ skill: "barbarian_bloodletting", node: 369, chance: 25, dot: { every: 2, dur: 8, max: 4 } }],
  shaman: [{ skill: "shaman_storm_keeper", node: 394, chance: 40 }],
  hunter: [{ skill: "hunter_poisoned_tip", node: 167, chance: 30, dot: { every: 3, dur: 9, max: 1 }, during: 216 }],
};

/** Интервал автоатаки оружия без «Скорости атаки», сек. — по виду оружия (equipment.ts, WEAPON_NAMES); форум игры */
export const WEAPON_INTERVAL: Record<number, number> = { 0: 1.7, 1: 2.0, 2: 3.2, 3: 2.2, 4: 3.2, 5: 2.4, 6: 3.2, 7: 3.4, 8: 3.1, 10: 3.3, 11: 3.9 };

/** Навыки серий доспехов (бонус 79): номер серии → навык за два предмета. Второй, за полную серию, — активный и не моделируется */
export const SET_SKILLS: Record<number, { talent: string }> = {
  210: { talent: "cloth_crushing_will" }, 211: { talent: "cloth_crushing_will" },
  212: { talent: "leather_unyielding_rage" }, 213: { talent: "leather_unyielding_rage" },
  214: { talent: "plate_thirst_for_life" }, 215: { talent: "plate_thirst_for_life" },
  382: { talent: "cloth_hex_breach" }, 383: { talent: "cloth_hex_breach" },
  384: { talent: "leather_tempered_weapon" }, 385: { talent: "leather_tempered_weapon" },
  386: { talent: "plate_iron_steadfastness" }, 387: { talent: "plate_iron_steadfastness" },
};
