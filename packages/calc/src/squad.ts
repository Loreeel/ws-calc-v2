/**
 * Отряд для оптимизатора: какие бафы, таланты, дебаффы, реликвии, групповые учебники и питомцы других игроков группы
 * действуют на персонажа. Хранится в настройках оптимизатора (FightOptions.squad), а не в сборке.
 *
 * Числа навыков — data/skill-args.ts и data/target-debuffs.ts, талантов — trees.json (сверка — squad.test.ts), учебников и реликвий —
 * game-skills.ts. Одинаковые эффекты от двух игроков не складываются: берётся более сильный.
 *
 * Предположения, записями не проверенные:
 *  - «Адепт леса» и «Ярость небес» складывают параметр всей группы; сколько его у соотрядников, неизвестно — ALLY;
 *  - «Узы проклятых» и «Праведность» срабатывают с шансом крита хозяина таланта — берётся шанс самого персонажа.
 */
import { WS_CLASSES } from "./data/classes";
import { SKILL_ARGS } from "./data/skill-args";
import { WS_TARGET_DEBUFFS, type TargetDebuff } from "./data/target-debuffs";
import { gameBook } from "./books";
import { petById, type Gain, type GainTarget } from "./pet";
import { GAME_RELIC_DEFS } from "./relics";
import type { CalcState } from "./state";

/** Соотрядников, не считая самого персонажа */
export const SQUAD_MAX = 4;

export interface SquadMember {
  classId: string;
  /** Навыки-бафы: id навыка игры → уровень */
  skills: Record<number, number>;
  /** Взятые таланты: id таланта игры */
  talents: number[];
  /** Дебаффы на цели: id из WS_TARGET_DEBUFFS → уровень */
  debuffs: Record<string, number>;
  /** Реликвии из GROUP_RELICS и учебники из GROUP_BOOKS */
  relics: number[];
  books: number[];
  /** Питомец (Pet.id): действуют только его групповые навыки */
  pet?: number;
}

export interface Squad {
  on: boolean;
  members: SquadMember[];
  /** Доля времени, которую держатся бафы с длительностью, % */
  uptime: number;
  /** «Тотем стервятника» */
  vulture: boolean;
  /** «Тотемов скарабея», штук */
  scarabs: number;
}

/** 85% — среднее по рейдам из записей: от 71% у «Глаза дракона» до 92% у «Помощи богов» */
export const DEFAULT_SQUAD: Squad = { on: true, members: [], uptime: 85, vulture: false, scarabs: 0 };

export interface SquadSkill {
  game: number;
  classId: string;
  name: string;
  /** Без длительности: «Навык постоянного действия» */
  always?: true;
  /** [параметр, номер числа в описании] */
  gives: [GainTarget, number][];
  /** Группе достаётся доля эффекта */
  share?: number;
  /** Действует на группу только с этим талантом */
  needs?: number;
  /** Сила эффекта меньше на %N за каждого члена группы */
  fade?: number;
}

export const SQUAD_SKILLS: SquadSkill[] = [
  { game: 87, classId: "priest", name: "Аура доблести", always: true, gives: [["power", 1]] },
  { game: 136, classId: "priest", name: "Помощь богов", gives: [["crit", 1], ["attackSpeed", 2], ["critDamagePower", 4]] },
  { game: 113, classId: "mage", name: "Глаз дракона", gives: [["accuracy", 1]] },
  // «Озарение истиной»: членам группы 20% силы эффекта, до трёх эффектов
  { game: 597, classId: "templar", name: "Благодать", gives: [["power", 1]], share: 0.6, needs: 215 },
  { game: 111, classId: "druid", name: "Тайная связь", gives: [["penetrationPower", 3]] },
  { game: 132, classId: "druid", name: "Живительный поток", always: true, gives: [["cooldown", 4]] },
  { game: 787, classId: "beastmaster", name: "Благословение луны", gives: [["crit", 2], ["penetrationPower", 3]] },
  { game: 140, classId: "shaman", name: "Ритуал племени", gives: [["attackSpeed", 1], ["critDamagePower", 3]] },
  { game: 141, classId: "shaman", name: "Энергетическое поле", always: true, gives: [["cooldown", 6]] },
  { game: 188, classId: "necromancer", name: "Тёмная сила", always: true, gives: [["power", 1]] },
  { game: 184, classId: "death_knight", name: "Аура ненависти", gives: [["power", 1], ["accuracy", 4]], fade: 5 },
  { game: 232, classId: "charmer", name: "Потустороннее благословение", gives: [["critDamagePower", 6]] },
  { game: 235, classId: "charmer", name: "Око тьмы", gives: [["accuracy", 4]] },
];

export interface SquadTalent {
  id: number;
  classId: string;
  name: string;
  icon: number;
  /** Усиливает этот навык; нет — действует сам */
  skill?: number;
  gives: [GainTarget, number][];
  /** Прибавка за каждые step пунктов параметра, сложенного по группе; gives — за один шаг */
  per?: { stat: "penetrationPower" | "cooldown"; step: number };
  note?: string;
}

/** Таланты на группу: прибавки высшего ранга */
export const SQUAD_TALENTS: SquadTalent[] = [
  { id: 653, classId: "priest", name: "Аура доблести +", icon: 2834, skill: 87, gives: [["power", 2]] },
  { id: 244, classId: "priest", name: "Помощь богов +: крит и скорость атаки", icon: 653, skill: 136, gives: [["crit", 1], ["attackSpeed", 1]] },
  { id: 650, classId: "priest", name: "Помощь богов +: сила крита", icon: 653, skill: 136, gives: [["critDamagePower", 3]] },
  { id: 927, classId: "priest", name: "Праведность", icon: 7754, gives: [["damageByCrit", 8]], note: "+8% урона с шансом, равным «Критическому удару»" },
  { id: 928, classId: "priest", name: "Слово боли", icon: 7755, gives: [["critHits", 13.5]], note: "критические удары на 9–18% сильнее" },
  { id: 204, classId: "mage", name: "Избыточная энергия", icon: 6251, skill: 113, gives: [["skillPower", 14]] },
  { id: 1028, classId: "mage", name: "Глаз дракона +", icon: 3000, skill: 113, gives: [["accuracy", 1]] },
  { id: 215, classId: "templar", name: "Озарение истиной", icon: 7972, skill: 597, gives: [], note: "без него «Благодать» не действует на группу" },
  { id: 127, classId: "templar", name: "Благодать + (3%)", icon: 5404, skill: 597, gives: [["power", 3]] },
  { id: 1031, classId: "templar", name: "Благодать + (2%)", icon: 5404, skill: 597, gives: [["power", 2]] },
  { id: 706, classId: "druid", name: "Тайная связь +", icon: 3007, skill: 111, gives: [["penetrationPower", 2]] },
  { id: 705, classId: "druid", name: "Живительный поток + (ветка)", icon: 6569, skill: 132, gives: [["cooldown", 2]] },
  { id: 1152, classId: "druid", name: "Живительный поток + (гильдия)", icon: 6569, skill: 132, gives: [["cooldown", 2]] },
  { id: 441, classId: "druid", name: "Мириады леса", icon: 6889, gives: [["power", 12.5]], note: "физ. и маг. сила +12.5% (наибольшая сила эффекта)" },
  { id: 1001, classId: "druid", name: "Вегетация", icon: 7798, gives: [["power", 6]], note: "физ. и маг. сила +6% (наибольшая сила эффекта)" },
  { id: 1002, classId: "druid", name: "Адепт леса", icon: 7799, gives: [["critDamagePower", 1]], per: { stat: "penetrationPower", step: 10 }, note: "+1% силы крита за каждые 10% пробивной способности группы" },
  { id: 723, classId: "beastmaster", name: "Благословение луны +: крит", icon: 6455, skill: 787, gives: [["crit", 2]] },
  { id: 718, classId: "beastmaster", name: "Благословение луны +: пробивание (ветка)", icon: 6455, skill: 787, gives: [["penetrationPower", 1]] },
  { id: 1155, classId: "beastmaster", name: "Благословение луны +: пробивание (гильдия)", icon: 6455, skill: 787, gives: [["penetrationPower", 1]] },
  { id: 576, classId: "shaman", name: "Ритуал племени +: скорость атаки", icon: 3026, skill: 140, gives: [["attackSpeed", 2]] },
  { id: 572, classId: "shaman", name: "Ритуал племени +: сила крита", icon: 3026, skill: 140, gives: [["critDamagePower", 3]] },
  { id: 575, classId: "shaman", name: "Энергетическое поле + (ветка)", icon: 3088, skill: 141, gives: [["cooldown", 3]] },
  { id: 1145, classId: "shaman", name: "Энергетическое поле + (гильдия)", icon: 3088, skill: 141, gives: [["cooldown", 3]] },
  { id: 941, classId: "shaman", name: "Ярость небес", icon: 7769, gives: [["power", 0.5]], per: { stat: "cooldown", step: 30 }, note: "+0.5% силы за каждые 30% перезарядки группы" },
  { id: 942, classId: "shaman", name: "Лунное затмение", icon: 7770, gives: [["cooldownByCrit", 14]], note: "перезарядка навыка на 14% короче с шансом крита" },
  { id: 609, classId: "necromancer", name: "Тёмная сила + (ветка)", icon: 3633, skill: 188, gives: [["power", 2]] },
  { id: 976, classId: "necromancer", name: "Тёмная сила + (гильдия)", icon: 3633, skill: 188, gives: [["power", 2]] },
  { id: 916, classId: "necromancer", name: "Узы проклятых", icon: 7745, gives: [["damageByCrit", 8]], note: "+8% урона с шансом, равным «Критическому удару»" },
  { id: 917, classId: "necromancer", name: "Безжалостное истребление", icon: 7746, gives: [["critDamagePower", 15]], note: "цель получает на 15% больше критического урона" },
  { id: 622, classId: "death_knight", name: "Аура ненависти +", icon: 3637, skill: 184, gives: [["power", 2]] },
  { id: 605, classId: "charmer", name: "Потустороннее благословение +", icon: 3988, skill: 232, gives: [["critDamagePower", 2.5]] },
  { id: 599, classId: "charmer", name: "Око тьмы +", icon: 3958, skill: 235, gives: [["accuracy", 2]] },
];

/** Сколько параметра предположить у одного соотрядника для «Адепта леса» и «Ярости небес» */
const ALLY = { penetrationPower: 30, cooldown: 100 };

/** Реликвии с эффектом на группу: урон базовых атакующих навыков и критический урон навыков */
export const GROUP_RELICS: Record<number, "baseDamage" | "skillCrit"> = { 23142: "baseDamage", 35052: "skillCrit" };
/** Классы, у которых есть базовый навык под эти реликвии (список навыков реликвии из архива) */
export const GROUP_RELIC_CLASSES = ["paladin", "barbarian", "rogue", "ranger", "death_knight", "seeker", "hunter", "warden", "templar", "chieftain", "beastmaster", "reaper"];

type BookRule =
  /** value за каждого противника, не больше max (%1, %2) */
  | { kind: "enemies"; target: GainTarget }
  /** Пять и больше противников */
  | { kind: "crowd"; target: GainTarget }
  /** value за каждые step отсутствующего здоровья группы (%1, %2, %3 — предел) */
  | { kind: "missing"; target: GainTarget }
  /** Здоровье группы ниже порога */
  | { kind: "low"; target: GainTarget }
  /** За каждого члена группы под «Яростью» */
  | { kind: "raging"; target: GainTarget };

/** Внеклассовые учебники, прибавка которых достаётся и группе */
export const GROUP_BOOKS: Record<number, BookRule> = {
  915: { kind: "enemies", target: "rage" },
  921: { kind: "enemies", target: "cooldown" },
  881: { kind: "enemies", target: "autoAttackPower" },
  846: { kind: "missing", target: "cooldown" },
  717: { kind: "low", target: "power" },
  719: { kind: "crowd", target: "accuracy" },
  720: { kind: "crowd", target: "penetrationPower" },
  718: { kind: "crowd", target: "crit" },
  947: { kind: "raging", target: "piercing" },
};

const VULTURE_CRIT = 30, SCARAB_DAMAGE = 3;
export const SCARAB_MAX = 5;

/** Бафы группы сборки, которые уже дают то же самое: источник отряда → какие параметры пропустить */
const SAME_BUFFS: Record<string, { source: string; targets: GainTarget[] }> = {
  priest_aura_of_valor: { source: "skill:87", targets: ["power"] },
  priest_aid_of_gods: { source: "skill:136", targets: ["critDamagePower"] },
  templar_grace: { source: "skill:597", targets: ["power"] },
  druid_branch1: { source: "talent:441", targets: ["power"] },
  druid_guild_almahada: { source: "talent:1001", targets: ["power"] },
  druid_guild_almahada_adventurers: { source: "talent:1002", targets: ["critDamagePower"] },
};

const unionOf = (classId: string | null) => WS_CLASSES.find((c) => c.id === classId)?.union;
/** Классы, которых можно взять в отряд: тот же союз */
export const squadClasses = (classId: string | null) => WS_CLASSES.filter((c) => c.union === unionOf(classId));
export const squadSkillsOf = (classId: string): SquadSkill[] => SQUAD_SKILLS.filter((s) => s.classId === classId);
export const squadTalentsOf = (classId: string): SquadTalent[] => SQUAD_TALENTS.filter((t) => t.classId === classId);
export const squadDebuffsOf = (classId: string): TargetDebuff[] => WS_TARGET_DEBUFFS.filter((d) => d.classId === classId);

/** Новый соотрядник: бафы класса на высшем уровне, остальное выключено */
export function newSquadMember(classId: string): SquadMember {
  const skills = Object.fromEntries(squadSkillsOf(classId).map((s) => [s.game, SKILL_ARGS[s.game]!.levels]));
  return { classId, skills, talents: squadSkillsOf(classId).flatMap((s) => (s.needs ? [s.needs] : [])), debuffs: {}, relics: [], books: [] };
}

/** Убрать неизвестное: сохранённый отряд мог быть от другой версии или другого союза */
export function normalizeSquad(raw: unknown, classId?: string | null): Squad {
  const s = (raw ?? {}) as Partial<Squad>;
  const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
  const allowed = classId ? squadClasses(classId) : WS_CLASSES;
  const members = (Array.isArray(s.members) ? s.members : []).filter((m) => allowed.some((c) => c.id === m?.classId)).slice(0, SQUAD_MAX).map((m): SquadMember => ({
    classId: m.classId,
    skills: Object.fromEntries(squadSkillsOf(m.classId).filter((x) => m.skills?.[x.game]).map((x) => [x.game, num(m.skills[x.game], 1, SKILL_ARGS[x.game]!.levels, 1)])),
    talents: squadTalentsOf(m.classId).filter((t) => m.talents?.includes(t.id)).map((t) => t.id),
    debuffs: Object.fromEntries(squadDebuffsOf(m.classId).filter((d) => m.debuffs?.[d.id]).map((d) => [d.id, num(m.debuffs[d.id], 1, SKILL_ARGS[d.gameId]!.levels, 1)])),
    relics: GROUP_RELIC_CLASSES.includes(m.classId) ? Object.keys(GROUP_RELICS).map(Number).filter((id) => m.relics?.includes(id)) : [],
    books: Object.keys(GROUP_BOOKS).map(Number).filter((id) => m.books?.includes(id)),
    ...(petById(m.pet) ? { pet: m.pet! } : {}),
  }));
  return { on: s.on !== false, members, uptime: num(s.uptime, 0, 100, DEFAULT_SQUAD.uptime), vulture: !!s.vulture, scarabs: Math.round(num(s.scarabs, 0, SCARAB_MAX, 0)) };
}

/** Что навык с талантами даёт персонажу, пока действует; others — соотрядников */
export function squadSkillGains(s: SquadSkill, level: number, others: number, talents: number[] = []): Gain[] {
  const arg = (n: number) => {
    const v = SKILL_ARGS[s.game]!.args[n]!;
    return v[Math.min(level, v.length) - 1]!;
  };
  const k = (s.share ?? 1) * (s.fade ? Math.max(0, 1 - (arg(s.fade) * others) / 100) : 1);
  const plus = (target: GainTarget) =>
    SQUAD_TALENTS.filter((t) => t.skill === s.game && talents.includes(t.id)).flatMap((t) => t.gives).reduce((sum, [x, v]) => sum + (x === target ? v : 0), 0);
  const out = s.gives.map(([target, n]) => ({ target, value: arg(n) + plus(target) }));
  for (const t of SQUAD_TALENTS) {
    if (t.skill !== s.game || !talents.includes(t.id)) continue;
    for (const [target, value] of t.gives) if (!out.some((g) => g.target === target)) out.push({ target, value });
  }
  return out.map((g) => ({ ...g, value: Math.round(g.value * k * 100) / 100 }));
}

/** Прибавка учебника при стольких противниках и таком здоровье группы; raging — членов группы под «Яростью» */
export function groupBookGain(id: number, enemies: number, groupHp: number, raging: number): Gain | null {
  const rule = GROUP_BOOKS[id], v = gameBook(id)?.levels[0];
  if (!rule || !v) return null;
  const a = v[0]! * 100, b = (v[1] ?? 0) * 100;
  const value =
    rule.kind === "enemies" ? Math.min(b, a * enemies)
    : rule.kind === "crowd" ? (enemies >= v[1]! ? a : 0)
    : rule.kind === "missing" ? Math.min(v[2]! * 100, a * Math.floor((100 - groupHp) / b + 1e-9))
    : rule.kind === "low" ? (groupHp <= b ? a : 0)
    : a * raging;
  return value ? { target: rule.target, value } : null;
}

export interface SquadContext {
  /** Параметры персонажа без отряда — для талантов «за каждые N%» */
  penetration: number;
  cooldown: number;
  enemies: number;
  groupHp: number;
}

export interface SquadEffects {
  /** Прибавки, средние по времени */
  gains: Gain[];
  /** Учебник «Разрушительная ярость» взят: +1% пронзающей атаки за каждого в группе под «Яростью» */
  raging: boolean;
  /** Реликвии: урон базовых атакующих навыков и критический урон навыков, % */
  baseDamage: number;
  skillCrit: number;
  debuffs: Record<string, number>;
  pets: number[];
  /** Человек в группе вместе с персонажем */
  size: number;
}

/** Всё, что действует на персонажа: отряд и его же групповые учебники, реликвии и таланты. ownTalents — взятые узлы */
export function squadEffects(state: CalcState, squad: Squad | null, ctx: SquadContext, ownTalents: (id: number) => boolean = () => false): SquadEffects {
  const active = squad?.on ? squad : null;
  const members = active?.members ?? [];
  const size = members.length + 1, uptime = (active?.uptime ?? 100) / 100;
  const sources = new Map<string, Gain[]>();
  const put = (key: string, gains: Gain[]) => {
    const was = sources.get(key);
    const sum = (g: Gain[]) => g.reduce((s, x) => s + x.value, 0);
    if (!was || sum(gains) > sum(was)) sources.set(key, gains);
  };
  const standalone = (t: SquadTalent) => {
    const steps = t.per ? ((t.per.stat === "cooldown" ? ctx.cooldown : ctx.penetration) + ALLY[t.per.stat] * (size - 1)) / t.per.step : 1;
    put(`talent:${t.id}`, t.gives.map(([target, v]) => ({ target, value: v * Math.max(0, steps) })));
  };
  const debuffs: Record<string, number> = {};
  const books = new Set<number>(), relics = new Set<number>();
  for (const m of members) {
    for (const s of squadSkillsOf(m.classId)) {
      const level = m.skills[s.game];
      // Навык своего класса считает сама ротация
      if (!level || m.classId === state.classId || (s.needs && !m.talents.includes(s.needs))) continue;
      const k = s.always ? 1 : uptime;
      const gains = squadSkillGains(s, level, size - 1, m.talents).map((g) => ({ ...g, value: g.value * k }));
      put(`skill:${s.game}`, gains);
    }
    for (const t of squadTalentsOf(m.classId)) if (!t.skill && m.talents.includes(t.id)) standalone(t);
    for (const [id, level] of Object.entries(m.debuffs)) if (level) debuffs[id] = Math.max(debuffs[id] ?? 0, level);
    for (const id of m.books) books.add(id);
    for (const id of m.relics) relics.add(id);
  }
  // Свои: таланты без привязки к калькулятору, групповые учебники и реликвии
  for (const t of SQUAD_TALENTS) if (!t.skill && t.classId === state.classId && ownTalents(t.id)) standalone(t);
  for (const id of Object.keys(state.books ?? {}).map(Number)) if (GROUP_BOOKS[id] && !(id === 717 && state.bookConditions?.includes(717))) books.add(id);
  for (const cfg of Object.values(state.skillsConfig)) for (const r of cfg.relics ?? []) {
    const id = Number(/^relic_(\d+)$/.exec(r.id)?.[1]);
    if (GROUP_RELICS[id]) relics.add(id);
  }
  // Отмеченное на вкладке «Бафы» не считать второй раз
  for (const [id, same] of Object.entries(SAME_BUFFS)) {
    const g = state.buffInputs.groupBuffs[id] && sources.get(same.source);
    if (g) sources.set(same.source, g.filter((x) => !same.targets.includes(x.target)));
  }
  const out: SquadEffects = { gains: [...sources.values()].flat(), raging: books.has(947), baseDamage: 0, skillCrit: 0, debuffs, pets: members.flatMap((m) => m.pet ?? []), size };
  for (const id of books) {
    const g = id === 947 ? null : groupBookGain(id, ctx.enemies, ctx.groupHp, 0);
    if (g) out.gains.push(g);
  }
  for (const id of relics) out[GROUP_RELICS[id]!] += groupRelicPercent(id, size) * uptime;
  if (active?.vulture) out.gains.push({ target: "critDamagePower", value: VULTURE_CRIT });
  if (active?.scarabs) out.gains.push({ target: "damage", value: SCARAB_DAMAGE * Math.min(SCARAB_MAX, active.scarabs) });
  return out;
}

/** «на %3-%4 в зависимости от количества членов группы»: равными шагами от одного до четырёх, как у «объединённых» */
export function groupRelicPercent(id: number, size: number): number {
  const m = /на ([\d.]+)%-([\d.]+)% на [\d.]+ сек/.exec(GAME_RELIC_DEFS.find((r) => r.gameId === id)?.description ?? "");
  if (!m) return 0;
  const a = Number(m[1]), b = Number(m[2]);
  return a + ((b - a) * (Math.min(4, Math.max(1, size)) - 1)) / 3;
}
