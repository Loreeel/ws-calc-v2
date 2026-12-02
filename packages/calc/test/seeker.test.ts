/**
 * Искатель: пассивные навыки по уровням из архива игры, «Ожесточение +», кровотечения (периодический урон),
 * «цель оглушена», перенос пассивных навыков из ddmeter по оружию.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyCharacter,
  buildDefaultState,
  getCritDamageMultiplier,
  getEffectiveStats,
  getPowerBreakdown,
  getSkillDamageBreakdown,
  getTarget,
  indexEquipment,
  mergeWithDefaults,
  selectClass,
  setTalentLevel,
  WS_CLASSES,
  WS_TALENTS,
  type CalcState,
  type CharacterTransfer,
  type EquipmentData,
  type ItemRow,
} from "../src/index";

const seeker = () => {
  const s = buildDefaultState();
  selectClass(s, "seeker");
  s.talents = {};
  s.stats.physPower = 1000;
  return s;
};
const skill = (id: string) => WS_CLASSES.find((c) => c.id === "seeker")!.skills.find((x) => x.id === id)!;
const damage = (s: CalcState, id: string) =>
  getSkillDamageBreakdown(skill(id), getEffectiveStats(s), getTarget(s.targetId), s.skillsConfig[id], s);
const percentOf = (s: CalcState, label: string) => getPowerBreakdown(s, "physical").percentEntries.find((e) => e.label === label)?.value;

describe("Искатель: пассивные навыки", () => {
  it("Ожесточение с двуручным — 8…20% физ. силы по уровню, с «Ожесточением +» на 10% больше", () => {
    const s = seeker();
    setTalentLevel(s, "seeker_hardening_2h_skill", 1);
    assert.equal(percentOf(s, "Ожесточение: двуручное оружие"), 8);
    setTalentLevel(s, "seeker_hardening_2h_skill", 5);
    assert.equal(percentOf(s, "Ожесточение: двуручное оружие"), 20);
    setTalentLevel(s, "seeker_hardening_plus", 1);
    assert.equal(percentOf(s, "Ожесточение: двуручное оружие"), 22);
  });

  it("Ожесточение с кинжалами — «Сила атаки» за два кинжала; двуручное и кинжалы не вместе", () => {
    const s = seeker();
    setTalentLevel(s, "seeker_hardening_2h_skill", 5);
    setTalentLevel(s, "seeker_hardening_daggers_skill", 3);
    assert.equal(s.talents.seeker_hardening_2h_skill, undefined);
    assert.equal(getEffectiveStats(s).autoAttackPower, (s.stats.autoAttackPower || 0) + 18);
  });

  it("Солнечная мощь — сила крит. урона 8/13/17/20%", () => {
    const s = seeker();
    const base = getCritDamageMultiplier(s);
    setTalentLevel(s, "seeker_solar_might", 4);
    assert.equal(Math.round((getCritDamageMultiplier(s) - base) * 100) / 100, 0.2);
    setTalentLevel(s, "seeker_solar_might", 2);
    assert.equal(Math.round((getCritDamageMultiplier(s) - base) * 100) / 100, 0.13);
  });

  it("старые сборки: Ожесточение одним уровнем → 5 уровень навыка", () => {
    const s = mergeWithDefaults({ classId: "seeker", talents: { seeker_hardening_daggers: 1 } });
    assert.deepEqual(s.talents, { seeker_hardening_daggers_skill: 5 });
  });
});

describe("Искатель: навыки", () => {
  it("Истощающий удар по оглушённой цели — +40% на 4 уровне", () => {
    const s = seeker();
    s.skillsConfig.seeker_draining_strike = { level: 4, relics: [] };
    const plain = damage(s, "seeker_draining_strike").final;
    s.skillsConfig.seeker_draining_strike.conditionOn = true;
    assert.equal(Math.round((damage(s, "seeker_draining_strike").final / plain) * 1000) / 1000, 1.4);
  });

  it("кровотечения — периодический урон: «Долгая смерть», а не «Момент силы»", () => {
    const s = seeker();
    s.skillsConfig.seeker_dangerous_strike = { level: 4, relics: [] };
    s.skillsConfig.seeker_crushing_blow = { level: 4, relics: [] };
    const before = damage(s, "seeker_dangerous_strike");
    const crushing = damage(s, "seeker_crushing_blow").final;

    setTalentLevel(s, "long_death", 4); // +2%
    const ds = damage(s, "seeker_dangerous_strike");
    assert.equal(ds.final, before.final);
    assert.equal(Math.round((ds.secondary!.final / before.secondary!.final) * 1000) / 1000, 1.02);
    assert.equal(Math.round((damage(s, "seeker_crushing_blow").final / crushing) * 1000) / 1000, 1.02);

    setTalentLevel(s, "long_death", 0);
    setTalentLevel(s, "moment_of_power", 4);
    assert.equal(Math.round((damage(s, "seeker_dangerous_strike").final / before.final) * 1000) / 1000, 1.02);
    assert.equal(damage(s, "seeker_dangerous_strike").secondary!.final, before.secondary!.final);
    assert.equal(damage(s, "seeker_crushing_blow").final, crushing);
  });

  it("Рассекание 5 ур.: 100 ед. + 160% физ. силы", () => {
    const s = seeker();
    s.skillsConfig.seeker_slash = { level: 5, relics: [] };
    const power = getEffectiveStats(s).physPower!;
    const base = damage(s, "seeker_slash").lines.find((l) => l.label === "База (фикс. + от ДД)")!.value;
    assert.equal(Number(base), Math.round((100 + power * 1.6) * 100) / 100);
  });
});

describe("навыки серий доспехов", () => {
  it("по доспехам класса: Искателю — кожа, Магу — ткань", () => {
    const ids = (c: string) => WS_TALENTS[c]!.filter((t) => t.armor != null).map((t) => t.id);
    assert.deepEqual(ids("seeker"), ["leather_unyielding_rage", "leather_deadly_illusion", "leather_tempered_weapon", "leather_guillotine"]);
    assert.deepEqual(ids("mage"), ["crushing_will_rank1", "crushing_will_rank2"]);
    assert.equal(ids("beastmaster").length, 6);
  });

  it("Закалённое оружие — физ. и маг. сила +15%", () => {
    const s = seeker();
    setTalentLevel(s, "leather_tempered_weapon", 1);
    assert.equal(percentOf(s, "Закалённое оружие"), 15);
    assert.equal(getPowerBreakdown(s, "magic").percentEntries.find((e) => e.label === "Закалённое оружие")?.value, 15);
  });
});

describe("Искатель: перенос из ddmeter", () => {
  const DAGGER: ItemRow = [1, "Кинжал", 1, 0, 34, 0, [8], [10000]];
  const AXE: ItemRow = [2, "Секира", 1, 4, 34, 0, [8], [20000]];
  const data: EquipmentData = { version: "test", bonuses: {}, classes: {}, enchants: [], charms: [], items: [DAGGER, AXE] };
  const idx = indexEquipment(data);
  const character = (weapon: number): CharacterTransfer => ({
    v: 1,
    n: "Искатель",
    c: 13,
    e: [[2, weapon, 0, [], []]],
    s: [[208, 5], [211, 4], [221, 3], [240, 4]],
    r: [],
    b: [],
    t: [],
  });

  it("пассивные навыки — уровни из билда, «Ожесточение» — по оружию в правой руке", () => {
    const s = buildDefaultState();
    applyCharacter(s, character(AXE[0]), idx);
    assert.equal(s.classId, "seeker");
    assert.equal(s.talents.seeker_hardening_2h_skill, 4);
    assert.equal(s.talents.seeker_hardening_daggers_skill, undefined);
    assert.equal(s.talents.seeker_solar_might, 3);
    assert.equal(s.talents.seeker_inner_rage, 4);
    assert.equal(s.skillsConfig.seeker_slash?.level, 5);

    const d = buildDefaultState();
    applyCharacter(d, character(DAGGER[0]), idx);
    assert.equal(d.talents.seeker_hardening_daggers_skill, 4);
    assert.equal(d.talents.seeker_hardening_2h_skill, undefined);
  });
});
