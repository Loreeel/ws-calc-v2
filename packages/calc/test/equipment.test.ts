/**
 * Экипировка из игры. Числа — из пакетов сервера и подсказок игры (../ws-dd-counter, docs/character.md).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildDefaultState,
  charmLevels,
  enchantFits,
  enchantValue,
  fitsSlot,
  getPowerBreakdown,
  indexEquipment,
  pickBonuses,
  pickEnchantOf,
  withEnchant,
  selectClass,
  setBonusLines,
  setCharm,
  setGearPick,
  upgradeAddition,
  weaponDamageEnchant,
  type EnchantDef,
  type EquipmentData,
  type ItemRow,
  type GearPick,
} from "../src/index";

// [id, название, тип, подтип, уровень, иконка, бонусы, значения ×100]
const HOOD: ItemRow = [29405, "Капюшон незримых знаний", 5, 0, 32, 0, [1, 2], [18410, 25000]];
const STAFF: ItemRow = [40017, "Посох легендарного фракийца", 1, 8, 33, 0, [9], [23300]];
const HOOP: ItemRow = [45166, "Влиятельный обруч магов Альмахада", 37, 255, 33, 0, [2], [48300]];
const PLATE: ItemRow = [1, "Латы", 2, 2, 30, 0, [1], [30000]];
const DAGGER: ItemRow = [2, "Кинжал", 0, 0, 30, 0, [8], [10000]];
const SHIELD: ItemRow = [3, "Щит", 3, 255, 30, 0, [1], [10000]];

const MAGIC_RUNE: EnchantDef = {
  id: 10,
  name: "Кристалл гармонии",
  kind: "crystal",
  bonus: 24,
  weapon: 0,
  types: [6, 10, 37],
  weaponSub: null,
  level: 1,
  icon: 0,
  formula: { k: [0.3749, 0.4807, 0.0005, 0, 0], decimals: 0 },
};
const STAFF_CRYSTAL: EnchantDef = { id: 11, name: "Кристалл магической силы", kind: "crystal", bonus: 9, weapon: 7, types: [], weaponSub: 8, level: 1, icon: 0, weaponDamage: true };

const data: EquipmentData = {
  version: "test",
  bonuses: {},
  classes: { Маг: { id: 3, armor: [0], weapons: [8], shield: false }, Паладин: { id: 1, armor: [1, 2], weapons: [1, 2, 3, 4, 5, 6, 7], shield: true } },
  enchants: [MAGIC_RUNE, STAFF_CRYSTAL],
  items: [HOOD, STAFF, HOOP, PLATE, DAGGER, SHIELD],
};
const idx = indexEquipment(data);

describe("усиление (+N)", () => {
  it("совпадает с прибавками сервера", () => {
    assert.equal(upgradeAddition(HOOD, 10), 38659); // 184.1 + 386.59 = 570
    assert.equal(upgradeAddition(HOOD, 8), 21842); // 184.1 + 0.98 × 184.1 + 38 = 402.52, в игре 402
    assert.equal(upgradeAddition(STAFF, 10), 22038); // 233 + 220.38 = 453
    assert.equal(upgradeAddition(HOOP, 9), 77616); // 483 + 776.16 = 1259
    assert.equal(upgradeAddition(HOOD, 0), 0);
  });
  it("кольца и браслеты: магическая защита на +8 — b = 42", () => {
    assert.equal(upgradeAddition(HOOP, 8), Math.round(1.15 * 48300) + 4200);
  });
});

describe("чары", () => {
  it("по формуле от уровня; великие — на 4 уровня выше", () => {
    const x = (L: number) => Math.round(0.3749 + 0.4807 * L + 0.0005 * L * L);
    assert.deepEqual(enchantValue(MAGIC_RUNE, HOOP), { value: x(33), exact: true });
    assert.deepEqual(enchantValue(MAGIC_RUNE, HOOP, true), { value: x(37), exact: true });
  });
  it("магическая сила оружия: посох 2x + 4", () => {
    assert.deepEqual(weaponDamageEnchant(9, 8, 34), { value: 72, exact: true });
    assert.deepEqual(enchantValue(STAFF_CRYSTAL, STAFF, true), { value: 2 * 37 + 4, exact: true });
    assert.equal(weaponDamageEnchant(9, 7, 32).value, 101);
  });
  it("кристалл урона — только в своё оружие", () => {
    assert.equal(enchantFits(STAFF_CRYSTAL, STAFF), true);
    assert.equal(enchantFits(STAFF_CRYSTAL, DAGGER), false);
    assert.equal(enchantFits(MAGIC_RUNE, HOOD), false);
  });
});

describe("таланты «Чарующий …» и сдвиг уровня по месту (запись ddmeter №105)", () => {
  const RING: ItemRow = [50, "Кольцо Величия", 10, 255, 34, 0, [], []];
  const VAMP: EnchantDef = { id: 16917, name: "Руна вампиризма", kind: "rune", bonus: 37, weapon: 0, types: [4, 9, 10], weaponSub: null, level: 1, icon: 0, formula: { k: [0.8, 0.13, 0, 0, 0], decimals: 1 } };
  const AGILITY: EnchantDef = { id: 16916, name: "Кристалл ловкости", kind: "crystal", bonus: 39, weapon: 0, types: [5, 8, 10, 37], weaponSub: null, level: 1, icon: 0, formula: { k: [0.9, 0.15, 0, 0, 0], decimals: 1 } };
  const charmData: EquipmentData = {
    ...data,
    enchants: [VAMP, AGILITY],
    charms: [
      { talent: 275, name: "Чарующее кольцо вампиризма", bonus: 37, types: [10], levels: 1 },
      { talent: 902, name: "Чарующий браслет ловкости", bonus: 39, types: [37], levels: 1 },
    ],
    items: [RING, HOOP],
  };
  it("талант поднимает чары на уровень, только в своём месте", () => {
    assert.equal(charmLevels(charmData, VAMP, RING, [275]), 1);
    assert.equal(charmLevels(charmData, VAMP, RING, []), 0);
    assert.equal(charmLevels(charmData, AGILITY, RING, [275, 902]), 0);
    assert.equal(enchantValue(VAMP, RING, false, 1).value, 5.4); // в игре 5.4, без таланта 5.2
    assert.equal(enchantValue(VAMP, RING, true, 1).value, 5.9); // великие + талант (Символ Величия)
  });
  it("Перезарядка в браслетах — на 6 уровней ниже", () => {
    assert.equal(enchantValue(AGILITY, HOOP, false, 1).value, 5.1); // Влиятельный обруч, ур. 33, с талантом
    const ci = indexEquipment(charmData);
    const s = buildDefaultState();
    setGearPick(s, 12, { item: HOOP[0], upgrade: 0, enchants: [{ id: AGILITY.id }, null] }, ci);
    setCharm(s, 902, true, ci);
    assert.deepEqual(s.charms, [902]);
    assert.equal(pickBonuses(ci, s.gear![12]!, s.charms).find((l) => l.bonus === 39)!.value, 5.1);
    setCharm(s, 902, false, ci);
    assert.equal("charms" in s, false);
  });
});

describe("чары в двуручном оружии (сервер считает сильнее, чем формула в архиве)", () => {
  const REFLECT: EnchantDef = { id: 12, name: "Руна возмездия", kind: "rune", bonus: 12, weapon: 7, types: [], weaponSub: null, level: 1, icon: 0, formula: { k: [0.4, 0.1, 0, 0, 0], decimals: 2 } };
  const FEROCITY: EnchantDef = { id: 4, name: "Кристалл свирепости", kind: "crystal", bonus: 4, weapon: 7, types: [], weaponSub: null, level: 1, icon: 0, formula: { k: [0.5, 0.45, 0, 0, 0], decimals: 2 } };
  const MACE: ItemRow = [60, "Палица", 0, 5, 34, 0, [8], [10000]];
  it("Отражение урона: в посохе вдвое, в одноручной булаве — по формуле", () => {
    assert.equal(enchantValue(REFLECT, STAFF).value, 7.4); // Жезл легендарного фракийца, ур. 33
    assert.equal(enchantValue(REFLECT, STAFF, true, 1).value, 8.4); // великие + «Чарующее оружие возмездия»
    assert.equal(enchantValue(REFLECT, MACE).value, 3.8); // Палица Хозяина гор, ур. 34
  });
  it("Свирепость в посохе: 0.5 + 0.75 × уровень", () => {
    assert.equal(enchantValue(FEROCITY, STAFF).value, 25.25);
    assert.equal(enchantValue(FEROCITY, STAFF, true).value, 28.25);
  });
});

describe("что носит класс", () => {
  const mage = data.classes["Маг"]!, paladin = data.classes["Паладин"]!;
  it("броня по подтипу, оружие по виду", () => {
    assert.equal(fitsSlot(HOOD, 1, mage), true);
    assert.equal(fitsSlot(PLATE, 3, mage), false);
    assert.equal(fitsSlot(PLATE, 3, paladin), true);
    assert.equal(fitsSlot(DAGGER, 2, mage), false);
  });
  it("левая рука: щит у классов со щитом, пусто при двуручном", () => {
    assert.equal(fitsSlot(SHIELD, 4, paladin), true);
    assert.equal(fitsSlot(SHIELD, 4, mage), false);
    assert.equal(fitsSlot(SHIELD, 4, paladin, STAFF), false);
  });
});

describe("setGearPick", () => {
  it("пишет урон предмета в ячейку сетки и снимается без следа", () => {
    const s = buildDefaultState();
    selectClass(s, "mage");
    s.equipmentMode = "basic";
    setGearPick(s, 2, { item: STAFF[0], upgrade: 10, enchants: [{ id: STAFF_CRYSTAL.id, great: true }, null] }, idx);
    assert.equal(s.equipmentMode, "advanced");
    assert.equal(s.damageGrid["dd_r2c1"]!.type, "magic");
    assert.equal(s.damageGrid["dd_r2c1"]!.value, 531); // 233 + 220.38 + 78, дробная часть отбрасывается
    setGearPick(s, 2, null, idx);
    assert.equal(s.damageGrid["dd_r2c1"]!.value, 0);
    assert.equal("gear" in s, false);
  });
});

describe("серии предметов", () => {
  // «чаровников Великого Совета» (серия 376): балахон + башмаки — в окне игры Перезарядка навыков на 8.8% больше суммы предметов
  const CHEST: ItemRow = [44351, "Балахон чаровников Великого Совета", 2, 0, 34, 0, [1], [30000], 376];
  const BOOTS: ItemRow = [44353, "Башмаки чаровников Великого Совета", 8, 0, 34, 0, [1, 39], [19430, 880], 376];
  const setData: EquipmentData = { ...data, items: [CHEST, BOOTS], sets: { "376": { bonuses: [[39, 880], [9, 6200]], full: 4 } } };
  const si = indexEquipment(setData);
  it("первый бонус — с двух предметов серии, второй — при полной серии", () => {
    assert.deepEqual(setBonusLines(si, { "3": { item: CHEST[0], upgrade: 0, enchants: [] } }), []);
    const two = setBonusLines(si, { "3": { item: CHEST[0], upgrade: 0, enchants: [] }, "6": { item: BOOTS[0], upgrade: 0, enchants: [] } });
    assert.deepEqual(two.map((l) => [l.bonus, l.value]), [[39, 8.8]]);
  });
  it("полная серия: второй бонус (магическая сила +62) идёт в расчёт силы", () => {
    const HOOD: ItemRow = [44350, "Капюшон чаровников Великого Совета", 5, 0, 34, 0, [1], [19430], 376];
    const GLOVES: ItemRow = [44352, "Перчатки чаровников Великого Совета", 7, 0, 34, 0, [1], [19430], 376];
    const full = indexEquipment({ ...setData, items: [CHEST, BOOTS, HOOD, GLOVES] });
    const s = buildDefaultState();
    selectClass(s, "mage");
    for (const [slot, row] of [[3, CHEST], [6, BOOTS], [1, HOOD], [5, GLOVES]] as const) setGearPick(s, slot, { item: row[0], upgrade: 0, enchants: [] }, full);
    assert.deepEqual(s.gearSetDamage?.magic, { fixed: 62, percent: 0 });
    assert.ok(getPowerBreakdown(s, "magic").fixEntries.some((e) => e.label === "Бонус серии предметов" && e.value === 62));
    setGearPick(s, 1, null, full);
    assert.equal(s.gearSetDamage, undefined, "три из четырёх — второй бонус не действует");
  });
});

describe("слоты чар: кристалл и руна", () => {
  const C1: EnchantDef = { id: 101, name: "Кристалл А", kind: "crystal", bonus: 24, weapon: 0, types: [5], weaponSub: null, level: 1, icon: 1, value: 100 };
  const C2: EnchantDef = { ...C1, id: 102, name: "Кристалл Б", bonus: 25 };
  const R1: EnchantDef = { ...C1, id: 201, name: "Руна", kind: "rune", bonus: 1 };
  const idx = indexEquipment({ version: "t", bonuses: {}, classes: {}, enchants: [C1, C2, R1], charms: [], items: [HOOD] });

  it("в предмете один кристалл и одна руна; замена кристалла не трогает руну, порядок — кристалл, руна", () => {
    let pick: GearPick = { item: HOOD[0], upgrade: 0, enchants: [{ id: 201 }] };
    pick = withEnchant(idx, pick, "crystal", { id: 101 });
    assert.deepEqual(pick.enchants, [{ id: 101 }, { id: 201 }]);
    pick = withEnchant(idx, pick, "crystal", { id: 102, great: true });
    assert.deepEqual(pickEnchantOf(idx, pick, "crystal"), { id: 102, great: true });
    assert.deepEqual(pickEnchantOf(idx, pick, "rune"), { id: 201 });
    pick = withEnchant(idx, pick, "rune", null);
    assert.deepEqual(pick.enchants, [{ id: 102, great: true }]);
  });

  it("убранные фиксированные чары из старых сохранений — как универсальные того же бонуса", () => {
    const old = indexEquipment({ ...idx.data, retiredEnchants: { "901": 101 } });
    assert.equal(old.enchant(901)?.id, 101);
    assert.equal(old.enchant(902), undefined);
  });
});
