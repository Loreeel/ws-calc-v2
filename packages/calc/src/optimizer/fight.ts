/**
 * Модель боя с одной целью: сколько урона в минуту даёт сборка при заданном порядке навыков.
 *
 * Урон каждого удара и тика — из formulas.ts (getSkillDamageBreakdown) на том же состоянии калькулятора; здесь —
 * только время: перезарядка, темп, баффы, периодический урон, автоатаки. Считается средний ожидаемый урон без
 * случайных чисел, поэтому две сборки сравниваются без шума.
 *
 * Чего модель не знает: расход энергии, промахи мимо цели, перемещения, урон по нескольким целям, штраф второй руки,
 * срабатывания реликвий (кроме % урона, крита и пробивания), «Насмешку судьбы» и другие активные навыки серий.
 */
import { SKILL_ARGS } from "../data/skill-args";
import { WS_CLASSES } from "../data/classes";
import { SKILL_GAME_IDS, TALENT_GAME_SKILL_WEAPON, type WeaponSpec } from "../data/game-ids";
import { WS_TALENTS } from "../data/talents";
import { isTwoHanded, isWeapon, itemSub, type EquipmentIndex } from "../equipment";
import { freezeTalents, getCritDamageMultiplier, getEffectiveStats, getSkillDamageBreakdown, getTarget, type EffectiveStats } from "../formulas";
import { characterParamLines, characterParams, sandCooldown, type ParamLine } from "../params";
import { relicById } from "../relics";
import { bookParamEffects, gameBook } from "../books";
import { petTimedEffects, type GainTarget } from "../pet";
import { squadEffects, type Squad } from "../squad";
import type { CalcState } from "../state";
import { activeDebuffs, getDefenceInfo, isPlayerTarget, RESILIENCE_CAP } from "../target";
import type { Skill, Talent } from "../types";
import { ROTATION_PROCS, ROTATION_SKILLS, SET_SKILLS, WEAPON_INTERVAL, type Buff, type Effect, type GearNeed, type Num, type Part, type RotationSkill, type StatBonus } from "./rotation-data";

export type FightPlace = "land" | "water" | "sand";

export interface FightOptions {
  /** Длительность боя, сек. */
  duration: number;
  /** Время на одно применение навыка, сек. */
  pace: number;
  /** Урон питомцев и прочий постоянный урон в секунду: прибавляется к итогу */
  petDps: number;
  /** Уклонение цели, % */
  dodge: number;
  /** Прибавки вручную (питомцы, то, чего калькулятор не знает), пункты */
  extra: { crit: number; cooldown: number; attackSpeed: number };
  /** Где бой: под водой действует «Гнев глубин», в песках Альмахада — «Истощающий зной» и «Перезарядка навыков в песках» */
  place: FightPlace;
  /** Защита цели: из сборки («Цель») или по замерам боссов рейда (RAID_BOSSES) */
  boss: "build" | "raid34" | "raid33";
  /** «Устойчивость» монстра в песках, %: её снижает «Истощающий зной» */
  resilience: number;
  /** Противников в бою и здоровье группы, %: от них зависят групповые учебники */
  enemies: number;
  groupHp: number;
  /** Отряд: усиления от других игроков группы (squad.ts) */
  squad: Squad | null;
}

export const DEFAULT_FIGHT: FightOptions = {
  duration: 180,
  pace: 1.6,
  petDps: 0,
  dodge: 0,
  extra: { crit: 0, cooldown: 0, attackSpeed: 0 },
  place: "land",
  boss: "build",
  resilience: 0,
  enemies: 1,
  groupHp: 100,
  squad: null,
};

/** Уровни навыков: id навыка игры → уровень */
export type SkillLevels = Record<number, number>;

/** Порядок применения: первый готовый навык сверху */
export interface Policy {
  /** id навыков игры; навыков не из списка ротация не применяет */
  order: number[];
  /** Сколько секунд подождать навык, который стоит выше и вот-вот будет готов */
  hold: number;
}

export interface FightResult {
  /** Урон в минуту */
  dpm: number;
  dps: number;
  total: number;
  /** Урон по источникам: id навыка калькулятора, "auto" или "pet" */
  bySource: Record<string, number>;
  /** Применений навыков (id навыка игры → число) */
  casts: Record<number, number>;
  /** Первые применения: секунда и навык */
  timeline: { t: number; game: number }[];
}

/** Множители темпа для прогонов одного боя */
const PACE_SPREAD = [0.96, 1, 1.05];

const CRIT_CAP = 50;
const PENETRATION_CAP = 50;
const ACCURACY_CAP = 50;
const ATTACK_SPEED_CAP = 70;
/** Узлы «Возвышенный критический удар» и «Возвышенная пробивная способность»: прибавка к пределу за ранг */
const CRIT_CAP_NODES = [54], CRIT_CAP_STEP = 1;
const PENETRATION_CAP_NODES = [488, 534, 805], PENETRATION_CAP_STEP = 0.5;
/** Бонус «Ярость»: физ. и маг. сила +10% на 10 сек. */
const RAGE = { power: 10, duration: 10 };
const ELEMENTAL = { talent: "guild_of_almahada_elemental_power", part: 4, partTime: 12, full: 8, fullTime: 16 };
/** «Сокрушительная воля» (ткань 32 ур.): при крите маг. сила +30% на 10 сек., не чаще раза в 15 сек. */
const WILL = { talent: "crushing_will_rank2", duration: 10, every: 15, critPerStack: 4, stacks: 5 };

const nodeRank = (state: CalcState, node: number) =>
  Object.entries(state.treePicks ?? {}).reduce((sum, [k, r]) => (k.endsWith(`:${node}`) ? Math.max(sum, r) : sum), 0);

// ---------- Уровни навыков ----------

export const rotationSkills = (classId: string | null): RotationSkill[] => (classId && ROTATION_SKILLS[classId]) || [];

/** Навыки, уровня которых в сборке калькулятора нет: урона у них нет, на вкладке навыков их не выбрать */
export const manualLevelSkills = (classId: string | null): RotationSkill[] =>
  rotationSkills(classId).filter((s) => !s.skill && !buffsOf(s).some((b) => b.talents?.length));

/** Уровни навыков из сборки: навык калькулятора, талант калькулятора или дебафф цели; иначе 1 (первый уровень есть у всех) */
export function levelsOf(state: CalcState, extra: SkillLevels = {}): SkillLevels {
  const out: SkillLevels = {};
  for (const s of rotationSkills(state.classId)) {
    const talents = buffsOf(s).flatMap((b) => b.talents ?? []);
    const byTalent = Math.max(0, ...talents.map((t) => state.talents[t] ?? 0));
    const level = (s.skill && state.skillsConfig[s.skill]?.level) || byTalent || extra[s.game] || 1;
    out[s.game] = Math.min(level, SKILL_ARGS[s.game]!.levels);
  }
  return out;
}

const buffsOf = (s: RotationSkill): Buff[] => [
  ...(s.passive ? [s.passive] : []),
  ...(s.cast ?? []).flatMap((e) => (e.do === "buff" ? [e.buff] : [])),
];

/** Записать уровни в сборку: навыки и таланты калькулятора */
export function applyLevels(state: CalcState, levels: SkillLevels): void {
  state.skillsConfig = { ...state.skillsConfig };
  state.talents = { ...state.talents };
  for (const s of rotationSkills(state.classId)) {
    const level = levels[s.game];
    if (!level) continue;
    if (s.skill) state.skillsConfig[s.skill] = { ...(state.skillsConfig[s.skill] ?? { relics: [] }), level };
    for (const b of buffsOf(s)) {
      for (const t of b.talents ?? []) {
        // Разделённые по оружию — только тот, что уже взят
        if (TALENT_GAME_SKILL_WEAPON[t] && !state.talents[t]) continue;
        state.talents[t] = level;
      }
    }
  }
}

// ---------- Подготовка ----------

interface Weapons {
  /** Подтипы оружия в руках */
  subs: number[];
  specs: Set<WeaponSpec>;
  shield: boolean;
  /** Автоатака бьёт магической силой */
  magicAuto: boolean;
}

function weaponsOf(state: CalcState, idx: EquipmentIndex | null): Weapons | null {
  const row = (slot: number) => (idx && state.gear?.[slot] ? idx.item(state.gear[slot]!.item) : undefined);
  const main = row(2), off = row(4);
  if (!main || !isWeapon(main)) return null;
  const subs = [itemSub(main), ...(off && isWeapon(off) ? [itemSub(off)] : [])];
  const specs = new Set<WeaponSpec>([isTwoHanded(subs[0]!) ? "twoHanded" : "oneHanded"]);
  if (subs[0] === 0) specs.add("dagger");
  if (subs[0] === 1 && subs[1] === 1) specs.add("swords");
  if (subs[0] === 3 && subs[1] === 3) specs.add("axes");
  if (subs.includes(1) && subs.includes(3)) specs.add("swordAxe");
  return { subs, specs, shield: !!off && !isWeapon(off), magicAuto: main[6].includes(9) };
}

/** Часть, готовая к исполнению: навык сборки с числами его уровня */
interface Ready {
  def: RotationSkill;
  game: number;
  index: number;
  cooldown: number;
  effects: ReadyEffect[];
  /** Навык только ради баффа или единственного периодического эффекта: рано не обновляется */
  upkeep: number | null;
  stacks?: "condition" | "stacks";
}
type ReadyEffect =
  | { do: "hit"; key: number; n: number; delay: number; gap: number; skill: string }
  | { do: "dot"; key: number; every: number; dur: number; delay: number; max: number; bleed: boolean; byCrit: boolean; gaze: boolean; id: number; skill: string }
  | { do: "next"; then: ReadyEffect[] }
  | { do: "buff"; dur: number; id: number };

interface ReadyBuff {
  stats: Partial<Record<StatBonus["stat"], number>>;
  talents: string[];
  debuff?: string;
  level: number;
  autoHit?: { key: number; skill: string };
  procHit?: { key: number; chance: number; skill: string };
  gaze: boolean;
}

/** Урон одного источника (навык + часть) при данном наборе баффов и здоровье цели, с учётом крита и пронзания */
type DamageKey = { skill: Skill; part: Part | "mirror"; mirrorOf?: string };

/** Сборка, подготовленная к прогонам: урон считается один раз на сочетание баффов, порядок навыков можно менять */
export class Fight {
  readonly options: FightOptions;
  readonly skills: Ready[] = [];
  /** Итоговые параметры без временных баффов (для показа) */
  readonly params: { crit: number; critCap: number; cooldown: number; attackSpeed: number; accuracy: number; /** С навыками, которые дают точность */ accuracyBuffed: number; penetration: number; penetrationCap: number; piercing: number; /** Во сколько раз пронзившая автоатака сильнее обычной */ pierceGain: number; rage: number; assistance: number; subjugation: number; interval: number };

  private readonly state: CalcState;
  private readonly skillById: Map<string, Skill>;
  private readonly buffs: ReadyBuff[] = [];
  private readonly keys: DamageKey[] = [];
  private readonly table = new Map<number, number>();
  private readonly statsMemo = new Map<number, { state: CalcState; stats: EffectiveStats; crit: number; hitChance: number }>();
  private readonly hpClass: number[] = [];
  private readonly hpInputs: Record<string, number>[] = [];
  private readonly hpOf: number[] = [];
  private readonly critCap: number;
  private readonly penCap: number;
  private readonly baseStats: { crit: number; cooldown: number; attackSpeed: number; piercing: number };
  private readonly weapons: Weapons | null;
  private readonly elemental: boolean;
  private readonly pyromaniac: boolean;
  private readonly boulder: boolean;
  private readonly will: boolean;
  /** «Содействие»: во сколько раз дольше бафы на персонаже */
  private readonly longer: number;
  /** «Подчинение»: во сколько раз дольше дебафы на цели (периодический урон оно не удлиняет) */
  private readonly weaker: number;
  /** Множитель от «Устойчивости» монстра в песках */
  private readonly resisted: number;
  /** Отряд и питомцы: множитель всего урона; с шансом крита; урон критов; перезарядка с шансом крита; реликвии */
  private readonly boost = { damage: 1, damageByCrit: 0, critHits: 0, cooldownByCrit: 0, baseDamage: 0, skillCrit: 0 };
  /** Бафф «Сокрушительной воли» и стихий — биты после баффов навыков */
  private readonly willBit: number;
  private dotCount = 0;

  /**
   * lines — строки параметров от экипировки и деревьев (gearParamLines + узлы деревьев). Таланты и навыки берутся из
   * state, уровни навыков — из levels.
   */
  constructor(source: CalcState, levels: SkillLevels, lines: ParamLine[], idx: EquipmentIndex | null, options: FightOptions) {
    this.options = options;
    const state: CalcState = {
      ...source,
      talents: { ...source.talents },
      talentInputs: { ...source.talentInputs },
      skillsConfig: { ...source.skillsConfig },
      targetDebuffs: { ...source.targetDebuffs },
      groupDebuffs: { ...source.groupDebuffs },
      derivedStats: { ...source.derivedStats },
    };
    this.state = state;
    const cls = WS_CLASSES.find((c) => c.id === state.classId);
    this.skillById = new Map((cls?.skills ?? []).map((s) => [s.id, s]));
    const talentDefs: Talent[] = (state.classId && WS_TALENTS[state.classId]) || [];
    this.weapons = weaponsOf(state, idx);
    const defs = rotationSkills(state.classId);

    // Таланты под оружием: действуют только те, что подходят к оружию в руках
    for (const s of defs) {
      for (const t of buffsOf(s).flatMap((b) => b.talents ?? [])) {
        const needs = TALENT_GAME_SKILL_WEAPON[t];
        if (!needs) continue;
        if (this.weapons ? this.weapons.specs.has(needs) : state.talents[t]) state.talents[t] = levels[s.game] ?? 1;
        else delete state.talents[t];
      }
    }

    // Навыки серий — по надетым предметам
    if (idx && state.gear) {
      const worn = new Map<number, number>();
      for (const p of Object.values(state.gear)) {
        const set = idx.item(p.item)?.[8];
        if (set) worn.set(set, (worn.get(set) ?? 0) + 1);
      }
      for (const { talent } of Object.values(SET_SKILLS)) delete state.talents[talent];
      for (const [set, n] of worn) {
        const talent = SET_SKILLS[set]?.talent;
        // «Закалённое оружие» действует только после убийства — с одной целью в бою не бывает
        if (n < 2 || !talent || talent === "leather_tempered_weapon") continue;
        if (!talentDefs.some((t) => t.id === talent)) continue;
        state.talents[talent] = 1;
        delete state.talentInputs[talent];
      }
    }
    const willStacks = !!state.talents.cloth_crushing_will;
    this.will = willStacks && talentDefs.some((t) => t.id === WILL.talent);
    delete state.talents[WILL.talent];

    state.bookConditions = fightConditions(state, options.enemies);
    if (options.boss !== "build" && !isPlayerTarget(state.targetId)) state.raidBosses = options.boss;
    if (options.place !== "water") {
      delete state.derivedStats!.depthsWrath;
      state.stats = { ...state.stats, depthsWrath: 0 };
    }

    this.elemental = !!state.talents[ELEMENTAL.talent];
    delete state.talents[ELEMENTAL.talent];
    this.pyromaniac = !!state.talents.mage_pyromaniac;
    this.boulder = !!state.talents.mage_magma_boulder;

    // ---- Параметры вне формул: шанс крита, перезарядка, пронзающая атака, ярость ----
    const totals = Object.fromEntries(characterParams(characterParamLines(state, lines)).map((p) => [p.def.id, p.value]));
    if (options.place === "sand") totals.cooldown = (totals.cooldown ?? 0) + sandCooldown(lines);
    const talentCrit = willStacks ? WILL.critPerStack * WILL.stacks : 0;
    // ---- Питомцы, отряд и групповые учебники: прибавки, средние по времени ----
    const gain: Partial<Record<GainTarget, number>> = {};
    const plus = (target: GainTarget, v: number) => (gain[target] = (gain[target] ?? 0) + v);
    const squad = squadEffects(
      state, options.squad,
      { penetration: getEffectiveStats(state).penetrationPower || 0, cooldown: totals.cooldown ?? 0, enemies: options.enemies, groupHp: options.groupHp },
      (id) => nodeRank(state, id) > 0,
    );
    for (const g of squad.gains) plus(g.target, g.value);
    const assisted = state.books?.[ASSISTANCE_BOOK.id] ? Math.min(ASSISTANCE_BOOK.max, ASSISTANCE_BOOK.cast * Math.floor(ASSISTANCE_BOOK.duration / options.pace)) : 0;
    const ownAssistance = (totals.assistance ?? 0) + assisted;
    let noRage = 1;
    for (const e of petTimedEffects(state.pet, squad.pets, ownAssistance)) {
      for (const g of e.gives) {
        if (g.target === "rageTime") noRage *= 1 - e.uptime;
        else plus(g.target, g.value * e.uptime);
      }
    }
    this.longer = 1 + (ownAssistance + (gain.assistance ?? 0)) / 100;
    // Учебники от крита: при постоянных атаках срабатывают, как только прошёл перерыв
    for (const [id, target] of Object.entries(CRIT_BOOKS)) {
      if (!state.books?.[Number(id)]) continue;
      const [value = 0, time = 0, every = 1] = gameBook(Number(id))!.levels[0]!;
      const v = value * 100 * Math.min(1, (time * this.longer) / every);
      if (target === "subjugation") totals.subjugation = (totals.subjugation ?? 0) + v;
      else plus(target, v);
    }
    for (const { name, value, per } of bookParamEffects(state)) {
      if (per?.name === "Критический удар" && name === "Сила критического урона") plus("critDamagePower", value * Math.floor((totals.crit ?? 0) / per.step));
      if (per?.name === "Свирепость" && name === "Подчинение") totals.subjugation = (totals.subjugation ?? 0) + value * Math.floor((totals.ferocity ?? 0) / per.step);
    }
    this.weaker = 1 + (totals.subjugation ?? 0) / 100;
    for (const k of ["physPower", "magicPower"] as const) {
      const v = (gain.power ?? 0) + (gain[k] ?? 0);
      if (v) state.derivedStats![`${k}Percent`] = (state.derivedStats![`${k}Percent`] ?? 0) + v;
    }
    state.stats = { ...state.stats };
    for (const k of ["accuracy", "attackSpeed", "autoAttackPower", "critDamagePower", "skillPower", "penetrationPower"] as const) {
      if (gain[k]) state.stats[k] = (state.stats[k] || 0) + gain[k]!;
    }
    for (const k of ["crit", "cooldown", "rage", "piercing"] as const) if (gain[k]) totals[k] = (totals[k] ?? 0) + gain[k]!;
    for (const [id, level] of Object.entries(squad.debuffs)) state.groupDebuffs![id] = Math.max(state.groupDebuffs![id] ?? 0, level);
    this.boost = {
      damage: 1 + (gain.damage ?? 0) / 100, damageByCrit: (gain.damageByCrit ?? 0) / 100, critHits: (gain.critHits ?? 0) / 100,
      cooldownByCrit: (gain.cooldownByCrit ?? 0) / 100, baseDamage: squad.baseDamage / 100, skillCrit: squad.skillCrit / 100,
    };

    const ragePercent = totals.rage ?? 0;
    // Доля времени под «Яростью»: срабатывает от атаки с шансом ragePercent, за время эффекта — атаки навыками и автоатаки
    const attacks = (RAGE.duration * this.longer) / options.pace;
    const rageUptime = Math.min(1, 1 - noRage * (1 - Math.min(1, ragePercent / 100)) ** attacks);
    if (squad.raging) totals.piercing = (totals.piercing ?? 0) + squad.size * rageUptime;
    const ragePower = RAGE.power * Math.max(rageUptime, state.books?.[637] ? 0.5 : 0);
    if (ragePower) {
      for (const k of ["physPowerPercent", "magicPowerPercent"]) state.derivedStats![k] = (state.derivedStats![k] ?? 0) + ragePower;
    }
    const raging = (stat: "attackSpeed" | "piercing" | "cooldown") =>
      Object.entries(RAGE_BOOKS).reduce((s, [id, k]) => (k === stat && state.books?.[Number(id)] ? s + gameBook(Number(id))!.levels[0]![0]! * 100 * rageUptime : s), 0);
    // Учебники на параметры, которые читают формулы: в окне они есть (characterParams), в getEffectiveStats — нет
    const fromBooks = (name: string) => bookParamEffects(state).reduce((s, b) => (b.name === name && !b.per ? s + b.value : s), 0);
    state.stats = {
      ...state.stats,
      accuracy: (state.stats.accuracy || 0) + fromBooks("Точность"),
      attackSpeed: (state.stats.attackSpeed || 0) + fromBooks("Скорость атаки") + options.extra.attackSpeed,
      autoAttackPower: (state.stats.autoAttackPower || 0) + fromBooks("Сила атаки"),
    };
    // «Истощающий зной» снижает «Устойчивость» монстров Альмахада, но не ниже нуля; на крит она действует ещё раз
    this.resisted = options.place === "sand" ? 1 - Math.max(0, Math.min(RESILIENCE_CAP, options.resilience) - (totals.exhaustingHeat ?? 0)) / 100 : 1;

    // ---- Навыки ----
    const passive: Partial<Record<StatBonus["stat"], number>> = {};
    for (const s of defs) {
      const level = levels[s.game] ?? 1;
      if (s.skill) {
        const cfg = state.skillsConfig[s.skill];
        const skill = this.skillById.get(s.skill);
        // Стаки «эффектов на цели» считает модель, а не множитель формулы
        const stacks = skill?.damageFormula?.stacks && !skill.damageFormula.stacks.percentPerStackByLevel ? { stacks: 1 } : {};
        state.skillsConfig[s.skill] = { ...(cfg ?? { relics: [] }), level, ...stacks };
      }
      // Свой дебафф и свои баффы включает ротация
      for (const b of buffsOf(s)) {
        if (b.debuff) {
          // Тот же дебафф от соотрядника того же класса висит всегда
          const ally = squad.debuffs[b.debuff] ?? 0;
          if (ally && this.skillById.get(b.debuff)?.debuffDamageTakenByLevel) state.targetDebuffs[b.debuff] = { active: true, level: ally };
          else if (state.targetDebuffs[b.debuff]) state.targetDebuffs[b.debuff] = { active: false, level };
          if (ally) state.groupDebuffs![b.debuff] = ally;
          else delete state.groupDebuffs![b.debuff];
        }
        if (b !== s.passive) for (const t of b.talents ?? []) delete state.talents[t];
        else for (const t of b.talents ?? []) if (!TALENT_GAME_SKILL_WEAPON[t]) state.talents[t] = level;
      }
      if (s.passive) this.addStats(passive, s.passive.stats, s.game, level);
      if (!s.cast || (s.need && !this.hasGear(s.need))) continue;
      const args = SKILL_ARGS[s.game]!;
      const ready: Ready = { def: s, game: s.game, index: this.skills.length, cooldown: args.cooldown, effects: [], upkeep: null };
      if (s.bleedBonus) ready.stacks = s.bleedBonus;
      ready.effects = this.compile(s, s.cast, level);
      const direct = ready.effects.some((e) => e.do === "hit" || e.do === "next" || (e.do === "dot" && e.max > 1));
      if (!direct) ready.upkeep = Math.max(0, ...ready.effects.map((e) => (e.do === "dot" ? e.dur : e.do === "buff" ? e.dur : 0)));
      this.skills.push(ready);
    }
    for (const [stat, value] of Object.entries(passive)) {
      if (stat === "crit" || stat === "cooldown") continue;
      state.stats[stat] = (state.stats[stat] || 0) + value!;
    }
    const nature = state.talents.mage_nature_magic ? 18 : 0;

    // ---- Здоровье цели: классы с одинаковыми условиями талантов ----
    const seen = new Map<string, number>();
    for (let b = 0; b < 10; b++) {
      const hp = 95 - b * 10;
      const inputs = hpInputs(talentDefs, state, hp, this.pyromaniac);
      const sig = JSON.stringify(inputs);
      let id = seen.get(sig);
      if (id == null) {
        id = this.hpInputs.length;
        seen.set(sig, id);
        this.hpInputs.push(inputs);
        this.hpOf.push(hp);
      }
      this.hpClass.push(id);
    }

    const eff = getEffectiveStats(state);
    this.penCap = PENETRATION_CAP + PENETRATION_CAP_NODES.reduce((s, n) => s + nodeRank(state, n) * PENETRATION_CAP_STEP, 0);
    this.critCap = CRIT_CAP + CRIT_CAP_NODES.reduce((s, n) => s + nodeRank(state, n) * CRIT_CAP_STEP, 0);
    this.baseStats = {
      crit: (totals.crit ?? 0) + talentCrit + (passive.crit ?? 0) + options.extra.crit,
      cooldown: (totals.cooldown ?? 0) + (passive.cooldown ?? 0) + nature + options.extra.cooldown + raging("cooldown"),
      attackSpeed: (eff.attackSpeed || 0) + raging("attackSpeed"),
      piercing: Math.min(100, (totals.piercing ?? 0) + raging("piercing")),
    };
    this.willBit = 1 << this.buffs.length;
    const interval = this.autoInterval(0);
    this.params = {
      crit: this.baseStats.crit, critCap: this.critCap, cooldown: this.baseStats.cooldown, attackSpeed: this.baseStats.attackSpeed,
      accuracy: eff.accuracy || 0, accuracyBuffed: this.under(this.willBit - 1, 0).stats.accuracy || 0, penetration: eff.penetrationPower || 0, penetrationCap: this.penCap, piercing: this.baseStats.piercing,
      pierceGain: 1 / (getDefenceInfo(this.under(0, 0).state, this.magicAuto(eff) ? "magic" : "physical", this.under(0, 0).stats.penetrationPower || 0).multiplier || 1),
      rage: ragePercent, assistance: (this.longer - 1) * 100, subjugation: totals.subjugation ?? 0, interval,
    };
  }

  private magicAuto(stats: EffectiveStats): boolean {
    return this.weapons ? this.weapons.magicAuto : (stats.magicPower || 0) > (stats.physPower || 0);
  }

  private hasGear(need: GearNeed): boolean {
    const w = this.weapons;
    // Без выбранного оружия ограничений не знаем — навык доступен
    if (!w) return need !== "twoHanded" && need !== "staff";
    if (need === "shield") return w.shield;
    if (need === "staff") return w.subs[0] === 8;
    return w.specs.has(need);
  }

  private num(n: Num | undefined, game: number, level: number, fallback = 0): number {
    if (n == null) return fallback;
    if (typeof n === "number") return n;
    const v = SKILL_ARGS[game]?.args[n.arg];
    return v ? v[Math.min(level, v.length) - 1]! : fallback;
  }

  private addStats(out: ReadyBuff["stats"], stats: StatBonus[] | undefined, game: number, level: number): void {
    for (const s of stats ?? []) {
      if (s.node && !this.state.treePicks?.[s.node]) continue;
      if (s.need && !this.hasGear(s.need)) continue;
      const count = s.per ? (this.weapons?.subs ?? []).filter((x) => x === { dagger: 0, sword: 1, axe: 3 }[s.per!]).length : 1;
      const v = this.num(s.value, game, level) * count;
      if (v) out[s.stat] = (out[s.stat] ?? 0) + v;
    }
  }

  private key(skill: string, part: Part | "mirror", mirrorOf?: string): number {
    const i = this.keys.findIndex((k) => k.skill.id === skill && k.part === part && k.mirrorOf === mirrorOf);
    if (i >= 0) return i;
    this.keys.push({ skill: this.skillById.get(skill)!, part, ...(mirrorOf ? { mirrorOf } : {}) });
    return this.keys.length - 1;
  }

  private compile(s: RotationSkill, effects: Effect[], level: number): ReadyEffect[] {
    const out: ReadyEffect[] = [];
    for (const e of effects) {
      if (e.do === "hit") {
        if (e.need && !this.hasGear(e.need)) continue;
        out.push({ do: "hit", key: this.key(s.skill!, e.part ?? "primary"), skill: s.skill!, n: this.num(e.n, s.game, level, 1), delay: this.num(e.delay, s.game, level), gap: e.gap ?? 0 });
      } else if (e.do === "dot") {
        out.push({
          do: "dot", key: this.key(s.skill!, e.part ?? "primary"), skill: s.skill!, every: e.every, dur: this.num(e.dur, s.game, level), delay: this.num(e.delay, s.game, level),
          max: e.max ?? 1, bleed: e.tag === "bleed", byCrit: e.chance === "crit", gaze: e.need === "gaze", id: this.dotCount++,
        });
      } else if (e.do === "next") {
        if (e.need && !this.hasGear(e.need)) continue;
        out.push({ do: "next", then: this.compile(s, e.then, level) });
      } else {
        const b = e.buff;
        const ready: ReadyBuff = { stats: {}, talents: b.talents ?? [], level, gaze: !!b.gaze };
        if (b.debuff) ready.debuff = b.debuff;
        this.addStats(ready.stats, b.stats, s.game, level);
        if (b.autoHit) ready.autoHit = { key: this.key(s.skill!, b.autoHit), skill: s.skill! };
        if (b.procHit) ready.procHit = { key: this.key(s.skill!, b.procHit.part), chance: this.num(b.procHit.chance, s.game, level) / 100, skill: s.skill! };
        out.push({ do: "buff", dur: this.num(e.dur, s.game, level) * (b.debuff ? this.weaker : this.longer), id: this.buffs.length });
        this.buffs.push(ready);
      }
    }
    return out;
  }

  /** Состояние и характеристики при наборе баффов mask */
  private under(mask: number, hp: number) {
    const key = mask * 16 + hp;
    let r = this.statsMemo.get(key);
    if (r) return r;
    const base = this.state;
    const state: CalcState = { ...base, talentInputs: { ...base.talentInputs, ...this.hpInputs[hp] } };
    const stats: ReadyBuff["stats"] = {};
    if (mask) {
      state.talents = { ...base.talents };
      state.targetDebuffs = { ...base.targetDebuffs };
      state.groupDebuffs = { ...base.groupDebuffs };
      if (mask & this.willBit) state.talents[WILL.talent] = 1;
      this.buffs.forEach((b, i) => {
        if (!(mask & (1 << i))) return;
        for (const t of b.talents) state.talents[t] = b.level;
        if (b.debuff) {
          const own = this.skillById.get(b.debuff)?.debuffDamageTakenByLevel;
          const ally = base.targetDebuffs[b.debuff];
          if (own) state.targetDebuffs[b.debuff] = { active: true, level: Math.max(b.level, ally?.active ? ally.level : 0) };
          else state.groupDebuffs![b.debuff] = Math.max(b.level, base.groupDebuffs![b.debuff] ?? 0);
        }
        for (const [k, v] of Object.entries(b.stats) as [StatBonus["stat"], number][]) stats[k] = (stats[k] ?? 0) + v;
      });
      const plain = Object.entries(stats).filter(([k]) => k !== "crit" && k !== "cooldown" && k !== "attackSpeed");
      if (plain.length) {
        state.stats = { ...state.stats };
        for (const [k, v] of plain) state.stats[k] = (state.stats[k] || 0) + v;
      }
    }
    freezeTalents(state);
    const eff = getEffectiveStats(state);
    eff.penetrationPower = Math.min(this.penCap, eff.penetrationPower || 0);
    const accuracy = Math.min(ACCURACY_CAP, eff.accuracy || 0);
    r = {
      state,
      stats: eff,
      crit: Math.min(this.critCap, this.baseStats.crit + (stats.crit ?? 0)) / 100,
      hitChance: 1 - Math.max(0, this.options.dodge - accuracy) / 100,
    };
    this.statsMemo.set(key, r);
    return r;
  }

  private bonusOf(mask: number, stat: "cooldown" | "attackSpeed"): number {
    let v = this.baseStats[stat];
    for (let i = 0; i < this.buffs.length; i++) if (mask & (1 << i)) v += this.buffs[i]!.stats[stat] ?? 0;
    return v;
  }

  private autoInterval(mask: number): number {
    const subs = this.weapons?.subs;
    const base = !subs ? 2.5 : subs.length > 1 ? (WEAPON_INTERVAL[subs[0]!]! + WEAPON_INTERVAL[subs[1]!]!) / 1.5 : WEAPON_INTERVAL[subs[0]!]!;
    return base * (1 - Math.min(ATTACK_SPEED_CAP, this.bonusOf(mask, "attackSpeed")) / 100);
  }

  private critChance(mask: number, hp: number, skillId?: string): number {
    const u = this.under(mask, hp);
    if (!skillId) return u.crit;
    if (this.pyromaniac && this.hpOf[hp]! >= 80 && PYRO.has(skillId) && (skillId !== "mage_ice_arrow" || this.boulder)) return 1;
    let extra = 0;
    for (const ref of this.state.skillsConfig[skillId]?.relics ?? []) {
      const m = /шанс нанести критический удар навыком на ([\d.]+)%/.exec(relicById(ref.id)?.description ?? "");
      if (m) extra += Number(m[1]);
    }
    return Math.min(1, u.crit + extra / 100);
  }

  /** Ожидаемый урон источника key; condition — условие навыка или число эффектов на цели */
  private damage(key: number, mask: number, hp: number, condition: number): number {
    const memo = ((key * 16 + hp) * 8 + condition) * 65536 + mask;
    const known = this.table.get(memo);
    if (known != null) return known;
    const { skill, part, mirrorOf } = this.keys[key]!;
    const u = this.under(mask, hp);
    let cfg = u.state.skillsConfig[mirrorOf ?? skill.id] ?? { level: 1, relics: [] };
    if (skill.damageFormula?.perTargetMissingHp) cfg = { ...cfg, targetMissingHp: 100 - this.hpOf[hp]! };
    if (condition) cfg = { ...cfg, conditionOn: true, stacks: condition };
    else if (this.skills.some((s) => s.stacks && s.def.skill === skill.id)) cfg = { ...cfg, conditionOn: false, stacks: 0 };
    const source = mirrorOf ? this.skillById.get(mirrorOf)! : skill;
    const b = getSkillDamageBreakdown(source, u.stats, getTarget(u.state.targetId), cfg, u.state, !!mirrorOf);
    const piece = part === "secondary" ? b.secondary : b;
    const final = piece?.final ?? 0, pierced = piece?.pierced ?? final;
    const p = this.baseStats.piercing / 100;
    const crit = this.critChance(mask, hp, mirrorOf ? undefined : skill.id);
    const base = SKILL_GAME_IDS[source.id] && !SKILL_ARGS[SKILL_GAME_IDS[source.id]!]?.expert ? 1 + this.boost.baseDamage : 1;
    const multiplier = (getCritDamageMultiplier(u.state, mirrorOf ? undefined : skill.id) + this.boost.skillCrit) * (1 + this.boost.critHits);
    const value = (final * (1 - p) + pierced * p) * (1 + crit * (multiplier * this.resisted - 1)) * this.resisted * u.hitChance * base * this.boosted(u.crit);
    this.table.set(memo, value);
    return value;
  }

  /** Множитель всего урона от отряда; «Праведность» и «Узы проклятых» — с шансом крита */
  private boosted(crit: number): number {
    return this.boost.damage * (1 + this.boost.damageByCrit * crit);
  }

  private autoDamage(mask: number, hp: number): number {
    const memo = -(mask * 16 + hp) - 1;
    const known = this.table.get(memo);
    if (known != null) return known;
    const u = this.under(mask, hp);
    const magic = this.magicAuto(u.stats);
    const power = (magic ? u.stats.magicPower : u.stats.physPower) || 0;
    const taken = activeDebuffs(u.state).reduce((s, d) => s + (d.debuff.damageTaken?.[d.level] ?? 0), 0);
    const defence = getDefenceInfo(u.state, magic ? "magic" : "physical", u.stats.penetrationPower || 0).multiplier;
    const p = this.baseStats.piercing / 100;
    // «Необратимый гнев»: каждая пятая автоатака критическая
    const crit = this.state.talents.leather_unyielding_rage ? 0.2 + 0.8 * u.crit : u.crit;
    const value = power * (1 + (u.stats.autoAttackPower || 0) / 100) * (1 + taken / 100) * (defence * (1 - p) + p) * (1 + crit * (getCritDamageMultiplier(u.state) * (1 + this.boost.critHits) * this.resisted - 1)) * this.resisted * u.hitChance * this.boosted(u.crit);
    this.table.set(memo, value);
    return value;
  }

  /**
   * Средний урон боя с данным порядком навыков. Темп чуть разный в нескольких прогонах: иначе перезарядка, случайно
   * кратная темпу, давала бы прибавку, которой в настоящем бою нет.
   */
  run(policy: Policy, record = false): FightResult {
    const runs = PACE_SPREAD.map((k) => this.simulate(policy, this.options.pace * k, record && k === 1));
    const bySource: Record<string, number> = {}, casts: Record<number, number> = {};
    for (const r of runs) {
      for (const [k, v] of Object.entries(r.bySource)) bySource[k] = (bySource[k] ?? 0) + v / runs.length;
      for (const [k, v] of Object.entries(r.casts)) casts[Number(k)] = (casts[Number(k)] ?? 0) + v / runs.length;
    }
    const total = runs.reduce((s, r) => s + r.total, 0) / runs.length;
    const { duration } = this.options;
    return { total, dps: total / duration, dpm: (total / duration) * 60, bySource, casts, timeline: runs.flatMap((r) => r.timeline) };
  }

  private simulate(policy: Policy, pace: number, record: boolean): Pick<FightResult, "total" | "bySource" | "casts" | "timeline"> {
    const { duration } = this.options;
    const classId = this.state.classId;
    const order = policy.order.map((g) => this.skills.find((s) => s.game === g)).filter((s): s is Ready => !!s);
    const ready = new Float64Array(this.skills.length);
    const buffEnd = new Float64Array(this.buffs.length);
    const dots = new Map<number, number[]>();
    const source: Record<string, number> = {};
    const casts: Record<number, number> = {};
    const timeline: FightResult["timeline"] = [];
    const add = (id: string, v: number) => (source[id] = (source[id] ?? 0) + v);

    const mage = classId === "mage";
    const aura = mage && this.skillById.get("mage_fire_aura") ? this.key("mage_fire_aura", "primary") : -1;
    const auraLevel = this.state.skillsConfig.mage_fire_aura?.level ?? 1;
    const auraChance = this.num({ arg: 1 }, 383, auraLevel) / 100, auraExtra = this.num({ arg: 5 }, 383, auraLevel) / 100;
    const overload = mage && this.skillById.get("mage_overload") ? this.key("mage_overload", "primary") : -1;
    const overloadNeed = this.state.treePicks?.["14:205"] ? 4 : 5;
    const procs = (ROTATION_PROCS[classId ?? ""] ?? [])
      .filter((p) => !p.node || nodeRank(this.state, p.node))
      .map((p) => ({ ...p, left: 0, at: 0, key: p.from ? -1 : this.key(p.skill, "primary"), mirrors: new Map((p.from ?? []).map((id) => [id, this.key(p.skill, "mirror", id)])) }));
    const teachings = this.skills.some((s) => s.def.stuns) && this.skillById.get("templar_haradan_teachings") ? this.key("templar_haradan_teachings", "primary") : -1;

    let t = 0, autoReady = 0, charge = 0, overloaded = false;
    let fire = -1, nature = -1, arcane = -1, full = -1;
    let willEnd = -1, willNext = 0, noCrit = 1;
    let pending: ReadyEffect[] = [];

    const maskAt = (at: number) => {
      let m = 0;
      for (let i = 0; i < buffEnd.length; i++) if (buffEnd[i]! > at) m |= 1 << i;
      return at < willEnd ? m | this.willBit : m;
    };
    const hpAt = (at: number) => this.hpClass[Math.min(9, Math.floor((at / duration) * 10))]!;
    /** «Сила стихий»: полная — ко всем навыкам, части — к своей стихии */
    const synth = (at: number, elements: RotationSkill["element"]) => {
      if (!this.elemental) return 1;
      if (at < full) return 1 + ELEMENTAL.full / 100;
      if (!elements) return 1;
      const on = elements.some((e) => (e === "fire" && this.fireOnly(elements) && at < fire) || (e === "nature" && at < nature) || (e === "arcane" && at < arcane));
      return on ? 1 + ELEMENTAL.part / 100 : 1;
    };
    const element = (e: RotationSkill["element"], at: number) => {
      if (!this.elemental || !e || at < full) return;
      if (e.includes("fire") && this.fireOnly(e)) fire = at + ELEMENTAL.partTime * this.longer;
      if (e.includes("nature")) nature = at + ELEMENTAL.partTime * this.longer;
      if (e.includes("arcane")) arcane = at + ELEMENTAL.partTime * this.longer;
      if (at < fire && at < nature && at < arcane) {
        full = at + ELEMENTAL.fullTime * this.longer;
        fire = nature = arcane = -1;
      }
    };
    const crits = (at: number, chance: number) => {
      if (!this.will || at < willNext) return;
      noCrit *= 1 - chance;
      // Срабатывает, когда крит стал вероятнее, чем нет
      if (noCrit <= 0.5) {
        willEnd = at + WILL.duration * this.longer;
        willNext = at + WILL.every;
        noCrit = 1;
      }
    };
    /** Мгновенный удар: сам урон и срабатывания от него */
    const strike = (at: number, skill: string | null, mask: number, hp: number) => {
      if (aura >= 0) {
        // «Горение» накладывает любой мгновенный удар, в том числе автоатака. Каждое наложение тикает само по себе,
        // прежнее не обновляется (записи: ../ws-dd-counter, docs/effect-audit-13.7.md)
        const fiery = skill === "mage_fireball" || skill === "mage_raging_flame" || (skill === "mage_ice_arrow" && this.boulder);
        const p = Math.min(1, auraChance + (fiery ? auraExtra : 0)) * this.under(mask, hp).hitChance;
        const ticks = Math.min(3, Math.floor((duration - at) / 2));
        if (ticks > 0) add("mage_fire_aura", p * ticks * this.damage(aura, mask, hp, 0) * synth(at, ["fire"]));
        if (fiery) element(["fire"], at);
      }
      for (const p of procs) {
        if (p.from || (p.during && !this.skills.some((s) => s.game === p.during && s.effects.some((e) => e.do === "buff" && buffEnd[e.id]! > at)))) continue;
        const chance = p.chance / 100;
        if (!p.dot) add(p.skill, chance * this.damage(p.key, mask, hp, 0));
        else {
          const left = Math.max(0, p.left - (at - p.at));
          const gain = chance * (p.dot.max > 1 ? Math.min(p.dot.dur, duration - at) : Math.max(0, Math.min(p.dot.dur, duration - at) - left));
          add(p.skill, (gain / p.dot.every) * this.damage(p.key, mask, hp, 0));
          p.left = left + gain;
          p.at = at;
        }
      }
      for (let i = 0; i < this.buffs.length; i++) {
        const proc = this.buffs[i]!.procHit;
        if (proc && buffEnd[i]! > at) add(proc.skill, proc.chance * this.damage(proc.key, mask, hp, 0));
      }
    };
    const bleeds = (at: number) => {
      let n = 0;
      for (const [id, ends] of dots) if (id >= 0 && this.bleedIds.has(id)) n += ends.filter((e) => e > at).length;
      return Math.min(7, n);
    };
    const apply = (effects: ReadyEffect[], at: number, s: Ready | null) => {
      for (const e of effects) {
        if (e.do === "buff") {
          buffEnd[e.id] = Math.max(buffEnd[e.id]!, at + e.dur);
          continue;
        }
        if (e.do === "next") {
          pending.push(...e.then);
          continue;
        }
        const el = s?.def.element;
        if (e.do === "hit") {
          const condition = s?.stacks ? (s.stacks === "stacks" ? bleeds(at) : Math.min(1, bleeds(at))) : 0;
          for (let i = 0; i < e.n; i++) {
            const when = at + e.delay + i * e.gap;
            if (when > duration) break;
            const mask = maskAt(when), hp = hpAt(when);
            add(e.skill, this.damage(e.key, mask, hp, condition) * synth(at, el));
            crits(when, this.critChance(mask, hp, e.skill));
            strike(when, e.skill, mask, hp);
          }
          continue;
        }
        if (e.gaze && !this.buffs.some((b, i) => b.gaze && buffEnd[i]! > at)) continue;
        const start = at + e.delay, mask = maskAt(at), hp = hpAt(at);
        const value = this.damage(e.key, mask, hp, 0) * synth(at, el) * (e.byCrit ? this.critChance(mask, hp, e.skill) : 1);
        let ends = (dots.get(e.id) ?? []).filter((x) => x > start);
        const from = ends.length >= e.max ? ends.shift()! : start;
        const end = start + e.dur;
        ends.push(end);
        if (e.max === 1) ends = [end];
        dots.set(e.id, ends);
        if (e.bleed) this.bleedIds.add(e.id);
        // Тики после обновления идут дальше: прибавляется только продлённое время
        const ticks = Math.floor(Math.max(0, Math.min(end, duration) - Math.max(from, start)) / e.every + 1e-6);
        add(e.skill, ticks * value);
        crits(start, ticks ? this.critChance(mask, hp, e.skill) : 0);
      }
    };
    const auto = (at: number) => {
      const mask = maskAt(at), hp = hpAt(at);
      add("auto", this.autoDamage(mask, hp));
      crits(at, this.under(mask, hp).crit);
      for (let i = 0; i < this.buffs.length; i++) {
        const h = this.buffs[i]!.autoHit;
        if (h && buffEnd[i]! > at) add(h.skill, this.damage(h.key, mask, hp, 0));
      }
      strike(at, null, mask, hp);
      if (pending.length) {
        const then = pending;
        pending = [];
        apply(then, at, null);
      }
      if (overloaded && overload >= 0) {
        overloaded = false;
        // Наложения независимы, как у «Ауры огня»
        const ticks = Math.min(4, Math.floor((duration - at) / 2));
        add("mage_overload", ticks * this.damage(overload, mask, hp, 0) * synth(at, ["nature"]));
        element(["nature"], at);
      }
      autoReady = at + this.autoInterval(mask);
    };
    const wants = (s: Ready, at: number) => {
      if (s.upkeep == null) return true;
      // Бафф или единственный периодический эффект: обновлять, когда почти закончился
      let left = 0;
      for (const e of s.effects) {
        if (e.do === "buff") left = Math.max(left, buffEnd[e.id]! - at);
        if (e.do === "dot") left = Math.max(left, ...(dots.get(e.id) ?? [0]).map((x) => x - at));
      }
      if (left <= 0.5) return true;
      return this.elemental && !!s.def.element?.includes("arcane") && at >= full && at >= arcane;
    };

    while (t < duration) {
      if (autoReady <= t) auto(t);
      let pick: Ready | null = null, wait = Infinity;
      for (const s of order) {
        const at = ready[s.index]!;
        if (at <= t) {
          if (!wants(s, t)) continue;
          pick = s;
          break;
        }
        if (at - t <= policy.hold && wants(s, at)) {
          wait = at;
          break;
        }
        wait = Math.min(wait, at);
      }
      if (!pick) {
        // Ждём ближайший навык, автоатаку или окончание эффекта
        const next = Math.min(wait, autoReady > t ? autoReady : Infinity, t + 0.5);
        t = Math.max(t + 0.05, next);
        continue;
      }
      const mask = maskAt(t);
      ready[pick.index] = t + (pick.def.fixedCooldown ? pick.cooldown : (pick.cooldown * (1 - this.boost.cooldownByCrit * this.under(mask, hpAt(t)).crit)) / (1 + this.bonusOf(mask, "cooldown") / 100));
      casts[pick.game] = (casts[pick.game] ?? 0) + 1;
      if (record) timeline.push({ t: Math.round(t * 10) / 10, game: pick.game });
      apply(pick.effects, t, pick);
      for (const p of procs) {
        const key = pick.def.skill ? p.mirrors.get(pick.def.skill) : undefined;
        if (key != null) add(p.skill, (p.chance / 100) * this.damage(key, mask, hpAt(t), 0) * synth(t, undefined));
      }
      if (pick.def.stuns && teachings >= 0) add("templar_haradan_teachings", this.damage(teachings, mask, hpAt(t), 0));
      element(pick.def.element, t);
      if (overload >= 0 && ++charge >= overloadNeed) {
        charge = 0;
        overloaded = true;
      }
      t += pace;
    }
    if (this.options.petDps) add("pet", this.options.petDps * duration);
    const total = Object.values(source).reduce((s, v) => s + v, 0);
    return { total, bySource: source, casts, timeline };
  }

  private readonly bleedIds = new Set<number>();
  /** «Ледяная стрела» огненная только с «Магмовой глыбой» */
  private fireOnly(e: NonNullable<RotationSkill["element"]>): boolean {
    return !e.includes("nature") || this.boulder;
  }
}

const PYRO = new Set(["mage_fireball", "mage_blazing_ground", "mage_raging_flame", "mage_fire_aura", "mage_ice_arrow"]);

/** Ввод талантов, который зависит от здоровья цели: «Проверка на прочность», «Беспощадность», «Здоровье цели, десятков %» */
function hpInputs(defs: Talent[], state: CalcState, hp: number, pyromaniac: boolean): Record<string, number> {
  const out: Record<string, number> = {};
  if (pyromaniac) out.__autocrit = hp >= 80 ? 1 : 0;
  for (const t of defs) {
    if (!state.talents[t.id] || !t.effect) continue;
    if (t.effect.type === "targetHpBelowDamagePercent") {
      const above = t.effect.direction === "above";
      const met = above ? hp > t.effect.threshold! : hp < t.effect.threshold!;
      out[t.id] = met ? (above ? 100 : 1) : above ? 1 : 100;
    }
    if (t.effect.type === "targetMissingHpDamagePercent") out[t.id] = 100 - hp;
    if (t.effect.maxStacks && /здоровье цели/i.test(t.effect.stackLabel ?? "")) out[t.id] = Math.min(t.effect.maxStacks, Math.ceil(hp / 10));
  }
  const cls = WS_CLASSES.find((c) => c.id === state.classId);
  if (cls?.skills.some((s) => s.damageFormula?.perTargetMissingHp)) out.__missing = 100 - hp;
  return out;
}

/** Учебники, которые срабатывают от крита: «на %2 сек. при нанесении критического урона, не чаще 1 раза в %3 сек.» */
const CRIT_BOOKS: Record<number, "critDamagePower" | "skillPower" | "power" | "subjugation"> = { 826: "critDamagePower", 892: "skillPower", 928: "power", 827: "subjugation" };
/** «…в бою с тремя и более противниками» */
const CROWD_BOOKS = [543, 711, 824, 825, 891];
/** Действуют «под эффектом «Ярость»»: прибавка × доля времени под ней */
const RAGE_BOOKS: Record<number, "attackSpeed" | "piercing" | "cooldown"> = { 410: "attackSpeed", 808: "piercing", 946: "cooldown" };
/** «Интенсивное содействие»: +1.5% за навык на 10 сек., но не больше 7.5% — в бою держится на пределе */
const ASSISTANCE_BOOK = { id: 888, cast: 1.5, duration: 10, max: 7.5 };

/** Условия своих учебников по обстановке боя: толпа — по числу противников, остальное модель усредняет сама */
function fightConditions(state: CalcState, enemies: number): number[] {
  const own = (state.bookConditions ?? []).filter((id) => !(id in CRIT_BOOKS) && !(id in RAGE_BOOKS) && id !== ASSISTANCE_BOOK.id);
  return enemies >= 3 ? [...new Set([...own, ...CROWD_BOOKS])] : own;
}
