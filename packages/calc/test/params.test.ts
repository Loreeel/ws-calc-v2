/**
 * Стаки и переключатели баффов, перевод старых уровней в стаки, параметры персонажа, которые калькулятор считает сам.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildDefaultState,
  characterParamLines,
  characterParams,
  derivedStatsOf,
  gearParamLines,
  getCritDamageMultiplier,
  getEffectiveStats,
  getPowerBreakdown,
  indexEquipment,
  mergeWithDefaults,
  selectClass,
  setDerivedStats,
  setGearPick,
  setGuildSkill,
  setTalentInput,
  setTalentLevel,
  treeNodeParamLines,
  type EquipmentData,
  type ItemRow,
} from "../src/index";

const r2 = (x: number) => Math.round(x * 100) / 100;
const of = (classId: string) => {
  const s = buildDefaultState();
  selectClass(s, classId);
  return s;
};
const percentOf = (s: ReturnType<typeof of>, label: string) => getPowerBreakdown(s, "magic").percentEntries.find((e) => e.label === label)?.value;

describe("стаки и переключатели", () => {
  it("«Манипуляция пространством»: 1 ранг, нарастания 6% → 18% (значение по числу стаков)", () => {
    const s = of("mage");
    setTalentLevel(s, "mage_spatial_manipulation", 1);
    assert.equal(percentOf(s, "Тайная магия: Манипуляция пространством"), 18, "по умолчанию — набран полностью");
    setTalentInput(s, "mage_spatial_manipulation", 1);
    assert.equal(percentOf(s, "Тайная магия: Манипуляция пространством"), 6);
    setTalentInput(s, "mage_spatial_manipulation", 0);
    assert.equal(percentOf(s, "Тайная магия: Манипуляция пространством"), 0);
  });
  it("старые сборки: уровень 1…7 «Манипуляции» и 1…10 «Долгого противостояния» становятся стаками", () => {
    const s = mergeWithDefaults({ classId: "mage", talents: { mage_spatial_manipulation: 4, underwater_territory_long_standoff: 6 } });
    assert.deepEqual(s.talents, { mage_spatial_manipulation: 1, underwater_territory_long_standoff: 1 });
    assert.deepEqual(s.talentInputs, { mage_spatial_manipulation: 4, underwater_territory_long_standoff: 6 });
    assert.equal(percentOf(s, "Тайная магия: Манипуляция пространством"), 12);
    assert.equal(percentOf(s, "Долгое противостояние"), 9);
  });
  it("переключатель баффа: «Благодать» Храмовника действует, пока отмечено «Эффект на персонаже»", () => {
    const s = of("templar");
    setTalentLevel(s, "templar_grace", 5);
    const on = getPowerBreakdown(s, "physical").percentTotal;
    setTalentInput(s, "templar_grace", 0);
    assert.equal(r2(on - getPowerBreakdown(s, "physical").percentTotal), 22);
  });
  it("один бафф — несколько параметров: «Помощь богов» (сила крит. урона, шанс крита, скорость атаки)", () => {
    const s = of("priest");
    const crit = getCritDamageMultiplier(s);
    setTalentLevel(s, "priest_divine_help", 4);
    assert.equal(r2(getCritDamageMultiplier(s) - crit), 0.3);
    assert.equal(getEffectiveStats(s).attackSpeed, 12);
    const params = characterParams(characterParamLines(s, []));
    assert.equal(params.find((p) => p.def.id === "crit")!.value, 15, "5% есть у персонажа без вещей");
    setTalentInput(s, "priest_divine_help", 0);
    assert.equal(getCritDamageMultiplier(s), crit, "выключен — не действует ни одна часть");
    assert.equal(getEffectiveStats(s).attackSpeed, 0);
  });
  it("«Пронзающий гнев» — по эффектам «Обузданной ярости»", () => {
    const s = of("ranger");
    const crit = getCritDamageMultiplier(s);
    setTalentLevel(s, "ranger_piercing_wrath", 4);
    assert.equal(r2(getCritDamageMultiplier(s) - crit), 0.32);
    setTalentInput(s, "ranger_piercing_wrath", 2);
    assert.equal(r2(getCritDamageMultiplier(s) - crit), 0.16);
  });
  it("новые стаки Друида: «Мириады леса» до 12.5%, «Вегетация» до 6%", () => {
    const s = of("druid");
    setTalentLevel(s, "druid_myriads_of_forest", 1);
    setTalentLevel(s, "druid_vegetation", 1);
    const entries = getPowerBreakdown(s, "magic").percentEntries;
    assert.equal(entries.find((e) => e.label === "Мириады леса")!.value, 12.5);
    assert.equal(entries.find((e) => e.label === "Вегетация")!.value, 6);
  });
});

describe("параметры персонажа", () => {
  const RING: ItemRow = [50, "Кольцо Величия", 10, 255, 34, 0, [2, 17, 101, 9], [49600, 450, 300, 2000]];
  const data: EquipmentData = { version: "t", bonuses: {}, classes: {}, enchants: [], items: [RING] };
  const idx = indexEquipment(data);

  it("экипировка: все бонусы, кроме урона (он в сетке ДД), — в параметры и derivedStats", () => {
    const s = of("mage");
    setGearPick(s, 10, { item: 50, upgrade: 0, enchants: [] }, idx);
    const lines = gearParamLines(s, idx);
    assert.deepEqual(
      lines.map((l) => [l.param, l.value]),
      [["magicDef", 496], ["crit", 4.5], ["critDamagePower", 3]],
    );
    assert.deepEqual(derivedStatsOf(lines), { critDamagePower: 3 });
    const crit = getCritDamageMultiplier(s);
    setDerivedStats(s, derivedStatsOf(lines));
    assert.equal(r2(getCritDamageMultiplier(s) - crit), 0.03);
    assert.equal(getEffectiveStats(s).critDamagePower, 3);
  });
  it("узлы деревьев: параметр по описанию и числам ранга; без чисел — неизвестно", () => {
    const values = { percent: [true], ranks: [[25], [50], [75]] };
    assert.deepEqual(treeNodeParamLines('Увеличивает параметр "Перезарядка навыков" у персонажа на %1.', values, 2, "Перезарядка I").lines, [
      { param: "cooldown", value: 0.5, label: "Перезарядка I", source: "tree" },
    ]);
    assert.deepEqual(
      treeNodeParamLines("Увеличивает максимальное количество здоровья персонажа на %1.", { percent: [true], ranks: [[200]] }, 1, "Выносливость").lines,
      [{ param: "hp", value: 2, label: "Выносливость", source: "tree", multiplier: true }],
    );
    assert.equal(treeNodeParamLines('Увеличивает параметр "Сопротивление" у персонажа на %1.', undefined, 1, "x").unknown, "resistance");
    assert.deepEqual(treeNodeParamLines("Позволяет что-то другое на %1.", values, 1, "x"), { lines: [], unknown: null });
  });
  it("% силы от узлов деревьев без привязки — в разбор силы", () => {
    const s = of("mage");
    setDerivedStats(s, derivedStatsOf(treeNodeParamLines("Увеличивает физическую и магическую силу персонажа на %1.", { percent: [true], ranks: [[300]] }, 1, "x").lines));
    assert.equal(percentOf(s, "Таланты деревьев (без привязки)"), 3);
  });
  it("гильдия: «Мощь гильдии» — пробивная способность и шанс крита, «Несокрушимость» — надёжность и сопротивление", () => {
    const s = of("mage");
    setGuildSkill(s, 19, 3);
    setGuildSkill(s, 25, 3);
    const params = characterParams(characterParamLines(s, []));
    const v = (id: string) => params.find((p) => p.def.id === id)!.value;
    assert.deepEqual([v("penetrationPower"), v("crit"), v("reliability"), v("resistance")], [6, 11, 6, 6], "к криту — 5% персонажа");
  });
});
