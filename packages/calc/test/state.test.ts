import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildDefaultState, getDamageTypes, mergeWithDefaults, normalizeForClass, selectClass, setTreePick, WS_DAMAGE_GRID } from "../src/index";

describe("нормализация под класс", () => {
  it("класс с одним типом урона переводит сетку ДД и свиток на свой тип", () => {
    const s = buildDefaultState();
    s.buffInputs.scroll.type = "physical";
    selectClass(s, "mage");
    assert.deepEqual(getDamageTypes("mage"), ["magic"]);
    for (const cell of WS_DAMAGE_GRID) {
      if (cell.locked) continue;
      assert.equal(s.damageGrid[cell.id]!.type, "magic", cell.id);
    }
    assert.equal(s.buffInputs.scroll.type, "magic");
  });

  it("magicOnly-ячейки остаются магическими у физического класса", () => {
    const s = buildDefaultState();
    selectClass(s, "seeker");
    for (const cell of WS_DAMAGE_GRID) {
      if (cell.locked) continue;
      assert.equal(s.damageGrid[cell.id]!.type, cell.magicOnly ? "magic" : "physical", cell.id);
    }
  });

  it("зелье чужого типа сбрасывается, своё — остаётся", () => {
    const s = buildDefaultState();
    s.buffInputs.potion.optionId = "phys_dd_15";
    selectClass(s, "mage");
    assert.equal(s.buffInputs.potion.optionId, "none");
    s.buffInputs.potion.optionId = "magic_dd_15";
    normalizeForClass(s);
    assert.equal(s.buffInputs.potion.optionId, "magic_dd_15");
  });

  it("класс с двумя типами ничего не трогает и смена класса сбрасывает таланты", () => {
    const s = buildDefaultState();
    s.damageGrid.dd_r1c1!.type = "magic";
    s.buffInputs.potion.optionId = "phys_dd_15";
    s.talents = { x: 2 };
    selectClass(s, "paladin");
    assert.equal(s.damageGrid.dd_r1c1!.type, "magic");
    assert.equal(s.buffInputs.potion.optionId, "phys_dd_15");
    assert.deepEqual(s.talents, {});
  });
});

describe("отметки узлов дерева (treePicks)", () => {
  it("пустые отметки не добавляют поле, снятие последней убирает его", () => {
    const s = buildDefaultState();
    assert.equal("treePicks" in s, false);
    setTreePick(s, "14:46", 2);
    assert.deepEqual(s.treePicks, { "14:46": 2 });
    setTreePick(s, "14:46", 0);
    assert.equal("treePicks" in s, false);
  });

  it("переживают загрузку сборки и сбрасываются при смене класса", () => {
    const s = buildDefaultState();
    selectClass(s, "mage");
    setTreePick(s, "14:46", 1);
    assert.deepEqual(mergeWithDefaults(JSON.parse(JSON.stringify(s))).treePicks, { "14:46": 1 });
    selectClass(s, "priest");
    assert.equal("treePicks" in s, false);
  });
});
