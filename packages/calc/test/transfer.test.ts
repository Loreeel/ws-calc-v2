/**
 * Перенос персонажа из ddmeter: код как его делает ddmeter (prod/src/lib/character/transfer.ts).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyCharacter,
  buildDefaultState,
  decodeCharacterCode,
  getEffectiveStats,
  indexEquipment,
  pickBonuses,
  type CharacterTransfer,
  type EnchantDef,
  type EquipmentData,
  type ItemRow,
} from "../src/index";

const b64url = (b: Uint8Array) => Buffer.from(b).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function encode(data: unknown, compress = true): Promise<string> {
  const json = new TextEncoder().encode(JSON.stringify(data));
  if (!compress) return `wsc0.${b64url(json)}`;
  const packed = await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer();
  return `wsc1.${b64url(new Uint8Array(packed))}`;
}

const STAFF: ItemRow = [40017, "Посох легендарного фракийца", 1, 8, 33, 0, [9], [23300]];
const RING: ItemRow = [50, "Кольцо Величия", 10, 255, 34, 0, [2], [49600]];
const STAFF_CRYSTAL: EnchantDef = { id: 11, name: "Кристалл магической силы", kind: "crystal", bonus: 9, weapon: 7, types: [], weaponSub: 8, level: 1, icon: 0, weaponDamage: true };
const VAMP: EnchantDef = { id: 16917, name: "Руна вампиризма", kind: "rune", bonus: 37, weapon: 0, types: [4, 9, 10], weaponSub: null, level: 1, icon: 0, formula: { k: [0.8, 0.13, 0, 0, 0], decimals: 1 } };
const data: EquipmentData = {
  version: "test",
  bonuses: { "37": ["Кража здоровья", 1] },
  classes: {},
  enchants: [STAFF_CRYSTAL, VAMP],
  charms: [{ talent: 275, name: "Чарующее кольцо вампиризма", bonus: 37, types: [10], levels: 1 }],
  items: [STAFF, RING],
};
const idx = indexEquipment(data);

const character: CharacterTransfer = {
  v: 1,
  n: "Vkletke",
  c: 3,
  e: [
    [10, RING[0], 0, [[37, 540, 0]], [[37, 45]]],
    [2, STAFF[0], 10, [[9, 7800, 1]], []],
    [7, 999, 0, [], []], // костюм
  ],
  s: [[56, 3], [58, 7], [113, 1]],
  r: [[56, 19665], [56, 19629]],
  b: [148, 150],
  t: [[41, 275, 1], [14, 52, 4]],
};

describe("код персонажа", () => {
  it("разбирается сжатым, без сжатия и из ссылки", async () => {
    const code = await encode(character);
    assert.deepEqual(await decodeCharacterCode(code), character);
    assert.deepEqual(await decodeCharacterCode(`https://loreeel.github.io/ws-calc-v2/#char=${code}`), character);
    assert.deepEqual(await decodeCharacterCode(await encode(character, false)), character);
  });
  it("понятные ошибки", async () => {
    await assert.rejects(decodeCharacterCode("привет"), /Не найден код/);
    await assert.rejects(decodeCharacterCode("wsc1.AAAA"), /повреждён/);
    await assert.rejects(decodeCharacterCode(await encode({ ...character, v: 2 })), /другой версии/);
  });
});

describe("applyCharacter", () => {
  it("класс, экипировка с чарами и талантами, навыки, реликвии", () => {
    const s = buildDefaultState();
    const r = applyCharacter(s, character, idx);
    assert.equal(r.classId, "mage");
    assert.equal(r.items, 2);
    assert.equal(r.itemsSkipped, 0, "костюм пропускается молча");
    assert.deepEqual(r.enchantsDiffer, []);
    assert.deepEqual(s.charms, [275]);
    // Кража здоровья 5.4 (с «Чарующим») + 0.45 от «Закалённого»
    const vamp = pickBonuses(idx, s.gear![10]!, s.charms).filter((l) => l.bonus === 37);
    assert.deepEqual(vamp.map((l) => [l.source, l.value]), [["enchant", 5.4], ["talent", 0.45]]);
    assert.deepEqual(s.gear![2]!.enchants, [{ id: STAFF_CRYSTAL.id, great: true }]);
    assert.equal(s.damageGrid["dd_r2c1"]!.value, 531);
    assert.equal(s.skillsConfig["mage_fireball"]!.level, 3);
    assert.equal(s.skillsConfig["mage_stone_shards"]!.level, 5, "уровень ограничен maxLevel");
    // 19665 — Малая реликвия карающего умения, 19629 — Реликвия магического яда (обе подходят Огненному шару)
    assert.deepEqual(s.skillsConfig["mage_fireball"]!.relics, [{ id: "relic_19665", stacks: 1 }, { id: "relic_19629", stacks: 1 }]);
    assert.equal(s.talents["mage_dragon_eye"], 1);
    assert.equal(r.books, 2);
    assert.deepEqual(s.books, { "148": 1, "150": 1 });
  });
  it("учебники: активные из билда с уровнем навыка, не больше 15; неизвестные и лишние — в заметках", async () => {
    const { GAME_BOOKS } = await import("../src/index");
    const s = buildDefaultState();
    const ids = GAME_BOOKS.slice(0, 16).map((b) => b.id);
    const r = applyCharacter(s, { ...character, s: [...character.s, [ids[0]!, 2]], b: [...ids, 999999] }, idx);
    assert.equal(r.books, 15);
    assert.equal(s.books?.[ids[0]!], Math.min(2, GAME_BOOKS[0]!.max), "уровень — из навыков, не выше уровней учебника");
    assert.equal(s.books?.[ids[15]!], undefined);
    assert.ok(r.notes.some((n) => n.includes("больше 15")));
    assert.ok(r.notes.some((n) => n.includes("нет в справочнике")));
  });
  it("уровень переносится, окно игры (p) не читается: ручные прибавки обнуляются, параметры считает калькулятор", () => {
    const s = buildDefaultState();
    s.stats.penetrationPower = 40;
    s.stats.critDamagePower = 27.75;
    applyCharacter(s, { ...character, l: 34, p: [[17, 5005], [50, 1224], [1, 1244], [45, 3775], [99, 7]] }, idx);
    assert.equal(s.stats.level, 34);
    assert.equal(s.stats.penetrationPower, 0);
    assert.equal(s.stats.critDamagePower, 0);
    assert.equal("gameStats" in s, false);
    // учебник 150 — +3% пробивной способности: его калькулятор прибавляет сам
    assert.equal(getEffectiveStats(s).penetrationPower, 3);
  });
  it("прежняя экипировка снимается", () => {
    const s = buildDefaultState();
    applyCharacter(s, character, idx);
    applyCharacter(s, { ...character, e: [] }, idx);
    assert.equal(s.gear, undefined);
    assert.equal(s.damageGrid["dd_r2c1"]!.value, 0);
  });
});
