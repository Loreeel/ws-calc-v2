/**
 * Классы Легиона: навыки и ключевые таланты (data/classes/<класс>). Числа навыков сверяет archive.test.ts,
 * числа талантов — values.test.ts сайта; здесь — механика.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildDefaultState,
  getCritDamageMultiplier,
  getEffectiveStats,
  getSkillDamageBreakdown,
  getTarget,
  selectClass,
  setTalentLevel,
  WS_CLASSES,
  type CalcState,
} from "../src/index";

const make = (classId: string, phys = 1000, magic = 1000) => {
  const s = buildDefaultState();
  selectClass(s, classId);
  s.talents = {};
  s.equipmentMode = "basic";
  s.equipmentAggregate.physical.fixed = phys;
  s.equipmentAggregate.magic.fixed = magic;
  s.targetId = "boss";
  return s;
};
const damage = (s: CalcState, id: string, level = 4, cfg = {}) => {
  const skill = WS_CLASSES.find((c) => c.id === s.classId)!.skills.find((x) => x.id === id)!;
  return getSkillDamageBreakdown(skill, getEffectiveStats(s), getTarget(s.targetId), { level, relics: [], ...cfg }, s);
};
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);

describe("Легион", () => {
  it("у всех десяти классов есть навыки", () => {
    const legion = WS_CLASSES.filter((c) => c.union === "legion");
    assert.equal(legion.length, 10);
    for (const c of legion) assert.ok(c.skills.length >= 5, c.id);
  });

  it("преобладающая сила: «Удар духов» — фикс. и % той силы, которая больше", () => {
    const phys = make("chieftain", 3000, 0);
    const p = getEffectiveStats(phys).physPower!;
    near(damage(phys, "chieftain_spirit_strike", 5).final, 100 + p * 1.2);
    const magic = make("chieftain", 0, 3000);
    const m = getEffectiveStats(magic).magicPower!;
    near(damage(magic, "chieftain_spirit_strike", 5).final, 130 + m * 1.55);
  });

  it("Разбойник: «Беспощадность» — +1% за каждые 3% недостающего здоровья цели на 4 уровне", () => {
    const s = make("rogue");
    const before = damage(s, "rogue_steel_flurry").final;
    setTalentLevel(s, "rogue_ruthlessness", 4);
    near(damage(s, "rogue_steel_flurry").final, before);
    s.talentInputs.rogue_ruthlessness = 50;
    near(damage(s, "rogue_steel_flurry").final, before * 1.16);
  });

  it("Варвар: «Казнь» усиливает «Сокрушение» только по цели с «Кровотечением», по 5% за эффект", () => {
    const s = make("barbarian");
    const power = getEffectiveStats(s).physPower!;
    setTalentLevel(s, "barbarian_execution", 1);
    s.talentInputs.barbarian_execution = 2;
    const plain = damage(s, "barbarian_crush").final;
    near(plain, power * 1.5);
    assert.ok(damage(s, "barbarian_crush", 4, { conditionOn: true }).final > plain);
  });

  it("«Крещение тьмой»: 25% базовой физической силы — в магическую", () => {
    const s = make("death_knight", 1000, 1000);
    const before = getEffectiveStats(s).magicPower!;
    setTalentLevel(s, "death_knight_dark_baptism", 1);
    assert.ok(getEffectiveStats(s).magicPower! > before + 200);
  });

  it("разовые эффекты выключены, пока их не отметили: «Бронебойные стрелы» +30% крит. урона", () => {
    const s = make("hunter");
    const before = getCritDamageMultiplier(s);
    setTalentLevel(s, "hunter_armor_piercing_arrows", 1);
    near(getCritDamageMultiplier(s), before);
    s.talentInputs.hunter_armor_piercing_arrows = 1;
    near(getCritDamageMultiplier(s), before + 0.3);
  });

  it("Чернокнижник: прибавка от энергии вводится вручную", () => {
    const s = make("warlock");
    near(damage(s, "warlock_corruption", 4, { manualBonus: 20 }).final, damage(s, "warlock_corruption").final * 1.2);
  });

  it("узлы «Навык +»: пункты к своей силе и части урона (derivedSkills)", () => {
    const s = make("death_knight");
    const { physPower, magicPower } = getEffectiveStats(s) as Record<string, number>;
    const before = damage(s, "death_knight_death_thorn");
    s.derivedSkills = { death_knight_death_thorn: { scaling: [{ value: 3, power: "physical" }, { value: 5, power: "magic" }] } };
    const after = damage(s, "death_knight_death_thorn");
    near(after.final - before.final, physPower! * 0.03);
    near(after.secondary!.final - before.secondary!.final, magicPower! * 0.05);
  });
});
