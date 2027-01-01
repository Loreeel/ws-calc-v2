/**
 * Параметры персонажа (как окно «Характеристики» в игре), которые калькулятор считает сам — без итоговых чисел
 * из ddmeter. Источники:
 *  - экипировка: все бонусы предметов, усиление, чары, «Закалённое …», серии (equipment.ts);
 *  - таланты калькулятора (statPercent и части баффов extraEffects) и узлы деревьев без привязки — по числам рангов
 *    из игры (описание «Увеличивает параметр "…" у персонажа на %1», treeNodeParamLines);
 *  - внеклассовые учебники, навыки гильдии, бафы;
 *  - ручная прибавка — поля вкладки «Основная» (state.stats).
 *  - база персонажа (BASE_PARAMS): в архиве игры её нет, числа — разница окна игры и этого расчёта.
 *
 * Урон считается по-прежнему formulas.ts. Прибавки экипировки (кроме урона — он в сетке ДД) и узлов без привязки
 * сайт записывает в state.derivedStats (derivedStatsOf), и getEffectiveStats прибавляет их к полям «Основной».
 */
import { activeBookEffects, bookParamEffects } from "./books";
import { GUILD_SKILLS, guildSkillValue } from "./guild";
import { DAMAGE_BONUS, pickBonuses, setBonusLines, type EquipmentIndex } from "./equipment";
import { getBuffStatBonusPercent, getPowerBreakdown, getTalentStatEntries } from "./formulas";
import type { CalcState } from "./state";
import { WS_STATS } from "./data/stats";

export interface ParamDef {
  id: string;
  name: string;
  /** Значение в процентах окна (27.7%), иначе — число */
  percent: boolean;
  group: "attack" | "defense" | "other";
  /** id бонусов предметов (equipment.json → bonuses) */
  bonuses?: number[];
  /** Поле калькулятора (state.stats), если параметр участвует в расчёте или вводится на «Основной» */
  stat?: string;
  /** Предел из игры (где известен) */
  cap?: number;
}

/** Параметры в порядке окна игры. Бонусы предметов 45/46/47/48/77/100 — те же параметры у других видов вещей */
export const CHARACTER_PARAMS: ParamDef[] = [
  { id: "physPower", name: "Физическая сила", percent: false, group: "attack" },
  { id: "magicPower", name: "Магическая сила", percent: false, group: "attack" },
  { id: "crit", name: "Критический удар", percent: true, group: "attack", bonuses: [17, 46] },
  { id: "critDamagePower", name: "Сила критического урона", percent: true, group: "attack", bonuses: [101], stat: "critDamagePower" },
  { id: "skillPower", name: "Сила навыков", percent: true, group: "attack", bonuses: [112], stat: "skillPower" },
  { id: "penetrationPower", name: "Пробивная способность", percent: true, group: "attack", bonuses: [20, 45], stat: "penetrationPower" },
  { id: "accuracy", name: "Точность", percent: true, group: "attack", bonuses: [16, 47], stat: "accuracy", cap: 50 },
  { id: "attackSpeed", name: "Скорость атаки", percent: true, group: "attack", bonuses: [19], stat: "attackSpeed", cap: 70 },
  { id: "cooldown", name: "Перезарядка навыков", percent: true, group: "attack", bonuses: [39, 100] },
  { id: "sandCooldown", name: "Перезарядка навыков в песках", percent: true, group: "attack", bonuses: [106] },
  { id: "autoAttackPower", name: "Сила атаки", percent: true, group: "attack", bonuses: [68, 77], stat: "autoAttackPower" },
  { id: "ferocity", name: "Свирепость", percent: true, group: "attack", bonuses: [4], stat: "ferocity", cap: 50 },
  { id: "rage", name: "Ярость", percent: true, group: "attack", bonuses: [32], stat: "rage" },
  { id: "lifeSteal", name: "Кража здоровья", percent: true, group: "attack", bonuses: [37], stat: "lifeSteal" },
  { id: "stun", name: "Оглушение", percent: true, group: "attack", bonuses: [33] },
  { id: "piercing", name: "Пронзающая атака", percent: true, group: "attack", bonuses: [89] },
  { id: "exhaustingHeat", name: "Истощающий зной", percent: true, group: "attack", bonuses: [102] },
  { id: "depthsWrath", name: "Гнев глубин", percent: true, group: "attack", bonuses: [80], stat: "depthsWrath" },
  { id: "subjugation", name: "Подчинение", percent: true, group: "attack", bonuses: [103] },
  { id: "assistance", name: "Содействие", percent: true, group: "attack", bonuses: [98] },
  { id: "hp", name: "Здоровье", percent: false, group: "defense", bonuses: [25], stat: "hp" },
  { id: "energy", name: "Энергия", percent: false, group: "defense", bonuses: [26] },
  { id: "physDef", name: "Физическая защита", percent: false, group: "defense", bonuses: [1] },
  { id: "magicDef", name: "Магическая защита", percent: false, group: "defense", bonuses: [2] },
  { id: "dodge", name: "Уклонение", percent: true, group: "defense", bonuses: [15], stat: "dodge", cap: 50 },
  { id: "parry", name: "Парирование", percent: true, group: "defense", bonuses: [21], stat: "parry", cap: 30 },
  { id: "block", name: "Блокирование", percent: true, group: "defense", bonuses: [22, 48], stat: "block", cap: 25 },
  { id: "resilience", name: "Устойчивость", percent: true, group: "defense", bonuses: [18], stat: "resilience", cap: 60 },
  { id: "reliability", name: "Надёжность", percent: true, group: "defense", bonuses: [5] },
  { id: "resistance", name: "Сопротивление", percent: true, group: "defense", bonuses: [61] },
  { id: "counteraction", name: "Противодействие", percent: true, group: "defense", bonuses: [97] },
  { id: "reflect", name: "Отражение урона", percent: true, group: "defense", bonuses: [12] },
  { id: "hpRegen", name: "Регенерация здоровья", percent: false, group: "other", bonuses: [23], stat: "hpRegen" },
  { id: "energyRegen", name: "Регенерация энергии", percent: false, group: "other", bonuses: [24] },
  { id: "energyRestore", name: "Восполнение энергии", percent: true, group: "other", bonuses: [7] },
];

export const paramById = (id: string) => CHARACTER_PARAMS.find((p) => p.id === id);

/** Название параметра в описаниях игры («Увеличивает параметр "Точность"…») → параметр */
const PARAM_BY_GAME_NAME: Record<string, string> = Object.fromEntries([
  ...CHARACTER_PARAMS.map((p) => [p.name, p.id]),
  ["Надежность", "reliability"],
]);

/** Бонус предмета → параметр */
const PARAM_BY_BONUS = new Map<number, string>(CHARACTER_PARAMS.flatMap((p) => (p.bonuses ?? []).map((b) => [b, p.id] as [number, string])));
/** Приумножение здоровья (29) — % к здоровью */
const PERCENT_BONUS: Record<number, string> = { 29: "hp" };

/**
 * Что есть у персонажа без вещей, %. Крит, уклонение и устойчивость — разница между окном игры и этим расчётом у Мага
 * 34 уровня (остальные атакующие параметры сошлись); устойчивость 5% видна и у Друида без вещей с ней.
 */
export const BASE_PARAMS: Record<string, number> = { crit: 5, dodge: 5, resilience: 5 };

export type ParamSource = "base" | "manual" | "gear" | "set" | "talent" | "tree" | "book" | "guild" | "buff" | "pet" | "power";

export interface ParamLine {
  param: string;
  value: number;
  label: string;
  source: ParamSource;
  /** true — % к параметру (здоровье +4%), а не прибавка */
  multiplier?: boolean;
  /** Число известно приближённо (формула чар подобрана) */
  approx?: boolean;
}

export const SOURCE_LABEL: Record<ParamSource, string> = {
  base: "Персонаж",
  manual: "Вручную («Основная»)",
  gear: "Экипировка",
  set: "Серии предметов",
  talent: "Таланты и навыки",
  tree: "Деревья талантов",
  book: "Учебники",
  guild: "Навыки гильдии",
  buff: "Бафы",
  pet: "Питомец",
  power: "Расчёт силы",
};

/** Параметр «Прибавляет к …» навыка гильдии сверх расчёта (target): «Мощь» — ещё шанс крита, «Несокрушимость» и т.д. */
const GUILD_PARAMS: Record<number, { param: string; multiplier?: boolean }[]> = {
  1: [{ param: "physDef", multiplier: true }],
  2: [{ param: "hp", multiplier: true }],
  3: [{ param: "magicDef", multiplier: true }],
  4: [{ param: "energy", multiplier: true }],
  5: [{ param: "hpRegen", multiplier: true }],
  6: [{ param: "energyRegen", multiplier: true }],
  7: [{ param: "critDamagePower" }],
  8: [{ param: "attackSpeed" }, { param: "cooldown" }],
  19: [{ param: "penetrationPower" }, { param: "crit" }],
  24: [{ param: "accuracy" }],
  25: [{ param: "reliability" }, { param: "resistance" }],
};

// ---------- Экипировка ----------

/** Строки параметров от надетых предметов и серий. Урон (8, 9, 13, 14) — в физ./маг. силе, он в сетке ДД */
export function gearParamLines(state: CalcState, idx: EquipmentIndex): ParamLine[] {
  const lines: ParamLine[] = [];
  const add = (bonus: number, value: number, label: string, source: ParamSource, approx: boolean) => {
    if (DAMAGE_BONUS[bonus]) return;
    const percentOf = PERCENT_BONUS[bonus];
    const param = percentOf ?? PARAM_BY_BONUS.get(bonus);
    if (!param || !value) return;
    lines.push({ param, value, label, source, ...(percentOf ? { multiplier: true } : {}), ...(approx ? { approx: true } : {}) });
  };
  for (const pick of Object.values(state.gear ?? {})) {
    const row = idx.item(pick.item);
    if (!row) continue;
    const sums = new Map<number, { value: number; approx: boolean }>();
    for (const l of pickBonuses(idx, pick, state.charms)) {
      const cur = sums.get(l.bonus) ?? { value: 0, approx: false };
      sums.set(l.bonus, { value: cur.value + l.value, approx: cur.approx || !l.exact });
    }
    for (const [bonus, { value, approx }] of sums) add(bonus, Math.round(value * 100) / 100, row[1], "gear", approx);
  }
  for (const l of setBonusLines(idx, state.gear)) add(l.bonus, l.value, `Серия предметов ${l.set}`, "set", false);
  return lines;
}

// ---------- Узлы деревьев ----------

/**
 * Параметры узла дерева по его описанию из игры и числам ранга (values.ranks — %1… × 10000). Понимает
 * «Увеличивает параметр "X" у персонажа на %1», «… максимальное количество здоровья/энергии …» и
 * «… физическую и магическую силу персонажа на %1». Если чисел нет — unknown (параметр известен, значение нет).
 */
export function treeNodeParamLines(
  description: string,
  values: { percent: boolean[]; ranks: number[][] } | undefined,
  rank: number,
  label: string,
): { lines: ParamLine[]; unknown: string | null } {
  const desc = description.replace(/\s+/g, " ").trim();
  let param: string | undefined;
  let power = false;
  const named = /^Увеличивает параметр "([^"]+)" у персонажа на %1\.?$/.exec(desc);
  if (named) param = PARAM_BY_GAME_NAME[named[1]!];
  else if (/^Увеличивает максимальное количество здоровья персонажа на %1\.?$/.test(desc)) param = "hp";
  else if (/^Увеличивает максимальное количество энергии персонажа на %1\.?$/.test(desc)) param = "energy";
  else if (/^Увеличивает физическую и магическую силу персонажа на %1\.?$/.test(desc)) power = true;
  if (!param && !power) return { lines: [], unknown: null };
  const raw = values?.ranks[Math.min(Math.max(rank, 1), values.ranks.length) - 1]?.[0];
  if (raw == null) return { lines: [], unknown: param ?? "power" };
  const isPercent = values!.percent[0] ?? false;
  const value = Math.round((isPercent ? raw / 100 : raw / 10000) * 100) / 100;
  if (power) {
    return {
      lines: [
        { param: "physPower", value, label, source: "tree", multiplier: true },
        { param: "magicPower", value, label, source: "tree", multiplier: true },
      ],
      unknown: null,
    };
  }
  const def = paramById(param!)!;
  // % к числовому параметру (здоровье +4%) — множитель; к процентному — прибавка пунктов
  const multiplier = isPercent && !def.percent;
  return { lines: [{ param: param!, value, label, source: "tree", ...(multiplier ? { multiplier: true } : {}) }], unknown: null };
}

// ---------- Что пишется в state.derivedStats ----------

const CALC_STATS = new Set([...WS_STATS.meta, ...WS_STATS.state, ...WS_STATS.attack, ...WS_STATS.defense].map((d) => d.id));

/**
 * Прибавки к полям калькулятора от экипировки и узлов деревьев без привязки (state.derivedStats): процентные
 * параметры и числовые прибавки; «% к физ./маг. силе» от деревьев — physPowerPercent / magicPowerPercent.
 */
export function derivedStatsOf(lines: ParamLine[]): Record<string, number> {
  const out: Record<string, number> = {};
  const add = (k: string, v: number) => (out[k] = Math.round(((out[k] ?? 0) + v) * 100) / 100);
  for (const l of lines) {
    if (l.source !== "gear" && l.source !== "set" && l.source !== "tree" && l.source !== "pet") continue;
    if (l.param === "physPower" || l.param === "magicPower") {
      if (l.multiplier) add(l.param === "physPower" ? "physPowerPercent" : "magicPowerPercent", l.value);
      continue;
    }
    const stat = paramById(l.param)?.stat;
    if (!stat || l.multiplier || !CALC_STATS.has(stat)) continue;
    add(stat, l.value);
  }
  for (const k of Object.keys(out)) if (!out[k]) delete out[k];
  return out;
}

/** Записать прибавки (пустые — убрать поле); true — если что-то изменилось */
export function setDerivedStats(state: CalcState, stats: Record<string, number>): boolean {
  const same = JSON.stringify(state.derivedStats ?? {}) === JSON.stringify(stats);
  if (same) return false;
  if (Object.keys(stats).length) state.derivedStats = stats;
  else delete state.derivedStats;
  return true;
}

// ---------- Итог ----------

export interface ParamTotal {
  def: ParamDef;
  /** Итог: (сумма прибавок) × (1 + сумма % / 100) */
  value: number;
  flat: number;
  percent: number;
  lines: ParamLine[];
  approx: boolean;
}

/**
 * Все строки параметров: ручная прибавка, таланты, учебники, гильдия, бафы, сила (getPowerBreakdown) + строки
 * экипировки и деревьев, посчитанные снаружи (gearParamLines, treeNodeParamLines — нужны справочник и деревья).
 */
export function characterParamLines(state: CalcState, external: ParamLine[]): ParamLine[] {
  const lines: ParamLine[] = [];
  for (const [param, value] of Object.entries(BASE_PARAMS)) lines.push({ param, value, label: "Есть у персонажа без вещей", source: "base" });
  for (const def of CHARACTER_PARAMS) {
    const manual = def.stat ? state.stats[def.stat] || 0 : 0;
    if (manual) lines.push({ param: def.id, value: manual, label: "Поле на вкладке «Основная»", source: "manual" });
  }
  for (const type of ["physical", "magic"] as const) {
    const b = getPowerBreakdown(state, type);
    lines.push({ param: type === "physical" ? "physPower" : "magicPower", value: b.finalValue, label: `${Math.round(b.fixTotal)} × (1 + ${Math.round(b.percentTotal * 100) / 100}%)`, source: "power" });
  }
  for (const e of getTalentStatEntries(state)) {
    const param = Object.values(CHARACTER_PARAMS).find((p) => p.stat === e.stat || p.id === e.stat)?.id;
    if (param && e.value) lines.push({ param, value: e.value, label: e.label, source: "talent" });
  }
  for (const { book, effect } of activeBookEffects(state)) {
    if (effect.target === "power") continue;
    const param = CHARACTER_PARAMS.find((p) => p.stat === effect.target)?.id;
    if (!param) continue;
    const value = effect.per
      ? Math.floor(((state.stats[effect.per.stat] || 0) + (state.derivedStats?.[effect.per.stat] || 0)) / effect.per.step) * effect.value
      : effect.value;
    if (value) lines.push({ param, value, label: book.name, source: "book" });
  }
  for (const { book, name, value, per } of bookParamEffects(state)) {
    const param = PARAM_BY_GAME_NAME[name];
    if (param && !per) lines.push({ param, value, label: book.name, source: "book" });
  }
  for (const skill of GUILD_SKILLS) {
    const value = guildSkillValue(state, skill);
    if (!value) continue;
    for (const p of GUILD_PARAMS[skill.id] ?? []) lines.push({ param: p.param, value, label: skill.name, source: "guild", ...(p.multiplier ? { multiplier: true } : {}) });
  }
  for (const stat of ["skillPower", "penetrationPower", "autoAttackPower"]) {
    const value = getBuffStatBonusPercent(state, stat);
    if (value) lines.push({ param: stat, value, label: "Зелье и бафы группы", source: "buff" });
  }
  // Сила посчитана целиком (source "power", с прибавками derivedStats): строки деревьев по ней — только для разбора
  return [...lines, ...external];
}

/** «Перезарядка навыков в песках» — действует только на территории Альмахада */
export const sandCooldown = (lines: ParamLine[]) => lines.reduce((s, l) => (l.param === "sandCooldown" ? s + l.value : s), 0);

/** Итог по каждому параметру. Физ./маг. сила — из getPowerBreakdown (строки «power»), прочие строки по ним — разбор */
export function characterParams(lines: ParamLine[]): ParamTotal[] {
  return CHARACTER_PARAMS.map((def) => {
    const own = lines.filter((l) => l.param === def.id);
    const isPower = def.id === "physPower" || def.id === "magicPower";
    const counted = isPower ? own.filter((l) => l.source === "power") : own;
    const flat = counted.filter((l) => !l.multiplier).reduce((s, l) => s + l.value, 0);
    const percent = counted.filter((l) => l.multiplier).reduce((s, l) => s + l.value, 0);
    const value = flat * (1 + percent / 100);
    return { def, value, flat, percent, lines: own, approx: own.some((l) => l.approx) };
  });
}
