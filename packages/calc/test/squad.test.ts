import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import {
  buildDefaultState, DEFAULT_FIGHT, DEFAULT_SQUAD, derivedStatsOf, Fight, GAME_RELIC_DEFS, GROUP_BOOKS, GROUP_RELIC_CLASSES, GROUP_RELICS, groupBookGain, groupRelicPercent, levelsOf, mergeWithDefaults,
  newSquadMember, normalizeSquad, PET_EFFECTS, PET_SKILLS, petParamLines, PETS, petTimedEffects, selectClass, setBook, setPet, SKILL_ARGS, SQUAD_SKILLS, SQUAD_TALENTS, squadClasses, squadDebuffsOf,
  squadEffects, WS_CLASSES, type CalcState, type FightOptions, type GainTarget, type Squad, type SquadMember,
} from "../src";

const trees = JSON.parse(fs.readFileSync(new URL("../../../apps/web/public/game-data/trees.json", import.meta.url), "utf8"));
const ctx = { penetration: 20, cooldown: 60, enemies: 1, groupHp: 100 };
const pet = (name: string) => PETS.find((p) => p.name === name)!.id;
const squadOf = (...members: SquadMember[]): Squad => ({ ...DEFAULT_SQUAD, uptime: 100, members });
const sum = (s: CalcState, squad: Squad | null, target: GainTarget, c = ctx) =>
  Math.round(squadEffects(s, squad, c).gains.filter((g) => g.target === target).reduce((x, g) => x + g.value, 0) * 100) / 100;

function build(classId: string): CalcState {
  const s = buildDefaultState();
  selectClass(s, classId);
  s.stats.level = 34;
  s.stats.physPower = s.stats.magicPower = 0;
  s.damageGrid.dd_r2c1 = { ...s.damageGrid.dd_r2c1!, value: 1000 };
  s.targetStats = { ...s.targetStats, physDef: 18600, magicDef: 18600 };
  return s;
}
const dpm = (s: CalcState, options: Partial<FightOptions>) => {
  const lines = petParamLines(s);
  const state = { ...s, derivedStats: derivedStatsOf(lines) };
  const fight = new Fight(state, levelsOf(state), lines, null, { ...DEFAULT_FIGHT, duration: 60, ...options });
  return fight.run({ order: fight.skills.map((x) => x.game), hold: 0 }).dpm;
};

test("отряд: навыки и таланты есть в игре, прибавки талантов — числа высшего ранга", () => {
  const nodes = new Map<number, { icon: number; values?: { ranks: number[][] } }>();
  const walk = (o: unknown): void => {
    if (!o || typeof o !== "object") return;
    const n = o as { id?: number; description?: string; icon: number };
    if (n.id && n.description && !nodes.has(n.id)) nodes.set(n.id, n);
    Object.values(o).forEach(walk);
  };
  walk(trees);
  for (const s of SQUAD_SKILLS) {
    for (const [, n] of s.gives) assert.ok(SKILL_ARGS[s.game]!.args[n], `${s.name} %${n}`);
    if (s.needs) assert.ok(SQUAD_TALENTS.some((t) => t.id === s.needs));
  }
  for (const t of SQUAD_TALENTS) {
    const node = nodes.get(t.id)!;
    assert.equal(node.icon, t.icon, t.name);
    if (t.id === 928) continue; // среднее от 9 до 18%
    for (const [, v] of t.gives) assert.ok(node.values!.ranks.at(-1)!.includes(v * 100), `${t.name}: ${v}`);
  }
  for (const id of Object.keys(GROUP_RELICS)) assert.ok(GAME_RELIC_DEFS.some((r) => r.gameId === Number(id)));
  for (const id of GROUP_RELIC_CLASSES) assert.ok(WS_CLASSES.some((c) => c.id === id), id);
  for (const c of WS_CLASSES) for (const d of squadDebuffsOf(c.id)) assert.ok(SKILL_ARGS[d.gameId]!.levels, d.name);
});

test("отряд: бафы с талантами, доля времени, без сложения одинаковых и без своего класса", () => {
  const s = build("mage");
  const priest = { ...newSquadMember("priest"), talents: [653, 244, 650] };
  assert.equal(sum(s, squadOf(priest), "power"), 20);
  assert.equal(sum(s, squadOf(priest), "crit"), 11);
  assert.equal(sum(s, squadOf(priest), "critDamagePower"), 33);
  assert.equal(sum(s, squadOf(priest, newSquadMember("priest")), "power"), 20, "второй жрец ничего не прибавляет");
  const half = { ...squadOf(priest), uptime: 50 };
  assert.equal(sum(s, half, "power"), 20, "«Аура доблести» действует постоянно");
  assert.equal(sum(s, half, "critDamagePower"), 16.5);
  assert.equal(sum(s, { ...squadOf(priest), on: false }, "power"), 0);
  // «Благодать» — только с «Озарением истиной»: 20% силы × 3 эффекта
  assert.equal(sum(s, squadOf({ ...newSquadMember("templar"), talents: [215, 127] }), "power"), 15);
  assert.equal(sum(s, squadOf({ ...newSquadMember("templar"), talents: [127] }), "power"), 0);
  assert.equal(sum(s, squadOf({ ...newSquadMember("mage"), talents: [204] }), "skillPower"), 0, "«Глаз дракона» у Мага свой");
  // Отмечено на вкладке «Бафы» — второй раз не считается
  s.buffInputs.groupBuffs.priest_aura_of_valor = true;
  assert.equal(sum(s, squadOf(priest), "power"), 0);
});

test("групповые учебники: за противников, за здоровье, свои и чужие не складываются", () => {
  assert.deepEqual(groupBookGain(921, 4, 100, 0), { target: "cooldown", value: 6 });
  assert.equal(groupBookGain(921, 20, 100, 0)!.value, 9);
  assert.equal(groupBookGain(846, 1, 65, 0)!.value, 6);
  assert.equal(groupBookGain(717, 1, 41, 0), null);
  assert.equal(Math.round(groupBookGain(717, 1, 40, 0)!.value), 10);
  assert.equal(groupBookGain(718, 4, 100, 0), null);
  assert.equal(Math.round(groupBookGain(718, 5, 100, 0)!.value), 6);
  for (const id of Object.keys(GROUP_BOOKS)) assert.ok(groupBookGain(Number(id), 9, 10, 5), id);
  const s = build("mage");
  setBook(s, 915, 1);
  assert.equal(sum(s, null, "rage"), 1);
  assert.equal(sum(s, squadOf({ ...newSquadMember("priest"), books: [915] }), "rage", { ...ctx, enemies: 3 }), 3);
});

test("групповые реликвии: от одного члена группы до четырёх", () => {
  assert.equal(groupRelicPercent(23142, 1), 4);
  assert.equal(groupRelicPercent(23142, 4), 10);
  assert.equal(groupRelicPercent(35052, 5), 15);
});

test("отряд, дебаффы и питомец прибавляют урон каждому классу, выключенный отряд — нет", () => {
  for (const c of WS_CLASSES) {
    const s = build(c.id);
    const base = dpm(s, {});
    const members = squadClasses(c.id).filter((x) => x.id !== c.id && SQUAD_SKILLS.some((k) => k.classId === x.id)).slice(0, 4).map((x) => newSquadMember(x.id));
    const squad = squadOf(...members);
    assert.ok(dpm(s, { squad }) > base * 1.05, c.id);
    assert.equal(dpm(s, { squad: { ...squad, on: false } }), base);
    setPet(s, pet("Зелёный Дракон"));
    assert.ok(dpm(s, {}) > base * 1.05, `${c.id}: питомец`);
  }
  const s = build("mage");
  const flame = (level: number) => dpm(s, { squad: squadOf({ ...newSquadMember("mage"), debuffs: { mage_raging_flame: level } }) });
  assert.ok(flame(4) > flame(1) && flame(1) > dpm(s, { squad: squadOf(newSquadMember("mage")) }), "«Яростное пламя» второго Мага");
  assert.equal(Math.round((dpm(s, { squad: { ...squadOf(), scarabs: 5 } }) / dpm(s, { squad: squadOf() })) * 1000), 1150);
});

test("питомец: постоянные прибавки в параметрах, временные — по доле времени, формат сборки прежний", () => {
  const s = build("mage");
  assert.ok(!("pet" in s) && !("pet" in mergeWithDefaults({})));
  setPet(s, pet("Зелёный Дракон"));
  assert.deepEqual(petParamLines(s).map((l) => [l.param, l.value]), [["penetrationPower", 10]]);
  assert.equal(mergeWithDefaults(JSON.parse(JSON.stringify(s))).pet, s.pet);
  const [boost] = petTimedEffects(s.pet);
  assert.equal(boost!.skill, 90);
  assert.equal(boost!.uptime, 14 / 16);
  assert.equal(petTimedEffects(s.pet, [], 20)[0]!.uptime, 1, "«Содействие» удлиняет баф");
  assert.deepEqual(petTimedEffects(undefined, [s.pet!]), [], "чужой «Усиление» на группу не действует");
  setPet(s, null);
  assert.ok(!("pet" in s));
  for (const [id, e] of Object.entries(PET_EFFECTS)) for (const [, n] of e.gives) for (const l of PET_SKILLS[Number(id)]?.levels ?? [[]]) assert.ok(!n || l[n - 1]! > 0, `${id} %${n}`);
});

test("сохранённый отряд чужого союза или старой версии чистится", () => {
  const raw = { members: [newSquadMember("priest"), newSquadMember("shaman"), { classId: "нет" }], uptime: "x", scarabs: 99 };
  const s = normalizeSquad(raw, "mage");
  assert.deepEqual(s.members.map((m) => m.classId), ["priest"]);
  assert.equal(s.scarabs, 5);
  assert.equal(s.uptime, 85);
  assert.deepEqual(normalizeSquad(null), DEFAULT_SQUAD);
});
