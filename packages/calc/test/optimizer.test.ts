import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import {
  addSkillRelic, bestPoints, bestRotation, buildDefaultState, DEFAULT_FIGHT, Fight, getCritDamageMultiplier, getEffectiveStats, getSkillDamageBreakdown, getTarget,
  indexEquipment, getDefenceInfo, RAID_BOSSES, type FightOptions, type ParamLine, itemLevel, itemSub, levelsOf, mergeWithDefaults, ROTATION_SKILLS, searchBuilds, selectClass, setGearPick, SKILL_ARGS, skillPointsAt, spentPoints, unrealItems,
  WS_CLASSES, WS_TALENTS, WS_TARGET_DEBUFFS, type CalcState, type EquipmentIndex, type SearchOptions,
} from "../src";

const data = (name: string) => JSON.parse(fs.readFileSync(new URL(`../../../apps/web/public/game-data/${name}`, import.meta.url), "utf8"));
const idx: EquipmentIndex = indexEquipment(data("equipment.json"));

function build(classId: string): CalcState {
  const s = buildDefaultState();
  selectClass(s, classId);
  s.stats.level = 34;
  s.stats.physPower = s.stats.magicPower = 0;
  for (const cell of ["dd_r2c1"]) s.damageGrid[cell] = { ...s.damageGrid[cell]!, value: 1000 };
  return s;
}

test("числа навыков для модели боя совпадают с описаниями игры", () => {
  const skills = new Map<number, { cooldown?: number; levels: number; expert?: boolean; args?: Record<string, { values: number[] }> }>();
  for (const cls of Object.values(data("skills.json")) as { skills: { id: number; cooldown?: number; levels: number }[] }[]) for (const s of cls.skills) skills.set(s.id, s);
  for (const [id, a] of Object.entries(SKILL_ARGS)) {
    const s = skills.get(Number(id))!;
    assert.equal(a.cooldown, s.cooldown ?? 0, `${id}: перезарядка (make import-skill-args)`);
    assert.equal(a.levels, s.levels);
    assert.equal(!!a.expert, !!s.expert);
    for (const [n, v] of Object.entries(a.args)) assert.deepEqual(s.args![n]!.values.map((_, i) => v[Math.min(i, v.length - 1)]), s.args![n]!.values, `${id} %${n}`);
  }
});

test("описание боя ссылается на существующие навыки, таланты и дебаффы", () => {
  for (const cls of WS_CLASSES) {
    const list = ROTATION_SKILLS[cls.id];
    assert.ok(list?.length, cls.id);
    for (const s of list) {
      assert.ok(SKILL_ARGS[s.game], `${cls.id}: ${s.game}`);
      if (s.skill) assert.ok(cls.skills.some((x) => x.id === s.skill), s.skill);
      for (const arg of JSON.stringify(s).matchAll(/"arg":(\d+)/g)) assert.ok(SKILL_ARGS[s.game]!.args[Number(arg[1])], `${s.name}: %${arg[1]}`);
      for (const e of s.cast ?? []) {
        if (e.do !== "buff") continue;
        for (const t of e.buff.talents ?? []) assert.ok(WS_TALENTS[cls.id]!.some((x) => x.id === t), t);
        if (e.buff.debuff) assert.ok(WS_TARGET_DEBUFFS.some((d) => d.id === e.buff.debuff), e.buff.debuff);
      }
      for (const t of s.passive?.talents ?? []) assert.ok(WS_TALENTS[cls.id]!.some((x) => x.id === t), t);
    }
  }
});

test("у каждого класса бой считается, и у каждого навыка с уроном он есть", () => {
  for (const cls of WS_CLASSES) {
    const s = build(cls.id);
    const fight = new Fight(s, levelsOf(s), [], null, DEFAULT_FIGHT);
    const { result } = bestRotation(fight);
    assert.ok(Number.isFinite(result.dpm) && result.dpm > 1000, `${cls.id}: ${result.dpm}`);
    for (const skill of fight.skills) {
      if (!skill.def.skill || skill.def.cast!.some((e) => e.do === "dot" && e.need)) continue;
      const alone = fight.run({ order: [skill.game], hold: 0 });
      assert.ok((alone.bySource[skill.def.skill] ?? 0) > 0, `${cls.id}: ${skill.def.name}`);
    }
  }
});

test("один навык: урон = применения × удар × крит, перезарядка делится на 1 + X%", () => {
  const s = build("warden");
  const options = { ...DEFAULT_FIGHT, duration: 60, extra: { crit: 20, cooldown: 50, attackSpeed: 0 } };
  const fight = new Fight(s, levelsOf(s), [], null, options);
  const r = fight.run({ order: [203], hold: 0 });
  const skill = WS_CLASSES.find((c) => c.id === "warden")!.skills.find((x) => x.id === "warden_powerful_strike")!;
  const hit = getSkillDamageBreakdown(skill, getEffectiveStats(s), getTarget(s.targetId), { level: 1, relics: [] }, s).final;
  const expected = r.casts[203]! * hit * (1 + 0.25 * (getCritDamageMultiplier(s, skill.id) - 1)); // 20% + 5% персонажа
  assert.ok(Math.abs(r.bySource.warden_powerful_strike! - expected) < 1e-6 * expected);
  const cooldown = SKILL_ARGS[203]!.cooldown / 1.5;
  assert.ok(r.casts[203]! <= 60 / cooldown + 1 && r.casts[203]! > 60 / (cooldown + 1.7), String(r.casts[203]));
});

test("порядок Мага при перезарядке 165% — как у игрока в записи: через один «Огненный шар»", () => {
  const s = build("mage");
  s.talents.mage_pyromaniac = s.talents.mage_magma_boulder = 1;
  const levels = { 56: 5, 57: 3, 58: 5, 86: 4, 113: 4, 122: 4, 123: 2, 165: 1, 383: 4 };
  const fight = new Fight(s, levels, [], null, { ...DEFAULT_FIGHT, duration: 78, pace: 1.65, extra: { crit: 45, cooldown: 165, attackSpeed: 0 } });
  const { policy } = bestRotation(fight);
  const casts = fight.run(policy, true).timeline;
  const balls = casts.filter((c) => c.game === 56).length;
  assert.ok(balls / casts.length > 0.38 && balls / casts.length < 0.55, `шаров ${balls} из ${casts.length}`);
});

test("прокачка: очков не больше, экспертным — только сверх 10, закреплённые навыки не меняются", () => {
  assert.equal(skillPointsAt(34), 23);
  const s = build("mage");
  const levels = { 56: 5, 57: 3, 58: 5, 86: 4, 113: 4, 122: 4, 123: 2, 165: 1, 383: 4 };
  assert.equal(spentPoints(levels), 23);
  const before = bestRotation(new Fight(s, levels, [], null, { ...DEFAULT_FIGHT, duration: 60 })).result.total;
  const best = bestPoints(s, levels, [], null, { ...DEFAULT_FIGHT, duration: 60 }, { points: 23, locked: [113] });
  assert.ok(spentPoints(best.levels) <= 23);
  assert.equal(best.levels[113], 4);
  const expert = Object.entries(best.levels).reduce((n, [g, l]) => n + (SKILL_ARGS[Number(g)]!.expert ? l - 1 : 0), 0);
  assert.ok(expert <= 13);
  assert.ok(best.result.total >= before);
});

test("вещей разработчиков нет среди предлагаемых", () => {
  const unreal = unrealItems(idx);
  assert.ok(unreal.has(42), "«Очень хороший посох», +500 000 магической силы");
  assert.ok(!unreal.has(43944) && !unreal.has(43759), "настоящие посохи остаются");
  assert.ok(unreal.size < 60, String(unreal.size));
});

const total = (s: CalcState, o: Partial<FightOptions> = {}, lines: ParamLine[] = []) => {
  const fight = new Fight(s, levelsOf(s), lines, null, { ...DEFAULT_FIGHT, duration: 60, ...o });
  return { ...fight.params, total: fight.run({ order: fight.skills.map((x) => x.game), hold: 0 }).total };
};
const line = (param: string, value: number): ParamLine => ({ param, value, label: "", source: "gear" });

test("рейдовые боссы: польза «Пронзающей атаки» у среднего игрока — как в записях", () => {
  for (const [id, raid] of Object.entries(RAID_BOSSES)) {
    const s: CalcState = { ...build("mage"), raidBosses: id };
    const gain = (["magic", "physical"] as const).reduce((sum, t) => sum + 1 / getDefenceInfo(s, t, 46).multiplier / 2, 0);
    assert.ok(Math.abs(gain - raid.pierce) < 0.02, `${id}: ×${gain}`);
  }
  const s = build("mage");
  assert.ok(!("raidBosses" in s), "в сборку не пишется");
  const gainAt = (pen: number) => total({ ...s, stats: { ...s.stats, penetrationPower: pen } }, { boss: "raid34" }).pierceGain;
  assert.ok(gainAt(20) > 1.4 && gainAt(50) > 1.01 && gainAt(50) < 1.06, `${gainAt(20)}, ${gainAt(50)}`);
  assert.ok(total(s, { boss: "raid33" }, [line("piercing", 10)]).total > total(s, { boss: "raid33" }).total * 1.05);
  assert.equal(total(s, {}, [line("piercing", 10)]).total, total(s).total, "без защиты пронзать нечего");
});

test("зной, подчинение, перезарядка в песках и учебники с условиями", () => {
  const s = build("mage");
  const sand = { place: "sand", resilience: 20 } as const;
  const near = (a: number, b: number) => assert.ok(Math.abs(a / b - 1) < 1e-6, `${a} и ${b}`);
  assert.ok(total(s, sand).total < total(s).total * 0.81);
  near(total(s, sand, [line("exhaustingHeat", 30)]).total, total(s).total);
  near(total(s, {}, [line("exhaustingHeat", 30)]).total, total(s).total);
  assert.equal(total(s, sand, [line("sandCooldown", 20)]).cooldown, 20);
  assert.equal(total(s, {}, [line("sandCooldown", 20)]).cooldown, 0);
  assert.ok(total(s, {}, [line("subjugation", 50)]).total > total(s).total, "«Яростное пламя» держится на цели дольше");
  const book = (id: number, o: Partial<FightOptions> = {}, conditions: number[] = []) => total({ ...s, books: { [id]: 1 }, bookConditions: conditions }, o);
  const base = total(s).total;
  assert.ok(book(824, { enemies: 3 }, []).total > base && book(824).total === base, "«Критическая мощь» — с трёх противников");
  const half = book(892).total;
  assert.ok(half > base);
  near(book(892, {}, [892]).total, half);
  assert.equal(book(711, { enemies: 3 }).cooldown, 10);
  near(book(888).assistance, 7.5);
  assert.equal(book(468).crit, 8, "учебник на крит считается один раз");
  assert.equal(book(408).rage, 6);
  assert.equal(book(823).subjugation, 15);
});

const freeze = <T>(x: T): T => {
  if (x && typeof x === "object" && !Object.isFrozen(x)) {
    Object.freeze(x);
    Object.values(x).forEach(freeze);
  }
  return x;
};

test("подбор экипировки: лучше исходной, с ограничениями и без новых бафов", () => {
  const s = mergeWithDefaults(build("mage"));
  const pick = (item: number) => ({ item, upgrade: 10, enchants: [] });
  // Капюшон и перчатки одной серии, посох, плащ и по вещи в остальные места
  for (const [slot, item] of [[0, 34522], [1, 29405], [2, 43944], [3, 44351], [5, 29407], [6, 44353], [8, 45185], [9, 39140], [10, 45160], [11, 45160], [12, 45166], [13, 45166]] as const) {
    setGearPick(s, slot, pick(item), idx);
  }
  s.targetStats.magicDef = 18600;
  addSkillRelic(s, "mage_fireball", "relic_19525");
  freeze(s);
  const options: SearchOptions = { fight: { ...DEFAULT_FIGHT, duration: 60 }, keepWeapon: true, lockedSlots: [0], excluded: [43759], greatCrystals: false, points: null };
  const stages: string[] = [];
  const r = searchBuilds(s, [], idx, options, (p) => stages.push(p.stage));
  assert.ok(stages.length >= 5);
  assert.ok(r.variants.length >= 2);
  assert.ok(r.weights.some((w) => w.param === "penetrationPower" && w.gain > 0), "у цели есть защита — пробивание полезно");
  assert.ok(r.weights.some((w) => w.param === "depthsWrath" && w.gain === 0), "на земле «Гнев глубин» бесполезен — так и показано");
  assert.ok(r.source.totals.crit! >= 5 && r.source.totals.magicDef! > 0, "все параметры — для сравнения вариантов");
  for (const v of r.variants) {
    assert.ok(v.plan.result.total >= r.source.plan.result.total, v.title);
    assert.ok(!v.changed.includes(0), "закреплённая ячейка");
    assert.deepEqual(v.levels, r.source.levels);
    for (const p of Object.values(v.gear)) {
      assert.ok(itemLevel(idx.item(p.item)!) <= 34);
      assert.notEqual(p.item, 43759);
    }
    assert.equal(itemSub(idx.item(v.gear[2]!.item)!), 8, "вид оружия прежний");
  }
  const one = r.variants.find((v) => v.id === "one");
  if (one) assert.ok(one.changed.filter((c) => one.gear[c]?.item !== s.gear![c]?.item).length <= 1);
});
