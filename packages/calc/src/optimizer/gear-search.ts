/**
 * Подбор экипировки: какие предметы и кристаллы дают больше урона в минуту в модели боя (fight.ts).
 *
 * Меняются только предметы и кристаллы. Таланты, учебники, зелья, бафы, навыки гильдии и замок остаются такими,
 * как в сборке. Руны не меняются: среди них нет увеличивающих урон. Усиление (+N) и «великий» кристалл — свойства
 * места: новый предмет получает те же, что были у старого, чтобы сравнение было честным.
 */
import {
  charmLevels, classGear, DAMAGE_BONUS, enchantFits, enchantValue, fitsSlot, GEAR_SLOTS, hasGreat, isTwoHanded, isWeapon, itemLevel, itemSub, itemType,
  MAX_UPGRADE, pickBonuses, pickEnchantOf, setGearPick, withEnchant, type EquipmentIndex, type GearPick, type ItemRow,
} from "../equipment";
import { characterParamLines, characterParams, CHARACTER_PARAMS, derivedStatsOf, gearParamLines, type ParamLine } from "../params";
import { petParamLines } from "../pet";
import type { CalcState } from "../state";
import { applyLevels, Fight, levelsOf, type FightOptions, type Policy, type SkillLevels } from "./fight";
import { bestPoints, bestRotation, type PointsOptions, type RotationPlan } from "./rotation";

export interface SearchOptions {
  fight: FightOptions;
  /** Не менять вид оружия */
  keepWeapon: boolean;
  /** Ячейки, которые не трогать */
  lockedSlots: number[];
  /** id предметов, которых нет в доступе */
  excluded: number[];
  /** Разрешить великие кристаллы во всех местах, а не только там, где они уже есть */
  greatCrystals: boolean;
  /** Подбирать прокачку навыков; null — оставить как в сборке */
  points: PointsOptions | null;
  /** Уровни навыков, которых нет в сборке калькулятора (навыки без урона) */
  levels?: SkillLevels;
}

export interface BuildVariant {
  id: string;
  title: string;
  gear: Record<string, GearPick>;
  levels: SkillLevels;
  plan: RotationPlan;
  params: Fight["params"];
  /** Все параметры персонажа, как в окне игры: id → значение */
  totals: Record<string, number>;
  /** Ячейки, где предмет или кристалл другой, чем в исходной сборке */
  changed: number[];
}

/** Сколько урона в минуту добавляет небольшая прибавка к параметру; 0 — в этом бою ничего не даёт */
export interface StatWeight {
  param: string;
  name: string;
  /** Размер прибавки */
  step: number;
  percent: boolean;
  /** Прирост урона, % */
  gain: number;
}

export interface SearchResult {
  /** Исходная сборка с её прокачкой и лучшим порядком навыков */
  source: BuildVariant;
  /** Та же экипировка с подобранной прокачкой (нет, если прокачка не подбиралась) */
  retrained: BuildVariant | null;
  variants: BuildVariant[];
  weights: StatWeight[];
}

const SLOTS = GEAR_SLOTS.filter((s) => s != null).map((s) => s.id);
const ALL_SLOTS = [...SLOTS].sort((a, b) => a - b);
/** Сколько лучших по оценке предметов проверяется прогоном боя */
const SHORTLIST = 6;
/** Вещи намного ниже уровнем не рассматриваются: лучше нынешних среди них бывают только вещи разработчиков */
const LEVEL_RANGE = 10;

type Gear = Record<string, GearPick>;

/** Сборка с другой экипировкой; treeLines — строки узлов деревьев (от экипировки не зависят) */
export function withGear(source: CalcState, gear: Gear, treeLines: ParamLine[], idx: EquipmentIndex): { state: CalcState; lines: ParamLine[] } {
  const state: CalcState = { ...source, damageGrid: { ...source.damageGrid }, gear: { ...source.gear } };
  for (const slot of ALL_SLOTS) {
    const next = gear[slot] ?? null, cur = source.gear?.[slot] ?? null;
    if (next !== cur) setGearPick(state, slot, next, idx);
  }
  const lines = [...gearParamLines(state, idx), ...treeLines, ...petParamLines(state)];
  state.derivedStats = derivedStatsOf(lines);
  return { state, lines };
}

const slotKey = (p: GearPick | undefined) => (p ? `${p.item}:${p.upgrade}:${p.enchants.map((e) => (e ? `${e.id}${e.great ? "+" : ""}` : "")).sort().join(",")}` : "");
const gearKey = (g: Gear) => ALL_SLOTS.map((s) => slotKey(g[s])).join("|");
const sameSet = (a: Gear, b: Gear) => ALL_SLOTS.map((s) => a[s]?.item ?? 0).join() === ALL_SLOTS.map((s) => b[s]?.item ?? 0).join();

/** Величины, по которым оценивается польза параметра: id, шаг */
const WEIGHT_STEPS: [string, number][] = [
  ["power", 50], ["crit", 2], ["critDamagePower", 4], ["skillPower", 2], ["penetrationPower", 2], ["cooldown", 5], ["attackSpeed", 5],
  ["piercing", 3], ["rage", 4], ["accuracy", 2], ["autoAttackPower", 5], ["assistance", 5], ["subjugation", 5],
  ["depthsWrath", 5], ["exhaustingHeat", 5], ["sandCooldown", 5],
];
/**
 * Перезарядка и скорость атаки действуют ступенями: навык и автоатака попадают в бой только между применениями
 * (записи: при скорости атаки 0–40% посох бьёт раз в 3.2 сек., то есть через навык, при 50% — раз в 1.6).
 * Малая прибавка может не дать ничего, поэтому ищется ближайшая, которая даёт.
 */
const THRESHOLD_STEPS: Record<string, number[]> = { cooldown: [5, 10, 20, 30, 40], attackSpeed: [5, 10, 20, 30, 40], sandCooldown: [5, 10, 20, 30, 40] };

/**
 * Предметы базы, которых в игре не бывает: «Очень хороший посох» (+500 000 магической силы), «Тестовый топор» и
 * другие вещи разработчиков и событий. Отличаются характеристикой, которая в полтора раза выше, чем у 90% вещей
 * того же вида от 30 уровня.
 */
export function unrealItems(idx: EquipmentIndex): Set<number> {
  const groups = new Map<string, { id: number; value: number; level: number }[]>();
  for (const r of idx.data.items) {
    r[6].forEach((bonus, i) => {
      const key = `${itemType(r)}:${isWeapon(r) ? itemSub(r) : ""}:${bonus}`;
      const list = groups.get(key) ?? [];
      list.push({ id: r[0], value: r[7][i]!, level: itemLevel(r) });
      groups.set(key, list);
    });
  }
  const out = new Set<number>(idx.data.items.filter((r) => /тестов/i.test(r[1])).map((r) => r[0]));
  for (const list of groups.values()) {
    const top = list.filter((x) => x.level >= 30).map((x) => x.value).sort((a, b) => a - b);
    if (top.length < 3) continue;
    const limit = top[Math.floor(top.length * 0.9)]! * 1.5;
    for (const x of list) if (x.value > limit) out.add(x.id);
  }
  return out;
}

class Search {
  private readonly memo = new Map<string, number>();
  /** Ценность единицы бонуса предмета: id бонуса → урон */
  private weights = new Map<number, number>();
  /** Порядки навыков, с которыми сравнивается экипировка: под разную перезарядку лучший порядок разный */
  private policies: Policy[];
  /** Порядки для этой же сборки с большей перезарядкой */
  private seeds: Policy[] = [];
  levels: SkillLevels;
  private readonly pool = new Map<number, ItemRow[]>();
  private readonly own: Gear;

  constructor(
    private readonly source: CalcState,
    private readonly treeLines: ParamLine[],
    private readonly idx: EquipmentIndex,
    private readonly options: SearchOptions,
    levels: SkillLevels,
    policy: Policy,
  ) {
    this.levels = levels;
    this.policies = [policy];
    this.seeds = this.seedPolicies();
    this.policies.push(...this.seeds);
    this.own = { ...source.gear };
    const gear = classGear(idx.data, source.classId);
    const level = source.stats.level || 34;
    const excluded = new Set([...options.excluded, ...unrealItems(idx)]);
    for (const slot of ALL_SLOTS) {
      this.pool.set(slot, idx.data.items.filter((r) => itemLevel(r) <= level && itemLevel(r) >= level - LEVEL_RANGE && !excluded.has(r[0]) && fitsSlot(r, slot, gear)));
    }
  }

  private seedPolicies(): Policy[] {
    const { fight } = this.options;
    const { state, lines } = withGear(this.source, { ...this.source.gear }, this.treeLines, this.idx);
    return [20, 40].map((more) => bestRotation(new Fight(state, this.levels, lines, this.idx, { ...fight, extra: { ...fight.extra, cooldown: fight.extra.cooldown + more } }), this.policy).policy);
  }

  get policy(): Policy {
    return this.policies[0]!;
  }

  fight(gear: Gear, levels = this.levels): Fight {
    const { state, lines } = withGear(this.source, gear, this.treeLines, this.idx);
    return new Fight(state, levels, lines, this.idx, this.options.fight);
  }

  value(gear: Gear): number {
    const key = gearKey(gear);
    let v = this.memo.get(key);
    if (v == null) {
      const fight = this.fight(gear);
      v = Math.max(...this.policies.map((p) => fight.run(p).total));
      this.memo.set(key, v);
    }
    return v;
  }

  /** Польза параметров у этой экипировки: прогоны с небольшой прибавкой */
  weigh(gear: Gear): StatWeight[] {
    const { state, lines } = withGear(this.source, gear, this.treeLines, this.idx);
    const run = (s: CalcState, l: ParamLine[]) => new Fight(s, this.levels, l, this.idx, this.options.fight).run(this.policy).total;
    const base = run(state, lines);
    const out: StatWeight[] = [];
    this.weights = new Map();
    const damage = (type: "physical" | "magic", kind: "fixed" | "percent", amount: number) => {
      const cur = state.gearSetDamage ?? { physical: { fixed: 0, percent: 0 }, magic: { fixed: 0, percent: 0 } };
      return run({ ...state, equipmentMode: "advanced", gearSetDamage: { ...cur, [type]: { ...cur[type], [kind]: cur[type][kind] + amount } } }, lines) - base;
    };
    for (const [b, d] of Object.entries(DAMAGE_BONUS)) {
      const step = d.percent ? 3 : 50;
      const gain = damage(d.type, d.percent ? "percent" : "fixed", step);
      this.weights.set(Number(b), gain / step);
      if (!d.percent) out.push({ param: d.type === "magic" ? "magicPower" : "physPower", name: d.type === "magic" ? "Магическая сила" : "Физическая сила", step, percent: false, gain: (gain / base) * 100 });
    }
    // С другой перезарядкой лучший порядок навыков другой: при прежнем она выглядела бы бесполезной
    const best = (s: CalcState, l: ParamLine[]) => bestRotation(new Fight(s, this.levels, l, this.idx, this.options.fight), this.policy).result.total;
    let bestBase: number | null = null;
    for (const [param, small] of WEIGHT_STEPS) {
      const retimed = param === "cooldown" || (param === "sandCooldown" && this.options.fight.place === "sand");
      const def = CHARACTER_PARAMS.find((p) => p.id === param);
      if (!def) continue;
      let step = small, gain = 0;
      for (const size of THRESHOLD_STEPS[param] ?? [small]) {
        const more = [...lines, { param, value: size, label: "", source: "set" as const }];
        const next: CalcState = { ...state, derivedStats: derivedStatsOf(more) };
        const g = (retimed ? best(next, more) : run(next, more)) - (retimed ? (bestBase ??= best(state, lines)) : base);
        step = size;
        gain = g;
        if (g > base * 0.003) break;
      }
      if (gain <= base * 1e-5) step = small;
      for (const b of def.bonuses ?? []) this.weights.set(b, Math.max(0, gain / step));
      out.push({ param, name: def.name, step, percent: def.percent, gain: gain > base * 1e-5 ? (gain / base) * 100 : 0 });
    }
    return out.sort((a, b) => b.gain - a.gain);
  }

  private score(pick: GearPick): number {
    let s = 0;
    for (const l of pickBonuses(this.idx, pick, this.source.charms)) s += (this.weights.get(l.bonus) ?? 0) * l.value;
    return s;
  }

  private crystals(row: ItemRow) {
    return this.idx.data.enchants.filter((e) => e.kind === "crystal" && enchantFits(e, row));
  }

  /** Предмет в ячейке: усиление, руна, «закалка» и величие кристалла — как у прежнего предмета в ней; кристалл — лучший */
  private dress(slot: number, row: ItemRow): GearPick {
    const old = this.own[slot];
    const great = this.options.greatCrystals || !!(old && pickEnchantOf(this.idx, old, "crystal")?.great);
    const upgrades = Object.values(this.own).map((p) => p.upgrade);
    const typical = upgrades.length ? upgrades.sort((a, b) => a - b)[Math.floor(upgrades.length / 2)]! : MAX_UPGRADE;
    let pick: GearPick = { item: row[0], upgrade: old?.upgrade ?? typical, enchants: [], ...(old?.extra ? { extra: old.extra } : {}) };
    const rune = old ? pickEnchantOf(this.idx, old, "rune") : null;
    if (rune && enchantFits(this.idx.enchant(rune.id)!, row)) pick = withEnchant(this.idx, pick, "rune", rune);
    let best: { id: number; value: number } | null = null;
    for (const e of this.crystals(row)) {
      const value = (this.weights.get(e.bonus) ?? 0) * enchantValue(e, row, great, charmLevels(this.idx.data, e, row, this.source.charms)).value;
      if (!best || value > best.value) best = { id: e.id, value };
    }
    if (best) pick = withEnchant(this.idx, pick, "crystal", { id: best.id, ...(great && hasGreat(this.idx.enchant(best.id)!) ? { great: true } : {}) });
    return pick;
  }

  /** Лучшие кандидаты в ячейку по оценке */
  private candidates(slot: number, gear: Gear, accept?: (r: ItemRow) => boolean, limit = SHORTLIST): GearPick[] {
    const main = gear[2] ? this.idx.item(gear[2].item) : undefined;
    const ownRow = this.own[slot] ? this.idx.item(this.own[slot]!.item) : undefined;
    const rows = this.pool.get(slot)!.filter((r) => {
      if (accept && !accept(r)) return false;
      if (slot === 4 && (!main || (isWeapon(main) && isTwoHanded(itemSub(main))))) return false;
      // Вид оружия: не меняется, если так выбрано; иначе его задаёт план оружия (weaponPlans)
      if ((slot === 2 || slot === 4) && ownRow && this.options.keepWeapon) return itemType(r) === itemType(ownRow) && itemSub(r) === itemSub(ownRow);
      if (slot === 2 && main) return itemSub(r) === itemSub(main) && itemType(r) === itemType(main);
      if (slot === 4 && gear[4]) {
        const off = this.idx.item(gear[4].item);
        return !off || (itemType(r) === itemType(off) && itemSub(r) === itemSub(off));
      }
      return true;
    });
    const scored = rows.map((r) => {
      const pick = this.dress(slot, r);
      return { pick, value: this.score(pick) };
    });
    return scored.sort((a, b) => b.value - a.value).slice(0, limit).map((s) => s.pick);
  }

  private free(slot: number): boolean {
    return !this.options.lockedSlots.includes(slot);
  }

  /** Лучшие кристаллы при тех же предметах */
  crystalPass(gear: Gear): Gear {
    let best = gear;
    for (const slot of ALL_SLOTS) {
      const pick = best[slot];
      const row = pick && this.idx.item(pick.item);
      if (!pick || !row || !this.free(slot)) continue;
      const great = this.options.greatCrystals || !!pickEnchantOf(this.idx, pick, "crystal")?.great;
      for (const e of this.crystals(row)) {
        const next = { ...best, [slot]: withEnchant(this.idx, pick, "crystal", { id: e.id, ...(great && hasGreat(e) ? { great: true } : {}) }) };
        if (this.value(next) > this.value(best) * 1.00001) best = next;
      }
    }
    return best;
  }

  /** Все замены одного предмета и пар предметов одной серии, от лучшей к худшей */
  private moves(gear: Gear, bannedSets: Set<number>): { gear: Gear; slots: number[] }[] {
    const ok = (r: ItemRow) => !r[8] || !bannedSets.has(r[8]);
    const out: { gear: Gear; slots: number[] }[] = [];
    const bySet = new Map<number, Map<number, GearPick>>();
    for (const slot of ALL_SLOTS) {
      if (!this.free(slot)) continue;
      for (const pick of this.candidates(slot, gear, ok)) if (pick.item !== gear[slot]?.item) out.push({ gear: { ...gear, [slot]: pick }, slots: [slot] });
      if (slot === 2 || slot === 4) continue;
      // Предметы серий — по одному лучшему на ячейку и серию
      for (const pick of this.candidates(slot, gear, (r) => !!r[8] && ok(r), 60)) {
        const set = this.idx.item(pick.item)![8]!;
        const slots = bySet.get(set) ?? new Map<number, GearPick>();
        if (!slots.has(slot)) slots.set(slot, pick);
        bySet.set(set, slots);
      }
    }
    for (const slots of bySet.values()) {
      const list = [...slots];
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const [a, p] = list[i]!, [b, q] = list[j]!;
          if (gear[a]?.item === p.item && gear[b]?.item === q.item) continue;
          out.push({ gear: { ...gear, [a]: p, [b]: q }, slots: [a, b] });
        }
      }
    }
    return out;
  }

  /** Спуск: лучшая замена, пока урон растёт. limit — сколько предметов можно сменить относительно исходной сборки */
  descend(from: Gear, limit = Infinity, bannedSets = new Set<number>()): Gear {
    let best = from;
    const changed = (g: Gear) => ALL_SLOTS.filter((s) => (g[s]?.item ?? 0) !== (this.own[s]?.item ?? 0)).length;
    for (let round = 0; round < 24; round++) {
      if (round % 3 === 0) this.weigh(best);
      const scored = this.moves(best, bannedSets)
        .filter((m) => changed(m.gear) <= limit)
        .map((m) => ({ ...m, value: this.value(m.gear) }))
        .sort((a, b) => b.value - a.value);
      const base = this.value(best);
      if (!scored.length || scored[0]!.value <= base * 1.0002) break;
      // Без ограничения берём сразу лучшие замены разных ячеек, если вместе они лучше, чем одна
      let next = scored[0]!.gear;
      if (limit === Infinity) {
        const taken = new Set(scored[0]!.slots);
        for (const m of scored.slice(1)) {
          if (m.value <= base || m.slots.some((s) => taken.has(s))) continue;
          const joined = { ...next };
          for (const s of m.slots) joined[s] = m.gear[s]!;
          if (this.value(joined) > this.value(next)) {
            next = joined;
            m.slots.forEach((s) => taken.add(s));
          }
        }
      }
      best = next;
    }
    return this.crystalPass(best);
  }

  /**
   * Спуск находит ближайшую вершину. Чтобы не застрять в ней, несколько раз случайно меняем пару мест и спускаемся
   * снова; случайность с постоянным началом — одинаковая сборка даёт одинаковый ответ.
   */
  explore(from: Gear, kicks: number, limit = Infinity, bannedSets = new Set<number>()): Gear {
    let best = this.descend(from, limit, bannedSets);
    let seed = 7;
    const random = (n: number) => {
      seed = (seed * 48271) % 2147483647;
      return seed % n;
    };
    const ok = (r: ItemRow) => !r[8] || !bannedSets.has(r[8]);
    const slots = ALL_SLOTS.filter((s) => this.free(s) && best[s]);
    for (let i = 0; i < kicks && slots.length; i++) {
      let start = { ...best };
      if (limit !== Infinity) start = { ...this.own };
      for (let n = 0; n < Math.min(3, limit); n++) {
        const slot = slots[random(slots.length)]!;
        const list = this.candidates(slot, start, ok);
        if (list.length) start[slot] = list[random(list.length)]!;
      }
      const next = this.descend(start, limit, bannedSets);
      if (this.value(next) > this.value(best)) best = next;
    }
    return best;
  }

  /** Стартовые варианты оружия: вид правой и левой руки */
  weaponPlans(gear: Gear): Gear[] {
    if (!this.free(2) || (this.options.keepWeapon && gear[2])) return [gear];
    this.weigh(gear);
    const info = classGear(this.idx.data, this.source.classId);
    const plans: Gear[] = gear[2] ? [gear] : [];
    for (const sub of info?.weapons ?? []) {
      const bare = { ...gear };
      delete bare[2];
      delete bare[4];
      const [main] = this.candidates(2, bare, (r) => itemSub(r) === sub, 1);
      if (!main) continue;
      const armed = { ...bare, 2: main };
      if (isTwoHanded(sub)) {
        plans.push(armed);
        continue;
      }
      const offs = new Map<string, GearPick>();
      for (const pick of this.candidates(4, armed, undefined, 400)) {
        const row = this.idx.item(pick.item)!;
        const kind = `${itemType(row)}:${itemSub(row)}`;
        if (!offs.has(kind)) offs.set(kind, pick);
      }
      for (const off of offs.values()) plans.push({ ...armed, 4: off });
      if (!offs.size) plans.push(armed);
    }
    // Дальше идут только три лучших вида
    return plans.sort((a, b) => this.replan(b).result.total - this.replan(a).result.total).slice(0, 3);
  }

  replan(gear: Gear, levels = this.levels, policy: Policy | undefined = this.policy): RotationPlan {
    return bestRotation(this.fight(gear, levels), policy);
  }

  /** Сменить порядок навыков и прокачку, по которым сравниваются предметы */
  retune(levels: SkillLevels, policy: Policy): void {
    this.levels = levels;
    this.policies = [policy];
    this.seeds = this.seedPolicies();
    this.policies.push(...this.seeds);
    this.memo.clear();
  }

  /** Добавить лучший порядок навыков этой экипировки к порядкам, с которыми идёт сравнение */
  learn(gear: Gear): void {
    const { policy } = this.replan(gear);
    const key = (p: Policy) => `${p.hold}:${p.order.join()}`;
    if (this.policies.some((p) => key(p) === key(policy))) return;
    this.policies = [this.policies[0]!, ...this.seeds, ...this.policies.slice(1 + this.seeds.length).slice(-2), policy];
    this.memo.clear();
  }

  /** Экипировка без предметов этих серий: на их место — лучшие по оценке */
  without(gear: Gear, sets: Set<number>): Gear {
    const out = { ...gear };
    const inSet = (r: ItemRow | undefined) => !!r?.[8] && sets.has(r[8]);
    for (const slot of ALL_SLOTS) {
      if (!out[slot] || !inSet(this.idx.item(out[slot]!.item)) || !this.free(slot)) continue;
      const [pick] = this.candidates(slot, out, (r) => !inSet(r), 1);
      if (pick) out[slot] = pick;
    }
    return out;
  }

  setsOf(gear: Gear): Set<number> {
    const count = new Map<number, number>();
    for (const p of Object.values(gear)) {
      const set = this.idx.item(p.item)?.[8];
      if (set) count.set(set, (count.get(set) ?? 0) + 1);
    }
    return new Set([...count].filter(([, n]) => n >= 2).map(([s]) => s));
  }
}

export interface SearchProgress {
  stage: string;
  done: number;
  total: number;
}

/** Полный подбор: исходная сборка, прокачка и варианты экипировки. treeLines — строки узлов деревьев (treeParamLines сайта) */
export function searchBuilds(source: CalcState, treeLines: ParamLine[], idx: EquipmentIndex, options: SearchOptions, progress?: (p: SearchProgress) => void): SearchResult {
  const total = options.points ? 7 : 6;
  let done = 0;
  const step = (stage: string) => progress?.({ stage, done: done++, total });
  const own: Gear = { ...source.gear };
  const levels = levelsOf(source, options.levels);

  step("Порядок навыков для вашей сборки");
  const { state, lines } = withGear(source, own, treeLines, idx);
  const first = new Fight(state, levels, lines, idx, options.fight);
  const plan = bestRotation(first);
  const search = new Search(source, treeLines, idx, options, levels, plan.policy);
  const changedOf = (g: Gear) => ALL_SLOTS.filter((s) => slotKey(g[s]) !== slotKey(own[s]));
  const totalsOf = (gear: Gear, l: SkillLevels) => {
    const built = withGear(source, gear, treeLines, idx);
    applyLevels(built.state, l);
    return Object.fromEntries(characterParams(characterParamLines(built.state, built.lines)).map((p) => [p.def.id, p.value]));
  };
  const original: BuildVariant = { id: "source", title: "Ваша сборка", gear: own, levels, plan, params: first.params, totals: totalsOf(own, levels), changed: [] };
  const weights = search.weigh(own);

  const tune = (gear: Gear, from: SkillLevels, policy: Policy) => {
    const built = withGear(source, gear, treeLines, idx);
    return bestPoints(built.state, from, built.lines, idx, options.fight, options.points!, policy);
  };
  let retrained: BuildVariant | null = null;
  if (options.points) {
    step("Прокачка навыков");
    const p = tune(own, levels, plan.policy);
    retrained = { id: "points", title: "Та же экипировка, другая прокачка", gear: own, levels: p.levels, plan: p, params: first.params, totals: totalsOf(own, p.levels), changed: [] };
    search.retune(p.levels, p.policy);
  }

  const found: { id: string; title: string; gear: Gear }[] = [];
  const finish = (id: string, title: string, gear: Gear) => {
    if (changedOf(gear).length && !found.some((f) => gearKey(f.gear) === gearKey(gear))) found.push({ id, title, gear });
  };

  step("Кристаллы");
  search.weigh(own);
  const crystals = search.crystalPass(own);
  finish("crystals", "Те же вещи, другие кристаллы", crystals);
  step("Одна замена");
  let one = search.descend(own, 1);
  search.learn(one);
  one = search.descend(own, 1);
  finish("one", "Одна новая вещь", one);
  step("Три замены");
  let three = search.explore(one, 3, 3);
  search.learn(three);
  three = search.descend(three, 3);
  finish("three", "До трёх новых вещей", three);

  step("Лучшая экипировка");
  const full = (starts: Gear[], bannedSets?: Set<number>) => {
    let best: { gear: Gear; total: number } | null = null;
    for (const start of starts) {
      search.learn(start);
      let gear = search.explore(start, 4, Infinity, bannedSets);
      search.learn(gear);
      gear = search.descend(gear, Infinity, bannedSets);
      const total = search.replan(gear).result.total;
      if (!best || total > best.total) best = { gear, total };
    }
    return best!.gear;
  };
  const plans = search.weaponPlans(own);
  const best = full([three, ...plans.filter((p) => p !== own)]);
  finish("best", "Лучшая экипировка", best);
  step("Вариант с другими сериями");
  const sets = search.setsOf(best);
  if (sets.size) {
    const other = full([search.without(own, sets)], sets);
    if (!sameSet(other, best)) finish("other", "Без серий из лучшего варианта", other);
  }

  const variants = found.map((f): BuildVariant => {
    const p = options.points ? tune(f.gear, search.levels, search.policy) : { levels: search.levels, ...search.replan(f.gear) };
    return { ...f, levels: p.levels, plan: { policy: p.policy, result: p.result }, params: search.fight(f.gear, p.levels).params, totals: totalsOf(f.gear, p.levels), changed: changedOf(f.gear) };
  });
  variants.sort((a, b) => b.plan.result.total - a.plan.result.total);
  // После подбора прокачки первым может оказаться другой вариант
  if (variants[0] && (variants[0].id === "other" || variants[0].id === "best")) {
    for (const v of variants) if (v.id === "best") v.title = "Ещё один полный вариант";
    variants[0].title = "Лучшая экипировка";
  }
  // Полная замена не лучше частичной — незачем показывать
  const useful = variants.filter((v) => v.id === "other" || !variants.some((x) => x !== v && x.changed.length <= v.changed.length && x.plan.result.total > v.plan.result.total));
  return { source: original, retrained, variants: useful, weights };
}
