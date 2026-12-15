/**
 * Перворождённые: Разящий клинок, Рейнджер, Друид, Страж, Ловчий — числа и механики из архива игры.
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
  selectClass,
  setTalentLevel,
  WS_CLASSES,
  type CalcState,
  type FormulaLine,
  type ItemRow,
} from "../src/index";

function make(classId: string): CalcState {
  const s = buildDefaultState();
  selectClass(s, classId);
  s.talents = {};
  return s;
}
const skillOf = (classId: string, id: string) => WS_CLASSES.find((c) => c.id === classId)!.skills.find((x) => x.id === id)!;
const breakdown = (s: CalcState, id: string, level: number, extra: object = {}) => {
  s.skillsConfig[id] = { level, relics: [], ...extra };
  return getSkillDamageBreakdown(skillOf(s.classId!, id), getEffectiveStats(s), getTarget(s.targetId), s.skillsConfig[id], s);
};
const baseLine = (b: { lines: FormulaLine[] }) => Number(b.lines.find((l) => l.label === "База (фикс. + от ДД)")!.value);
const r2 = (x: number) => Math.round(x * 100) / 100;
const entry = (s: CalcState, label: string) => getPowerBreakdown(s, "physical").percentEntries.find((e) => e.label === label)?.value;

describe("Разящий клинок", () => {
  it("Молниеносный удар: 100 ед. + 160% на 5 ур.; Лезвие вихря по кровоточащей цели +40%", () => {
    const s = make("blade_dancer");
    const eff = getEffectiveStats(s);
    assert.equal(baseLine(breakdown(s, "bd_lightning_strike", 5)), r2(100 + eff.physPower! * 1.6));
    const plain = breakdown(s, "bd_whirlwind_blade", 5).final;
    assert.equal(r2(breakdown(s, "bd_whirlwind_blade", 5, { conditionOn: true }).final / plain), 1.4);
  });

  it("Мощь клинков по паре оружия; Заостренные лезвия — в множителе крита", () => {
    const s = make("blade_dancer");
    setTalentLevel(s, "bd_blade_power_axes", 4);
    assert.equal(entry(s, "Мощь клинков: два топора"), 22);
    setTalentLevel(s, "bd_blade_power_swords", 4);
    assert.equal(s.talents.bd_blade_power_axes, undefined);
    assert.equal(entry(s, "Мощь клинков: два меча"), 15);
    const crit = getCritDamageMultiplier(s);
    setTalentLevel(s, "bd_sharpened_blades", 1);
    assert.equal(r2(getCritDamageMultiplier(s) - crit), 0.15);
  });

  it("перенос: «Мощь клинков» — по оружию в обеих руках", () => {
    const SWORD: ItemRow = [1, "Меч", 1, 1, 34, 0, [8], [10000]];
    const AXE: ItemRow = [2, "Топор", 1, 3, 34, 0, [8], [10000]];
    const idx = indexEquipment({ version: "t", bonuses: {}, classes: {}, enchants: [], charms: [], items: [SWORD, AXE] });
    const s = buildDefaultState();
    applyCharacter(s, { v: 1, n: "x", c: 7, e: [[2, 1, 0, [], []], [4, 2, 0, [], []]], s: [[167, 3]], r: [], b: [], t: [] }, idx);
    assert.equal(s.talents.bd_blade_power_sword_axe, 3);
    assert.equal(s.talents.bd_blade_power_swords, undefined);
  });
});

describe("Рейнджер", () => {
  it("Град стрел: соседи — 90…130% урона по цели; Прицельная стрельба +20% физ. силы", () => {
    const s = make("ranger");
    const eff = getEffectiveStats(s);
    const b = breakdown(s, "ranger_arrow_rain", 4);
    assert.equal(baseLine(b.secondary!), r2(eff.physPower! * 2.34));
    assert.equal(r2(baseLine(b.secondary!) / baseLine(b)), 1.3);
    setTalentLevel(s, "ranger_aimed_shooting", 4);
    assert.equal(entry(s, "Прицельная стрельба"), 20);
  });

  it("кровотечение «Мстительного выстрела» — периодический урон; «Массивный обстрел +» (13.7.2) — к удару и кровотечению, гильдия Ассасинов — только к кровотечению", () => {
    const s = make("ranger");
    const before = breakdown(s, "ranger_vengeful_shot", 4);
    setTalentLevel(s, "ranger_vengeful_shot_plus_assassins_guild", 2);
    const guild = breakdown(s, "ranger_vengeful_shot", 4);
    assert.equal(guild.final, before.final);
    assert.ok(guild.secondary!.final > before.secondary!.final);
    setTalentLevel(s, "ranger_vengeful_shot_plus_assassins_guild", 0);
    setTalentLevel(s, "ranger_vengeful_shot_plus_massive_barrage", 3);
    const after = breakdown(s, "ranger_vengeful_shot", 4);
    assert.ok(after.final > before.final);
    assert.ok(after.secondary!.final > before.secondary!.final);
    setTalentLevel(s, "long_death", 4);
    assert.equal(r2(breakdown(s, "ranger_vengeful_shot", 4).secondary!.final / after.secondary!.final), 1.02);
  });
});

describe("Друид, Ловчий", () => {
  it("Молния: 155 ед. + 155% на 5 ур.", () => {
    const s = make("druid");
    assert.equal(baseLine(breakdown(s, "druid_lightning", 5)), r2(155 + getEffectiveStats(s).magicPower! * 1.55));
  });

  it("Лунное касание: 140 ед. + 200% маг. + 150% физ. силы (13.7.2); Аура леса — периодическая; Двойная концентрация +24% крит. урона", () => {
    const s = make("beastmaster");
    const eff = getEffectiveStats(s);
    assert.equal(baseLine(breakdown(s, "beastmaster_moon_touch", 5)), r2(140 + eff.magicPower! * 2 + eff.physPower! * 1.5));
    assert.equal(skillOf("beastmaster", "beastmaster_forest_aura").damageDelivery, "periodic");
    const crit = getCritDamageMultiplier(s);
    setTalentLevel(s, "beastmaster_double_concentration", 4);
    assert.equal(r2(getCritDamageMultiplier(s) - crit), 0.24);
    s.talentInputs.beastmaster_double_concentration = 2; // 2 стака по 6%
    assert.equal(r2(getCritDamageMultiplier(s) - crit), 0.12);
  });

  it("стаки навыков: у Ауры леса с 13.7.2 нет стаков от ударов по Луне; Лунный свет — урон за каждый из 3 эффектов", () => {
    const s = make("beastmaster");
    assert.equal(skillOf("beastmaster", "beastmaster_forest_aura").damageFormula!.stacks, undefined);
    const one = breakdown(s, "beastmaster_moonlight", 4).final;
    assert.equal(r2(breakdown(s, "beastmaster_moonlight", 4, { stacks: 3 }).final / one), 3);
  });
});
