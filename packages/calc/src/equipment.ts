/**
 * Экипировка из игры: предметы, усиление (+N), чары (руны и кристаллы) и их перевод в сетку ДД.
 *
 * Справочник (EquipmentData) генерирует tools/import-equipment.mjs из архива игры; здесь только формулы.
 * Формулы выведены в ../ws-dd-counter по пакетам сервера (docs/character.md, «Формула усиления»):
 *  - усиление: прибавка к первому бонусу = a(N) × значение на +0 + b(N), точно до сотых;
 *  - чары с формулой в архиве (formula_flexible_bonus.csd): многочлен от уровня предмета, великие — от уровня + 4;
 *  - чары урона оружия: в архиве формулы нет. Магическая сила — точно, физический урон — приближённо (±1).
 */
import { WS_DAMAGE_GRID } from "./data/damage-grid";
import { getDamageTypes, setDamageGridCell, type CalcState } from "./state";
import type { DamageType } from "./types";

/** [id, название, тип, подтип, требуемый уровень, иконка, бонусы, значения ×100, серия?] */
export type ItemRow = [number, string, number, number, number, number, number[], number[], number?];

/** Серия предметов: первый бонус — с двух надетых предметов серии, второй — при полной серии (full мест; не проверено) */
export interface ItemSet {
  bonuses: [bonus: number, value: number][];
  full: number;
}

export interface EnchantDef {
  id: number;
  name: string;
  kind: "rune" | "crystal";
  bonus: number;
  /** На какое оружие: 1 одноручное, 2 двуручное ближнего боя, 4 дальнего боя и посохи */
  weapon: number;
  /** Типы предметов-не оружия (см. ITEM_TYPE) */
  types: number[];
  /** Только для этого вида оружия (кристаллы урона) */
  weaponSub: number | null;
  level: number;
  icon: number;
  /** Постоянное значение ×100 */
  value?: number;
  /** Значение от уровня предмета: k0 + k1·L + … + k4·L⁴, округление до decimals знаков; fitted — формулы в архиве нет,
   *  подобрана по пакетам сервера (import-equipment.mjs, FITTED) */
  formula?: { k: number[]; decimals: number; fitted?: boolean };
  /** Урон оружия: формулы в архиве нет, см. weaponDamageEnchant */
  weaponDamage?: true;
}

export interface ClassGear {
  /** id класса в игре */
  id: number;
  /** Подтипы брони: 0 ткань, 1 кожа, 2 латы */
  armor: number[];
  /** Подтипы оружия (WEAPON_NAMES) */
  weapons: number[];
  shield: boolean;
}

export interface EquipmentData {
  version: string;
  /** id бонуса → [название, 1 — процент] */
  bonuses: Record<string, [string, number]>;
  /** Название класса в игре → что носит */
  classes: Record<string, ClassGear>;
  enchants: EnchantDef[];
  /** Убранные фиксированные чары: id → id универсальных того же вида и бонуса (для старых сохранений) */
  retiredEnchants?: Record<string, number>;
  /** Таланты «Чарующий …» (нет в старых справочниках) */
  charms?: CharmTalent[];
  /** Серии предметов (нет в старых справочниках) */
  sets?: Record<string, ItemSet>;
  items: ItemRow[];
}

/** Талант «Чарующий …»: чары с этим бонусом в этих местах считаются на levels уровней выше */
export interface CharmTalent {
  talent: number;
  name: string;
  bonus: number;
  /** Типы предметов (ITEM_TYPE) */
  types: number[];
  levels: number;
}

export interface EnchantPick {
  id: number;
  great?: boolean;
}

/** Выбранный предмет в ячейке */
export interface GearPick {
  item: number;
  /** +N, 0…10 */
  upgrade: number;
  enchants: (EnchantPick | null)[];
  /**
   * Прибавки от талантов «Закалённое …» (bonus, значение ×100) — готовые числа из пакетов сервера, есть только
   * у предметов, перенесённых из ddmeter
   */
  extra?: { bonus: number; value: number }[];
}

export const ITEM_TYPE = {
  melee: 0,
  ranged: 1,
  chest: 2,
  shield: 3,
  cloak: 4,
  head: 5,
  belt: 6,
  hands: 7,
  feet: 8,
  amulet: 9,
  ring: 10,
  bracelet: 37,
} as const;

export const WEAPON_NAMES: Record<number, string> = {
  0: "Кинжал",
  1: "Одноручный меч",
  2: "Двуручный меч",
  3: "Одноручный топор",
  4: "Двуручный топор",
  5: "Одноручная булава",
  6: "Двуручная булава",
  7: "Древковое",
  8: "Посох",
  10: "Лук",
  11: "Арбалет",
};
export const ARMOR_NAMES: Record<number, string> = { 0: "Ткань", 1: "Кожа", 2: "Латы" };

/** Одноручное оружие (подтипы); остальное двуручное */
const ONE_HANDED = new Set([0, 1, 3, 5]);
export const isTwoHanded = (sub: number) => !ONE_HANDED.has(sub);

/** Класс калькулятора → id класса в игре (classes.csd) */
export const GAME_CLASS_ID: Record<string, number> = {
  paladin: 1,
  priest: 2,
  mage: 3,
  barbarian: 4,
  rogue: 5,
  shaman: 6,
  blade_dancer: 7,
  ranger: 8,
  druid: 9,
  death_knight: 10,
  necromancer: 11,
  warlock: 12,
  seeker: 13,
  hunter: 14,
  warden: 15,
  charmer: 16,
  templar: 17,
  chieftain: 18,
  beastmaster: 19,
  reaper: 20,
};

export interface GearSlot {
  /** Номер ячейки, как в пакетах игры */
  id: number;
  name: string;
  /** Ячейка сетки ДД (WS_DAMAGE_GRID), куда идёт урон слота */
  gridCell: string | null;
}

/** Ячейки экипировки в порядке окна персонажа (3 × 5, как в игре; костюм не учитывается) */
export const GEAR_SLOTS: (GearSlot | null)[] = [
  { id: 0, name: "Плащ", gridCell: "dd_r1c1" },
  { id: 1, name: "Голова", gridCell: "dd_r1c2" },
  { id: 8, name: "Амулет", gridCell: "dd_r1c3" },
  { id: 2, name: "Оружие", gridCell: "dd_r2c1" },
  { id: 3, name: "Тело", gridCell: "dd_r2c2" },
  { id: 4, name: "Левая рука", gridCell: "dd_r2c3" },
  null,
  null,
  { id: 5, name: "Руки", gridCell: "dd_r3c3" },
  { id: 10, name: "Кольцо", gridCell: "dd_r5c1" },
  { id: 9, name: "Пояс", gridCell: "dd_r4c2" },
  { id: 11, name: "Кольцо", gridCell: "dd_r5c3" },
  { id: 12, name: "Браслет", gridCell: "dd_r4c1" },
  { id: 6, name: "Ноги", gridCell: null },
  { id: 13, name: "Браслет", gridCell: "dd_r4c3" },
];

const SLOT_TYPES: Record<number, number[]> = {
  0: [ITEM_TYPE.cloak],
  1: [ITEM_TYPE.head],
  2: [ITEM_TYPE.melee, ITEM_TYPE.ranged],
  3: [ITEM_TYPE.chest],
  4: [ITEM_TYPE.shield, ITEM_TYPE.melee],
  5: [ITEM_TYPE.hands],
  6: [ITEM_TYPE.feet],
  8: [ITEM_TYPE.amulet],
  9: [ITEM_TYPE.belt],
  10: [ITEM_TYPE.ring],
  11: [ITEM_TYPE.ring],
  12: [ITEM_TYPE.bracelet],
  13: [ITEM_TYPE.bracelet],
};

const ARMOR_TYPES = new Set<number>([ITEM_TYPE.chest, ITEM_TYPE.head, ITEM_TYPE.hands, ITEM_TYPE.feet, ITEM_TYPE.belt]);

export const itemType = (row: ItemRow) => row[2];
export const itemSub = (row: ItemRow) => row[3];
export const itemLevel = (row: ItemRow) => row[4];
export const isWeapon = (row: ItemRow) => row[2] === ITEM_TYPE.melee || row[2] === ITEM_TYPE.ranged;

/** Что класс носит; без класса — всё */
export function classGear(data: EquipmentData, classId: string | null): ClassGear | null {
  const gameId = classId ? GAME_CLASS_ID[classId] : undefined;
  if (gameId == null) return null;
  return Object.values(data.classes).find((c) => c.id === gameId) ?? null;
}

/**
 * Можно ли надеть предмет в ячейку. Левая рука: щит у классов со щитом, иначе второе одноручное оружие;
 * при двуручном оружии в правой руке левая пуста.
 */
export function fitsSlot(row: ItemRow, slot: number, gear: ClassGear | null, mainHand?: ItemRow | null): boolean {
  const type = itemType(row), sub = itemSub(row);
  if (!SLOT_TYPES[slot]?.includes(type)) return false;
  if (slot === 4) {
    if (mainHand && isWeapon(mainHand) && isTwoHanded(itemSub(mainHand))) return false;
    if (type === ITEM_TYPE.shield) return !gear || gear.shield;
    if (gear?.shield) return false;
    if (!isWeapon(row) || isTwoHanded(sub)) return false;
  }
  if (!gear) return true;
  if (isWeapon(row)) return gear.weapons.includes(sub);
  if (ARMOR_TYPES.has(type)) return gear.armor.includes(sub);
  return true;
}

// ---------- Усиление ----------

const A_PHYS_DEF = [0, 0.06, 0.1, 0.15, 0.24, 0.37, 0.53, 0.72, 0.98, 1.34, 1.85];
const A_MAGIC_DEF = [0, 0.11, 0.18, 0.25, 0.35, 0.47, 0.63, 0.85, 1.15, 1.52, 2.0];
const A_WEAPON = [0, 0.02, 0.04, 0.06, 0.1, 0.14, 0.21, 0.33, 0.49, 0.66, 0.86];
export const MAX_UPGRADE = 10;

/**
 * a × база, ×100, до целого. На 1580 прибавках из пакетов не сходятся 7, все — ровно половина
 * (0.15 × 39150 = 5872.5): сервер округляет такие то вверх, то вниз, разница 0.01.
 */
const scaled = (a: number, base100: number) => Math.round(a * base100);

/**
 * Прибавка от усиления к первому бонусу предмета, ×100 (как присылает сервер).
 * Защита: a × база + 6 + 4N (Магическая защита колец и браслетов на +8 — 42 вместо 38).
 * Урон оружия: a × база + N у одноручного, 2N у двуручного.
 */
export function upgradeAddition(row: ItemRow, upgrade: number): number {
  const n = Math.max(0, Math.min(MAX_UPGRADE, Math.round(upgrade)));
  const bonus = row[6][0], base = row[7][0];
  if (!n || bonus == null || base == null) return 0;
  if (bonus === 1 || bonus === 2) {
    const a = (bonus === 1 ? A_PHYS_DEF : A_MAGIC_DEF)[n]!;
    const jewel = itemType(row) === ITEM_TYPE.ring || itemType(row) === ITEM_TYPE.bracelet;
    const b = bonus === 2 && n === 8 && jewel ? 42 : 6 + 4 * n;
    return scaled(a, base) + b * 100;
  }
  if ((bonus === 8 || bonus === 9) && isWeapon(row)) {
    return scaled(A_WEAPON[n]!, base) + (isTwoHanded(itemSub(row)) ? 2 * n : n) * 100;
  }
  return 0;
}

// ---------- Чары ----------

/** Великие чары считаются как обычные на 4 уровня выше («Бонус от великих чар на 4 уровня выше обычного») */
export const GREAT_LEVELS = 4;

/** Физический урон чар относительно булавы (по кристаллам с постоянным значением, ур. 24) */
const PHYS_WEAPON_FACTOR: Record<number, number> = {
  0: 32 / 45,
  1: 38 / 45,
  2: 60 / 45,
  3: 42 / 45,
  4: 60 / 45,
  5: 1,
  6: 60 / 45,
  7: 64 / 45,
  10: 53 / 45,
  11: 62 / 45,
};

/** Физический урон чар булавы от уровня: кубическая кривая по наблюдениям (ур. 8–38) */
const physMaceCurve = (x: number) => 4.1951 + 1.1863 * x + 0.020262 * x * x + 0.00008244 * x * x * x;

/**
 * Урон чар оружия (кристаллы под вид оружия). Сервер не присылает формулу:
 *  - Магическая сила — точно: посох и одноручная булава 2x + 4, двуручная булава и древковое 3x + 5;
 *  - Физический урон — приближённо (на ур. 30–34 точно или ±1, ниже 27 погрешность больше).
 * x — уровень предмета, у великих чар + 4.
 */
export function weaponDamageEnchant(bonus: number, sub: number, x: number): { value: number; exact: boolean } {
  if (bonus === 9) return { value: sub === 6 || sub === 7 ? 3 * x + 5 : 2 * x + 4, exact: true };
  return { value: Math.round((PHYS_WEAPON_FACTOR[sub] ?? 1) * physMaceCurve(x)), exact: false };
}

/** Можно ли вставить чары в предмет */
export function enchantFits(e: EnchantDef, row: ItemRow): boolean {
  if (isWeapon(row)) {
    const sub = itemSub(row);
    if (e.weaponSub != null && e.weaponSub !== sub) return false;
    const bit = itemType(row) === ITEM_TYPE.ranged ? 4 : isTwoHanded(sub) ? 2 : 1;
    return (e.weapon & bit) !== 0;
  }
  return e.types.includes(itemType(row));
}

/**
 * Слоты чар предмета, как в окне предмета в игре: один кристалл и одна руна (их бонусы не пересекаются,
 * поэтому слот определяется видом чар). В GearPick.enchants — сначала кристалл, затем руна.
 */
export function pickEnchantOf(idx: EquipmentIndex, pick: GearPick, kind: EnchantDef["kind"]): EnchantPick | null {
  return pick.enchants.find((p) => p && idx.enchant(p.id)?.kind === kind) ?? null;
}

/** Предмет с заменой чар в слоте kind (next = null — снять) */
export function withEnchant(idx: EquipmentIndex, pick: GearPick, kind: EnchantDef["kind"], next: EnchantPick | null): GearPick {
  const crystal = kind === "crystal" ? next : pickEnchantOf(idx, pick, "crystal");
  const rune = kind === "rune" ? next : pickEnchantOf(idx, pick, "rune");
  return { ...pick, enchants: [crystal, rune].filter((p): p is EnchantPick => !!p) };
}

/** Бывают ли у чар великие (значение зависит от уровня) */
export const hasGreat = (e: EnchantDef) => !!(e.formula || e.weaponDamage);

function roundTo(value: number, decimals: number): number {
  const f = 10 ** decimals;
  return Math.round(value * f + 1e-9) / f;
}

/**
 * Чары в двуручном оружии (двуручное ближнего боя, посохи, луки, арбалеты): в архиве одна формула на бонус,
 * но сервер считает их сильнее. Многочлены подобраны по пакетам сервера (все точки, обычные и великие, с талантом):
 * Свирепость 0.5 + 0.75L (в одноручном 0.45L), Кровожадность 0.5 + 0.7L (0.35L), Отражение урона —
 * вдвое (0.8 + 0.2L), Уклонение 1 + 0.18L (0.7 + 0.1L), Руна отражения 0.17L (0.1L).
 */
const TWO_HANDED_FORMULA: Record<number, { k: number[]; decimals: number }> = {
  4: { k: [0.5, 0.75], decimals: 2 },
  80: { k: [0.5, 0.7], decimals: 2 },
  12: { k: [0.8, 0.2], decimals: 2 },
  15: { k: [1, 0.18], decimals: 1 },
  21: { k: [0, 0.17], decimals: 1 },
};

const inTwoHanded = (row: ItemRow) => itemType(row) === ITEM_TYPE.ranged || (isWeapon(row) && isTwoHanded(itemSub(row)));

/**
 * Сдвиг уровня чар в месте, которого нет в архиве (по пакетам сервера): Перезарядка навыков в браслетах —
 * на 6 уровней ниже (0.15 × уровень, без постоянной части; 21 браслет, обычные и великие, с талантом и без).
 */
const PLACE_LEVEL_SHIFT: Record<string, number> = { [`39:${ITEM_TYPE.bracelet}`]: -6, [`89:${ITEM_TYPE.bracelet}`]: -6 };

/** Подобранные формулы, проверенные только на двуручном оружии (Истощающий зной — посох): в остальном — «≈» */
const FITTED_TWO_HANDED_ONLY = new Set([102]);

/** Таланты «Чарующий …», которые поднимают уровень этих чар в этом предмете */
export function charmsFor(data: EquipmentData, e: EnchantDef, row: ItemRow): CharmTalent[] {
  if (!e.formula) return [];
  return (data.charms ?? []).filter((c) => c.bonus === e.bonus && c.types.includes(itemType(row)));
}

/**
 * Значение чар в предмете (в единицах бонуса, не ×100) и точно ли оно известно.
 * charmLevels — сколько уровней добавляют таланты «Чарующий …» (charmsFor).
 */
export function enchantValue(e: EnchantDef, row: ItemRow, great = false, charmLevels = 0): { value: number; exact: boolean } {
  const x = itemLevel(row) + (great && hasGreat(e) ? GREAT_LEVELS : 0);
  if (e.formula) {
    const L = x + charmLevels + (PLACE_LEVEL_SHIFT[`${e.bonus}:${itemType(row)}`] ?? 0);
    const f = (inTwoHanded(row) && TWO_HANDED_FORMULA[e.bonus]) || e.formula;
    const v = f.k.reduce((sum, k, i) => sum + k * L ** i, 0);
    const exact = !FITTED_TWO_HANDED_ONLY.has(e.bonus) || inTwoHanded(row);
    return { value: roundTo(v, f.decimals), exact };
  }
  if (e.weaponDamage) return weaponDamageEnchant(e.bonus, itemSub(row), x);
  return { value: (e.value ?? 0) / 100, exact: true };
}

// ---------- Итог по предмету ----------

export interface BonusLine {
  bonus: number;
  value: number;
  /** Откуда: предмет, усиление, чары, талант «Закалённое …», бонус серии */
  source: "item" | "upgrade" | "enchant" | "talent" | "set";
  exact: boolean;
}

export interface EquipmentIndex {
  data: EquipmentData;
  item: (id: number) => ItemRow | undefined;
  enchant: (id: number) => EnchantDef | undefined;
}

export function indexEquipment(data: EquipmentData): EquipmentIndex {
  const items = new Map(data.items.map((r) => [r[0], r]));
  const enchants = new Map(data.enchants.map((e) => [e.id, e]));
  const retired = data.retiredEnchants ?? {};
  return { data, item: (id) => items.get(id), enchant: (id) => enchants.get(id) ?? enchants.get(retired[id]!) };
}

/** Сколько уровней дают взятые таланты «Чарующий …» этим чарам в этом предмете */
export function charmLevels(data: EquipmentData, e: EnchantDef, row: ItemRow, taken: readonly number[] = []): number {
  return charmsFor(data, e, row)
    .filter((c) => taken.includes(c.talent))
    .reduce((sum, c) => sum + c.levels, 0);
}

/** Все бонусы предмета в ячейке: свои (+0), прибавка от усиления, чары. charms — взятые таланты «Чарующий …» */
export function pickBonuses(idx: EquipmentIndex, pick: GearPick, charms: readonly number[] = []): BonusLine[] {
  const row = idx.item(pick.item);
  if (!row) return [];
  const lines: BonusLine[] = row[6].map((bonus, i) => ({ bonus, value: row[7][i]! / 100, source: "item", exact: true }));
  const up = upgradeAddition(row, pick.upgrade);
  if (up) lines.push({ bonus: row[6][0]!, value: up / 100, source: "upgrade", exact: true });
  for (const p of pick.enchants) {
    const e = p && idx.enchant(p.id);
    if (!e || !enchantFits(e, row)) continue;
    const levels = charmLevels(idx.data, e, row, charms);
    lines.push({ bonus: e.bonus, ...enchantValue(e, row, p!.great, levels), source: "enchant" });
  }
  for (const x of pick.extra ?? []) lines.push({ bonus: x.bonus, value: x.value / 100, source: "talent", exact: true });
  return lines;
}

/**
 * Бонусы серий надетых предметов. Первый бонус серии — с двух предметов (проверено по окну игры: «чаровников
 * Великого Совета», балахон + башмаки — Перезарядка навыков 8.8%, а второй при двух не действует); второй — при
 * полной серии (проверено по пакету сервера: полная серия «Тороса», 4 из 4 — Сопротивление +4.54%). При трёх из
 * четырёх — не проверено, считается неактивным.
 */
export function setBonusLines(idx: EquipmentIndex, gear: Record<string, GearPick> | undefined): (BonusLine & { set: number })[] {
  const count = new Map<number, number>();
  for (const p of Object.values(gear ?? {})) {
    const set = idx.item(p.item)?.[8];
    if (set) count.set(set, (count.get(set) ?? 0) + 1);
  }
  const lines: (BonusLine & { set: number })[] = [];
  for (const [set, n] of count) {
    const def = idx.data.sets?.[set];
    if (!def || n < 2) continue;
    def.bonuses.forEach(([bonus, value], i) => {
      if (i === 0) lines.push({ bonus, value: value / 100, source: "set", exact: true, set });
      else if (n >= def.full) lines.push({ bonus, value: value / 100, source: "set", exact: true, set });
    });
  }
  return lines;
}

/** Сумма по бонусам (с учётом точности) */
export function sumBonuses(lines: BonusLine[]): Map<number, { value: number; exact: boolean }> {
  const out = new Map<number, { value: number; exact: boolean }>();
  for (const l of lines) {
    const cur = out.get(l.bonus) ?? { value: 0, exact: true };
    out.set(l.bonus, { value: Math.round((cur.value + l.value) * 100) / 100, exact: cur.exact && l.exact });
  }
  return out;
}

/** Бонусы урона: фикс. и % по типу */
export const DAMAGE_BONUS: Record<number, { type: DamageType; percent: boolean }> = {
  8: { type: "physical", percent: false },
  9: { type: "magic", percent: false },
  13: { type: "physical", percent: true },
  14: { type: "magic", percent: true },
};

/** Урон предмета в ячейке для сетки ДД: по типу — фикс. и % */
export function pickDamage(
  idx: EquipmentIndex,
  pick: GearPick,
  charms: readonly number[] = [],
): Record<DamageType, { fixed: number; percent: number }> {
  const out = { physical: { fixed: 0, percent: 0 }, magic: { fixed: 0, percent: 0 } };
  for (const [bonus, { value }] of sumBonuses(pickBonuses(idx, pick, charms))) {
    const d = DAMAGE_BONUS[bonus];
    if (d) out[d.type][d.percent ? "percent" : "fixed"] += value;
  }
  return out;
}

// ---------- Выбор предмета в ячейку ----------

/**
 * Ставит предмет в ячейку (null — снять) и переписывает его урон в ячейку сетки ДД.
 * Тип урона ячейки — тот, что даёт предмет (у ячеек «только маг.» — магический); у ячеек с выбором
 * «фикс. / %» — процент, только если фиксированного урона нет. Двуручное оружие снимает предмет с левой руки.
 */
export function setGearPick(state: CalcState, slot: number, pick: GearPick | null, idx: EquipmentIndex): void {
  const gear = { ...state.gear };
  if (pick) gear[slot] = pick;
  else delete gear[slot];
  const main = gear[2] && idx.item(gear[2].item);
  const clearOffHand = slot === 2 && gear[4] && main && isWeapon(main) && isTwoHanded(itemSub(main));
  if (clearOffHand) delete gear[4];
  if (Object.keys(gear).length) state.gear = gear;
  else delete state.gear;
  writeSlotDamage(state, slot, idx);
  if (clearOffHand) writeSlotDamage(state, 4, idx);
  writeSetDamage(state, idx);
}

/** Урон от бонусов серий (8/9 фикс., 13/14 %) — в state.gearSetDamage: в сетке ДД для серий ячейки нет */
function writeSetDamage(state: CalcState, idx: EquipmentIndex): void {
  const out: Record<DamageType, { fixed: number; percent: number }> = { physical: { fixed: 0, percent: 0 }, magic: { fixed: 0, percent: 0 } };
  let any = false;
  for (const l of setBonusLines(idx, state.gear)) {
    const d = DAMAGE_BONUS[l.bonus];
    if (!d) continue;
    out[d.type][d.percent ? "percent" : "fixed"] += l.value;
    any = true;
  }
  if (any) state.gearSetDamage = out;
  else delete state.gearSetDamage;
}

/**
 * Берёт или снимает талант «Чарующий …» и пересчитывает ячейки с экипировкой. Без справочника (idx) — только
 * отметка: «Чарующие» таланты не трогают урон в сетке (чары урона оружия к ним не относятся).
 */
export function setCharm(state: CalcState, talent: number, taken: boolean, idx?: EquipmentIndex): void {
  const charms = new Set(state.charms);
  if (taken) charms.add(talent);
  else charms.delete(talent);
  if (charms.size) state.charms = [...charms].sort((a, b) => a - b);
  else delete state.charms;
  if (idx) for (const slot of Object.keys(state.gear ?? {})) writeSlotDamage(state, Number(slot), idx);
}

function writeSlotDamage(state: CalcState, slot: number, idx: EquipmentIndex): void {
  const cellId = GEAR_SLOTS.find((s) => s?.id === slot)?.gridCell;
  const cell = cellId && WS_DAMAGE_GRID.find((c) => c.id === cellId);
  if (!cell || cell.locked) return;
  const pick = state.gear?.[slot];
  const dmg = pick ? pickDamage(idx, pick, state.charms) : { physical: { fixed: 0, percent: 0 }, magic: { fixed: 0, percent: 0 } };
  const classTypes = getDamageTypes(state.classId);
  const size = (t: DamageType) => dmg[t].fixed + dmg[t].percent;
  const type: DamageType = cell.magicOnly
    ? "magic"
    : classTypes.length === 1
      ? classTypes[0]!
      : size("magic") > size("physical")
        ? "magic"
        : size("physical") > 0
          ? "physical"
          : state.damageGrid[cell.id]!.type;
  // Как в игре: урон целым (дробная часть отбрасывается), проценты — до сотых
  const fixed = Math.floor(dmg[type].fixed + 1e-9);
  const percent = Math.round(dmg[type].percent * 100) / 100;
  const patch =
    cell.mode === "dual"
      ? { type, value: fixed, percentValue: percent }
      : cell.mode === "choice" && percent && !fixed
        ? { type, mode: "percent" as const, value: percent }
        : { type, mode: "fixed" as const, value: fixed };
  setDamageGridCell(state, cell.id, patch);
  state.equipmentMode = "advanced";
}
