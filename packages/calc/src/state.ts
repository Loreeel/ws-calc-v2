/*
 * Состояние калькулятора. Перенесено из ws-calc/js/state.js.
 *
 * Мутаторы (set*, add*, remove*) меняют переданный объект на месте — их удобно
 * вызывать внутри immer/zustand (`set(produce(draft => setStat(draft, ...)))`).
 * Глобального состояния и подписок здесь нет — это забота UI.
 */
import { WS_POTION_OPTIONS } from "./data/buffs";
import { WS_CLASSES } from "./data/classes";
import { WS_DAMAGE_GRID } from "./data/damage-grid";
import { relicById } from "./relics";
import { WS_STATS } from "./data/stats";
import { WS_TALENTS } from "./data/talents";
import type { DamageType } from "./types";
import type { GearPick } from "./equipment";
import type { SupportInputs } from "./support";

export interface DamageGridCellState {
  /** Фиксированный ДД (или % ДД, если mode === "percent" у "choice"-ячейки) */
  value: number;
  /** % ДД — используется только у "dual"-ячеек, где оба поля активны одновременно */
  percentValue: number;
  /** Для "fixed"-ячеек неизменяем, для "choice" переключает активное поле */
  mode: "fixed" | "percent";
  type: DamageType;
}

export interface SkillRelicRef {
  id: string;
  stacks: number;
  /** Для реликвий с бонусом «по числу членов группы» (1–4) */
  groupSize?: number;
  /** Реликвия со срабатыванием (сила персонажа): учитывать, будто эффект действует */
  active?: boolean;
}

export interface SkillConfig {
  level: number;
  relics: SkillRelicRef[];
  /** Условие формулы навыка выполнено (DamageFormula.conditional) */
  conditionOn?: boolean;
  /** Недостающее здоровье цели, % (DamageFormula.perTargetMissingHp) */
  targetMissingHp?: number;
  /** Стаков у навыка (DamageFormula.stacks) */
  stacks?: number;
  /** Прибавка урона, введённая вручную, % (DamageFormula.manualBonus) */
  manualBonus?: number;
}

export interface TargetDebuffState {
  active: boolean;
  level: number;
}

export interface BuffInputs {
  /** Один эффект одновременно, id из WS_POTION_OPTIONS */
  potion: { optionId: string };
  /** Привязан к одному типу урона */
  scroll: { mode: "fixed" | "percent"; value: number; type: DamageType };
  /** 0 | 3 | 6 | 10 — на физ. и маг. ДД одновременно */
  guild: { percent: number };
  /** 0–5 стаков по 1.5% — на физ. и маг. ДД одновременно */
  castle: { stacks: number };
  /** +10% — на физ. и маг. ДД одновременно */
  battle: { active: boolean };
  /** Независимые вкл/выкл бафы от группы (WS_GROUP_BUFFS) */
  groupBuffs: Record<string, boolean>;
}

export interface TargetStats {
  physDef: number;
  magicDef: number;
  /** Устойчивость, % */
  resilience: number;
  /** Прямой срез урона (резист) */
  flatReduction: number;
  /** Прочее снижение входящего урона у цели, % (умножается на остальные) */
  damageReduction?: number;
}

/** Прибавки к одному навыку или пассивному навыку от узлов деревьев */
export interface DerivedSkillBonus {
  /** Пункты к % от силы; без уточнений — ко всем частям урона навыка */
  scaling?: {
    value: number;
    power?: DamageType;
    delivery?: "instant" | "periodic";
    part?: "primary" | "secondary" | "conditional";
  }[];
  /** Пункты к эффекту навыка; effect — характеристика, "damageTaken", "defence", "damage" или "*" (весь эффект) */
  effects?: { value: number; effect: string }[];
}

export interface CalcState {
  /** "dev" открывает незавершённый функционал (напр. защиту) */
  envMode: "prod" | "dev";
  classId: string | null;
  stats: Record<string, number>;
  /** Сетка ДД экипировки, см. WS_DAMAGE_GRID */
  damageGrid: Record<string, DamageGridCellState>;
  /** Режим ввода ДД экипировки */
  equipmentMode: "basic" | "advanced";
  /** Используется только в "basic"-режиме экипировки */
  equipmentAggregate: Record<DamageType, { fixed: number; percent: number }>;
  /** { [talentId]: level } — 0 или отсутствие ключа = не выбран */
  talents: Record<string, number>;
  /** Доп. ручной ввод для талантов вроде «% потерянного HP» */
  talentInputs: Record<string, number>;
  /** Выбранная ветка и гильдия (независимо друг от друга) для фильтра вкладок талантов */
  talentAffiliation: Record<string, { branch?: string | null; guild?: string | null }>;
  buffInputs: BuffInputs;
  targetId: string;
  targetStats: TargetStats;
  /** Защита по замерам боссов рейда (RAID_BOSSES) вместо targetStats. Ставит только модель боя, в сборку не пишется */
  raidBosses?: string;
  /** Дебаффы на цели, повышающие входящий урон (напр. Яростное пламя у Мага) */
  targetDebuffs: Record<string, TargetDebuffState>;
  skillsConfig: Record<string, SkillConfig>;
  /**
   * Отметки узлов игрового дерева талантов, которых нет в расчёте: { "<treeId>:<talentId>": ранг }.
   * Нового сайта; на урон не влияют. Поля нет, пока ничего не отмечено, — старый сайт его не знает и игнорирует.
   */
  treePicks?: Record<string, number>;
  /**
   * Предметы из игры по ячейкам экипировки: { "<номер ячейки>": GearPick }. Урон предмета записывается
   * в сетку ДД (setGearPick), расчёт по-прежнему идёт по сетке. Поля нет, пока ничего не выбрано.
   */
  gear?: Record<string, GearPick>;
  /** Взятые таланты «Чарующий …» (id талантов игры): чары в их местах на уровень выше. Поля нет, пока пусто */
  charms?: number[];
  /** Внеклассовые учебники: { "<id навыка в игре>": уровень } (books.ts). Поля нет, пока пусто */
  books?: Record<string, number>;
  /** Учебники с условием, у которых отмечено «условие выполнено» */
  bookConditions?: number[];
  /**
   * Прибавки к характеристикам, которые калькулятор считает сам из экипировки (все бонусы предметов, кроме урона —
   * он в сетке ДД) и узлов деревьев без привязки (числа рангов из игры): { характеристика: значение }. Пишет сайт
   * при изменении экипировки и талантов (apps/web, features/params). Поля нет, пока прибавок нет.
   */
  derivedStats?: Record<string, number>;
  /**
   * Ранги узлов невыбранных веток и гильдий: { "<treeId>:<talentId>": ранг }. Как в игре: при смене ветки ранги
   * прежней сохраняются, но не действуют, и возвращаются, если выбрать её снова. Поля нет, пока пусто.
   */
  treeStash?: Record<string, number>;
  /**
   * Прибавки «Навык +» и «сила эффекта от навыка» от узлов деревьев без привязки: { id навыка или таланта
   * калькулятора: прибавка }. Пишет сайт вместе с derivedStats (features/params/skill-plus.ts).
   */
  derivedSkills?: Record<string, DerivedSkillBonus>;
  /** Дебаффы на цели от других классов группы: { id из WS_TARGET_DEBUFFS: уровень }. Поля нет, пока пусто */
  groupDebuffs?: Record<string, number>;
  /** Урон от бонусов серий надетых предметов (equipment.ts, setGearPick): в сетке ДД для них ячейки нет */
  gearSetDamage?: Record<DamageType, { fixed: number; percent: number }>;
  /** Лечение и щиты (support.ts): сила лечения, крит. лечения, здоровье. Поля нет, пока ничего не введено. */
  support?: SupportInputs;
  /** Уровни навыков гильдии 1–3 по id навыка игры (guild.ts) */
  guildSkills?: Record<string, number>;
  /** Свой питомец (pet.ts, Pet.id). Поля нет, пока не выбран */
  pet?: number;
}

function buildDefaultStats(): Record<string, number> {
  const stats: Record<string, number> = {};
  [...WS_STATS.meta, ...WS_STATS.state, ...WS_STATS.attack, ...WS_STATS.defense].forEach((def) => {
    stats[def.id] = def.default != null ? def.default : 0;
  });
  return stats;
}

function buildDefaultDamageGrid(): Record<string, DamageGridCellState> {
  const grid: Record<string, DamageGridCellState> = {};
  WS_DAMAGE_GRID.forEach((cell) => {
    grid[cell.id] = { value: 0, percentValue: 0, mode: "fixed", type: cell.magicOnly ? "magic" : "physical" };
  });
  return grid;
}

export function buildDefaultState(): CalcState {
  return {
    envMode: "prod",
    classId: null,
    stats: buildDefaultStats(),
    damageGrid: buildDefaultDamageGrid(),
    equipmentMode: "advanced",
    equipmentAggregate: {
      physical: { fixed: 0, percent: 0 },
      magic: { fixed: 0, percent: 0 },
    },
    talents: {},
    talentInputs: {},
    talentAffiliation: {},
    buffInputs: {
      potion: { optionId: "none" },
      scroll: { mode: "percent", value: 0, type: "physical" },
      guild: { percent: 0 },
      castle: { stacks: 0 },
      battle: { active: false },
      groupBuffs: {},
    },
    targetId: "normal",
    targetStats: { physDef: 0, magicDef: 0, resilience: 0, flatReduction: 0 },
    targetDebuffs: {},
    skillsConfig: {},
  };
}

/**
 * Сливает загруженную сборку с дефолтной структурой (а не заменяет целиком) —
 * старые сборки, сохранённые до появления новых полей, догружают недостающее из
 * дефолтов. Чистая функция: используется и при загрузке, и при сравнении чужой сборки.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
/**
 * Таланты, у которых в калькуляторе изменилось число уровней: { старый id: [новый id, уровень вместо прежнего] }.
 * «Огненный шар +» веток Мага был одним уровнем на +9%, в игре — 3 ранга по 3%: прежний уровень 1 = 3-й ранг.
 */
const TALENT_MIGRATIONS: Record<string, [string, (level: number) => number]> = {
  mage_fireball_plus_pyro_geo: ["mage_fireball_plus_pyro_geo_ranked", () => 3],
  // «Ожесточение» было талантом с одним уровнем (22% / 25%); теперь — навык 1–5 уровня (архив игры), старое — 5 уровень
  seeker_hardening_2h: ["seeker_hardening_2h_skill", () => 5],
  seeker_hardening_daggers: ["seeker_hardening_daggers_skill", () => 5],
  // «Боевая фаланга» была одним уровнем с числами 3-го ранга (0.08% за игрока, до 4%); в дереве игры — 3 ранга
  guild_of_mages_battle_phalanx: ["guild_of_mages_battle_phalanx_ranked", () => 3],
  // Были одним уровнем с числами 2-го ранга; в ячейках гильдий Альмахада — 2 ранга (4.5/9%, 3.5/7%)
  mage_fireball_plus_adventurers_guild: ["mage_fireball_plus_adventurers_guild_ranked", () => 2],
  mage_stone_shards_plus_mages_guild: ["mage_stone_shards_plus_mages_guild_ranked", () => 2],
};

/**
 * Таланты «Навык +», которых в игре 13.7 больше нет на прежнем месте: отметка переходит на узел дерева, который
 * стоит там теперь, — { старый id: [узел, ранг] }. Прибавку узла считает сайт (derivedSkills).
 */
const TALENTS_TO_NODES: Record<string, [string, (level: number) => number]> = {
  mage_raging_flame_plus_pyro: ["14:669", () => 1],
  mage_raging_flame_plus_adventurers_guild: ["49:1026", (l) => l],
  mage_raging_flame_plus_almahada_guild: ["50:1026", (l) => l],
  mage_raging_flame_plus_mages_guild: ["52:1026", (l) => l],
  seeker_hardening_plus: ["21:660", () => 1],
  seeker_crushing_blow_plus_assassins_guild: ["50:1011", (l) => l],
  ranger_vengeful_shot_plus_massive_barrage: ["23:747", (l) => l],
  ranger_vengeful_shot_plus_assassins_guild: ["50:1078", (l) => l],
  ranger_arrow_rain_plus_adventurers_guild: ["49:1076", () => 2],
  warden_powerful_lunge_plus_guardian_axe: ["18:759", () => 1],
};

function migrateTalentsToNodes(loaded: any): void {
  for (const [id, [key, rank]] of Object.entries(TALENTS_TO_NODES)) {
    const level = loaded.talents?.[id];
    if (!level) continue;
    delete loaded.talents[id];
    loaded.treePicks = { ...loaded.treePicks, [key]: rank(level) };
  }
}

/**
 * «Сокрушительная воля 1» была талантом 1–5 уровня (уровень — число баффов); теперь — один уровень и стаки 0–5.
 */
function migrateStackTalents(loaded: any): void {
  const level = loaded.talents?.crushing_will_rank1;
  if (level != null) {
    delete loaded.talents.crushing_will_rank1;
    if (level) {
      loaded.talents.cloth_crushing_will = 1;
      loaded.talentInputs = { ...loaded.talentInputs, cloth_crushing_will: level };
    }
  }
  // Были талантами на несколько уровней (уровень = набранный эффект), в игре — 1 ранг: уровень становится стаками
  for (const id of LEVEL_TO_STACKS) {
    const old = loaded.talents?.[id];
    if (!old || old <= 1 || loaded.talentInputs?.[id] != null) continue;
    loaded.talents[id] = 1;
    loaded.talentInputs = { ...loaded.talentInputs, [id]: old };
  }
}

/** «Манипуляция пространством» (7 уровней → 7 нарастаний), «Долгое противостояние» (10 уровней → 10 баффов) */
const LEVEL_TO_STACKS = ["mage_spatial_manipulation", "underwater_territory_long_standoff"];

/**
 * Характеристики, которые прежде заполнялись из окна игры при переносе из ddmeter (поле gameStats): теперь
 * калькулятор считает их сам, а поля «Основной» — только ручная прибавка. Перенесённые числа обнуляются, иначе
 * экипировка и таланты посчитались бы дважды.
 */
const GAME_WINDOW_STATS = ["dodge", "accuracy", "resilience", "attackSpeed", "penetrationPower", "hp", "lifeSteal", "rage", "ferocity", "critDamagePower", "skillPower"];

function migrateGameStats(loaded: any): void {
  if (!loaded.gameStats) return;
  for (const id of GAME_WINDOW_STATS) if (loaded.stats && id in loaded.stats) loaded.stats[id] = 0;
  delete loaded.gameStats;
}

function migrateTalents(talents: Record<string, number> | undefined): void {
  if (!talents) return;
  for (const [old, [id, level]] of Object.entries(TALENT_MIGRATIONS)) {
    if (!talents[old]) continue;
    talents[id] = Math.max(talents[id] ?? 0, level(talents[old]!));
    delete talents[old];
  }
}

/**
 * Бафф «Гильдия» (3/6/10% силы) старого сайта — это навык «Сила гильдии» (id 18; в игре 3/5/10%): переносится
 * на вкладку «Гильдия» уровнем 1/2/3, бафф обнуляется.
 */
function migrateGuildBuff(loaded: any): void {
  const percent = loaded.buffInputs?.guild?.percent;
  if (!percent) return;
  const level = percent >= 10 ? 3 : percent >= 5 ? 2 : 1;
  loaded.guildSkills = { ...loaded.guildSkills, 18: Math.max(loaded.guildSkills?.[18] ?? 0, level) };
  loaded.buffInputs.guild.percent = 0;
}

export function mergeWithDefaults(snap: any): CalcState {
  const fresh = buildDefaultState();
  const loaded = JSON.parse(JSON.stringify(snap || {}));
  migrateGuildBuff(loaded);
  const bi = loaded.buffInputs;
  migrateTalents(loaded.talents);
  migrateStackTalents(loaded);
  migrateTalentsToNodes(loaded);
  migrateGameStats(loaded);

  return {
    envMode: loaded.envMode || fresh.envMode,
    classId: loaded.classId != null ? loaded.classId : fresh.classId,
    stats: { ...fresh.stats, ...loaded.stats },
    damageGrid: { ...fresh.damageGrid, ...loaded.damageGrid },
    equipmentMode: loaded.equipmentMode || fresh.equipmentMode,
    equipmentAggregate: {
      physical: { ...fresh.equipmentAggregate.physical, ...(loaded.equipmentAggregate && loaded.equipmentAggregate.physical) },
      magic: { ...fresh.equipmentAggregate.magic, ...(loaded.equipmentAggregate && loaded.equipmentAggregate.magic) },
    },
    talents: loaded.talents || {},
    talentInputs: loaded.talentInputs || {},
    talentAffiliation: { ...fresh.talentAffiliation, ...loaded.talentAffiliation },
    buffInputs: {
      potion: { ...fresh.buffInputs.potion, ...(bi && bi.potion) },
      scroll: { ...fresh.buffInputs.scroll, ...(bi && bi.scroll) },
      guild: { ...fresh.buffInputs.guild, ...(bi && bi.guild) },
      castle: { ...fresh.buffInputs.castle, ...(bi && bi.castle) },
      battle: { ...fresh.buffInputs.battle, ...(bi && bi.battle) },
      groupBuffs: { ...fresh.buffInputs.groupBuffs, ...(bi && bi.groupBuffs) },
    },
    targetId: loaded.targetId || fresh.targetId,
    targetStats: { ...fresh.targetStats, ...loaded.targetStats },
    targetDebuffs: loaded.targetDebuffs || {},
    skillsConfig: loaded.skillsConfig || {},
    ...(loaded.treePicks ? { treePicks: loaded.treePicks } : {}),
    ...(loaded.gear ? { gear: loaded.gear } : {}),
    ...(loaded.charms?.length ? { charms: loaded.charms } : {}),
    ...(loaded.books && Object.keys(loaded.books).length ? { books: loaded.books } : {}),
    ...(loaded.bookConditions?.length ? { bookConditions: loaded.bookConditions } : {}),
    ...(loaded.derivedStats && Object.keys(loaded.derivedStats).length ? { derivedStats: loaded.derivedStats } : {}),
    ...(loaded.treeStash && Object.keys(loaded.treeStash).length ? { treeStash: loaded.treeStash } : {}),
    ...(loaded.gearSetDamage ? { gearSetDamage: loaded.gearSetDamage } : {}),
    ...(loaded.guildSkills && Object.keys(loaded.guildSkills).length ? { guildSkills: loaded.guildSkills } : {}),
    ...(loaded.derivedSkills && Object.keys(loaded.derivedSkills).length ? { derivedSkills: loaded.derivedSkills } : {}),
    ...(loaded.groupDebuffs && Object.keys(loaded.groupDebuffs).length ? { groupDebuffs: loaded.groupDebuffs } : {}),
    ...(loaded.pet ? { pet: loaded.pet } : {}),
    ...(loaded.support && Object.keys(loaded.support).length ? { support: loaded.support } : {}),
  };
}

// ---------- Мутаторы (меняют state на месте) ----------

export function getSkillConfig(state: CalcState, skillId: string): SkillConfig {
  if (!state.skillsConfig[skillId]) {
    state.skillsConfig[skillId] = { level: 1, relics: [] };
  }
  return state.skillsConfig[skillId];
}

export function setSkillLevel(state: CalcState, skillId: string, level: number): void {
  getSkillConfig(state, skillId).level = level;
}

/** Добавляет реликвию на навык; если она уже есть и стакается — увеличивает stacks (до maxStacks). */
export function addSkillRelic(state: CalcState, skillId: string, relicId: string): void {
  const cfg = getSkillConfig(state, skillId);
  const relicDef = relicById(relicId);
  const existing = cfg.relics.find((r) => r.id === relicId);

  if (existing) {
    const maxStacks = relicDef && relicDef.stackable ? (relicDef.maxStacks ?? 1) : 1;
    if (existing.stacks < maxStacks) existing.stacks++;
  } else {
    const relicRef: SkillRelicRef = { id: relicId, stacks: 1 };
    // Реликвии с бонусом «по числу членов группы» — доп. поле groupSize (1–4), по умолчанию 1.
    if (relicDef && relicDef.variableByGroupSize) relicRef.groupSize = 1;
    cfg.relics.push(relicRef);
  }
}

export function setSkillRelicGroupSize(state: CalcState, skillId: string, relicId: string, groupSize: number): void {
  const relicRef = getSkillConfig(state, skillId).relics.find((r) => r.id === relicId);
  if (relicRef) relicRef.groupSize = groupSize;
}

/** Снимает один стак реликвии с навыка; при stacks=1 убирает реликвию целиком. */
export function removeSkillRelic(state: CalcState, skillId: string, relicId: string): void {
  const cfg = getSkillConfig(state, skillId);
  const idx = cfg.relics.findIndex((r) => r.id === relicId);
  if (idx === -1) return;
  const relic = cfg.relics[idx]!;
  if (relic.stacks > 1) relic.stacks--;
  else cfg.relics.splice(idx, 1);
}

export function setTalentLevel(state: CalcState, talentId: string, level: number): void {
  const classTalents = (state.classId && WS_TALENTS[state.classId]) || [];
  const talent = classTalents.find((t) => t.id === talentId);

  if (level > 0) {
    state.talents[talentId] = level;
    // Взаимоисключающие ветки: включение таланта одной ветки снимает выбранные
    // таланты другой ветки той же exclusiveGroup (напр. Пиромантия / Тайная магия / Геомантия).
    if (talent && talent.exclusiveGroup) {
      classTalents.forEach((other) => {
        if (other.id === talentId) return;
        if (other.exclusiveGroup === talent.exclusiveGroup && other.branch !== talent.branch) {
          delete state.talents[other.id];
        }
      });
    }
  } else {
    delete state.talents[talentId];
  }
}

export function setTalentInput(state: CalcState, talentId: string, value: number): void {
  state.talentInputs[talentId] = value;
}

export const TALENT_BRANCH_IDS = [
  "pyromancy", "geomancy", "arcane_magic",
  "seeker_steel_whirlwind", "seeker_ruthlessness", "seeker_righteous_fury",
];
export const TALENT_GUILD_IDS = ["guild_adventurers", "guild_assassins", "guild_mages"];

/**
 * Выбор текущей ветки или гильдии Альмахада для фильтра вкладок талантов — два
 * независимых слота. При смене сбрасывает уровни выбранных талантов из того же
 * слота, чей branch не совпадает с новым значением, — иначе скрытый, но активный
 * талант другой ветки/гильдии продолжал бы незаметно влиять на расчёт.
 */
export function setTalentAffiliation(state: CalcState, classId: string, slot: "branch" | "guild", value: string | null): void {
  const current = { ...state.talentAffiliation[classId] };
  current[slot] = value || null;
  state.talentAffiliation[classId] = current;

  const relevantIds = slot === "branch" ? TALENT_BRANCH_IDS : TALENT_GUILD_IDS;
  const classTalents = WS_TALENTS[classId] || [];
  classTalents.forEach((t) => {
    if (!t.branch) return;
    const branches = Array.isArray(t.branch) ? t.branch : [t.branch];
    const inThisSlot = branches.some((b) => relevantIds.indexOf(b) !== -1);
    if (!inThisSlot) return;
    const matches = value != null && branches.indexOf(value) !== -1;
    if (!matches) delete state.talents[t.id];
  });
}

/** Отметка узла дерева, не участвующего в расчёте (см. CalcState.treePicks). 0 — снять. */
export function setTreePick(state: CalcState, key: string, rank: number): void {
  const picks = { ...state.treePicks };
  if (rank > 0) picks[key] = rank;
  else delete picks[key];
  if (Object.keys(picks).length) state.treePicks = picks;
  else delete state.treePicks;
}

/** Ввод для лечения и щитов (CalcState.support); 0 или пусто — убрать поле */
export function setSupportInput(state: CalcState, key: keyof SupportInputs, value: number | undefined): void {
  const next: SupportInputs = { ...state.support };
  if (value) next[key] = value;
  else delete next[key];
  if (Object.keys(next).length) state.support = next;
  else delete state.support;
}

/** Ранг узла невыбранной ветки/гильдии (см. CalcState.treeStash). 0 — убрать. */
export function setTreeStash(state: CalcState, key: string, rank: number): void {
  const stash = { ...state.treeStash };
  if (rank > 0) stash[key] = rank;
  else delete stash[key];
  if (Object.keys(stash).length) state.treeStash = stash;
  else delete state.treeStash;
}

export function setBuffInput<K extends keyof BuffInputs>(state: CalcState, buffId: K, patch: Partial<BuffInputs[K]>): void {
  state.buffInputs[buffId] = { ...state.buffInputs[buffId], ...patch };
}

export function setTargetDebuff(state: CalcState, skillId: string, patch: Partial<TargetDebuffState>): void {
  state.targetDebuffs[skillId] = { active: false, level: 1, ...state.targetDebuffs[skillId], ...patch };
}

export function setDamageGridCell(state: CalcState, cellId: string, patch: Partial<DamageGridCellState>): void {
  state.damageGrid[cellId] = { ...state.damageGrid[cellId]!, ...patch };
}

export function setEquipmentAggregate(state: CalcState, type: DamageType, patch: Partial<{ fixed: number; percent: number }>): void {
  state.equipmentAggregate[type] = { ...state.equipmentAggregate[type], ...patch };
}

// ---------- Нормализация под класс ----------

/** Типы урона класса; для неизвестного класса — оба. */
export function getDamageTypes(classId: string | null): DamageType[] {
  const cls = WS_CLASSES.find((c) => c.id === classId);
  return (cls && cls.damageTypes) || ["physical", "magic"];
}

/**
 * Приводит состояние в соответствие с типами урона класса. В старом сайте это делалось
 * незаметно при отрисовке (ui-stats.js, ui-buffs.js); здесь — явно, при смене класса и
 * загрузке сборки:
 *  - класс с одним типом урона: ячейки сетки ДД (кроме locked/magicOnly) и свиток
 *    жёстко на этом типе;
 *  - зелье на силу типа урона, которого у класса нет, сбрасывается на «Нет».
 */
export function normalizeForClass(state: CalcState): void {
  const damageTypes = getDamageTypes(state.classId);

  if (damageTypes.length === 1) {
    const only = damageTypes[0]!;
    WS_DAMAGE_GRID.forEach((cell) => {
      if (cell.locked || cell.magicOnly) return;
      const cfg = state.damageGrid[cell.id];
      if (cfg && cfg.type !== only) cfg.type = only;
    });
    if (state.buffInputs.scroll.type !== only) state.buffInputs.scroll.type = only;
  }

  const potion = WS_POTION_OPTIONS.find((o) => o.id === state.buffInputs.potion.optionId);
  if (potion && potion.kind === "power" && potion.damageType && damageTypes.indexOf(potion.damageType) === -1) {
    state.buffInputs.potion.optionId = "none";
  }
}

/** Смена класса: как в старом сайте — сбрасывает выбранные таланты. */
export function selectClass(state: CalcState, classId: string): void {
  state.classId = classId;
  state.talents = {};
  delete state.treePicks;
  delete state.treeStash;
  delete state.derivedStats;
  delete state.derivedSkills;
  delete state.groupDebuffs;
  normalizeForClass(state);
}
