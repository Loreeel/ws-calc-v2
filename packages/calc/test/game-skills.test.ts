/**
 * Учебники и реликвии из архива игры (tools/import-skills.mjs): числа — как в подсказках игры.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  activeBookCount,
  BOOK_SLOTS,
  bookEffect,
  bookText,
  buildDefaultState,
  gameBook,
  getCritDamageMultiplier,
  getEffectiveStats,
  getPowerBreakdown,
  GAME_BOOKS,
  getSkillRelicBonusPercent,
  relicById,
  relicsForSkill,
  selectClass,
  setBook,
  setBookCondition,
} from "../src/index";

describe("внеклассовые учебники", () => {
  it("эффект по описанию из игры", () => {
    assert.deepEqual(bookEffect(gameBook(148)!), { target: "critDamagePower", value: 10, condition: "" }); // Улучшенный критический урон
    assert.deepEqual(bookEffect(gameBook(150)!), { target: "penetrationPower", value: 3, condition: "" });
    assert.equal(bookEffect(gameBook(891)!)!.condition, "при нахождении персонажа в бою с тремя и более противниками");
    assert.equal(bookEffect(gameBook(357)!), null, "Сила жизни — здоровье, на урон не влияет");
    assert.equal(bookText(gameBook(357)!), "Увеличивает максимальное количество здоровья персонажа на 6% и регенерацию здоровья персонажа на 15%.");
  });
  it("в расчёте: сила крита, пробивная, сила навыков — с условием только при отметке", () => {
    const s = buildDefaultState();
    selectClass(s, "mage");
    const crit = getCritDamageMultiplier(s);
    setBook(s, 148, 1);
    assert.equal(Math.round((getCritDamageMultiplier(s) - crit) * 100) / 100, 0.1);
    setBook(s, 150, 1);
    assert.equal(getEffectiveStats(s).penetrationPower, 3);
    setBook(s, 891, 1);
    assert.equal(getEffectiveStats(s).skillPower, 0);
    setBookCondition(s, 891, true);
    assert.equal(getEffectiveStats(s).skillPower, 5);
    setBook(s, 891, 0);
    assert.equal(s.bookConditions, undefined, "снятый учебник снимает и отметку условия");
  });
  it("«за каждые 10% пробивной способности» — Сокрушительная мощь", () => {
    const s = buildDefaultState();
    selectClass(s, "mage");
    s.stats.penetrationPower = 27;
    setBook(s, 150, 1); // 30% вместе с учебником
    setBook(s, 895, 1);
    assert.equal(getEffectiveStats(s).skillPower, 3);
  });
  it("активных — не больше 15, как в игре: лишний не берётся, уровень взятого меняется", () => {
    const s = buildDefaultState();
    const ids = GAME_BOOKS.slice(0, BOOK_SLOTS + 1).map((b) => b.id);
    for (const id of ids.slice(0, BOOK_SLOTS)) assert.equal(setBook(s, id, 1), true);
    assert.equal(setBook(s, ids[BOOK_SLOTS]!, 1), false);
    assert.equal(activeBookCount(s), BOOK_SLOTS);
    assert.equal(s.books?.[ids[BOOK_SLOTS]!], undefined);
    assert.equal(setBook(s, ids[0]!, 2), true);
    setBook(s, ids[1]!, 0);
    assert.equal(setBook(s, ids[BOOK_SLOTS]!, 1), true);
  });
});

describe("реликвии из игры", () => {
  it("урон навыка: Малая и Великая реликвии карающего умения", () => {
    assert.equal(relicById("relic_19665")!.damageBonusPercent, 6);
    assert.equal(relicById("relic_19523")!.damageBonusPercent, 12);
    assert.equal(getSkillRelicBonusPercent({ level: 1, relics: [{ id: "relic_19523", stacks: 1 }] }), 12);
  });
  it("«Объединённая атака»: 6–12% по числу членов группы", () => {
    assert.deepEqual(relicById("relic_23137")!.variableByGroupSize, { 1: 6, 2: 8, 3: 10, 4: 12 });
  });
  it("«Реликвия магической мощи»: % к магической силе — только при отмеченном срабатывании", () => {
    const relic = relicById("relic_19510")!;
    assert.equal(relic.powerBuff?.type, "magic");
    assert.ok(relic.powerBuff!.percent > 0);
    const s = buildDefaultState();
    selectClass(s, "mage");
    s.skillsConfig["mage_fireball"] = { level: 1, relics: [{ id: "relic_19510", stacks: 1 }] };
    const has = () => getPowerBreakdown(s, "magic").percentEntries.some((e) => e.label === relic.name);
    assert.equal(has(), false);
    s.skillsConfig["mage_fireball"]!.relics[0]!.active = true;
    assert.equal(has(), true);
  });
  it("к навыку — только подходящие по списку игры", () => {
    const fireball = relicsForSkill("mage_fireball").map((r) => r.gameId);
    assert.ok(fireball.includes(19665));
    assert.ok(!relicsForSkill("mage_blazing_ground").some((r) => r.gameId === 19665), "Пламенеющей земле карающее умение не подходит");
  });
});

describe("таланты, разбитые по рангам как в игре", () => {
  it("«Огненный шар +» веток: 3 ранга по 3%; старая сборка (уровень 1 = 9%) переводится в 3-й ранг", async () => {
    const { mergeWithDefaults, getSkillPowerScalingBonus } = await import("../src/index");
    const s = mergeWithDefaults({ classId: "mage", talents: { mage_fireball_plus_pyro_geo: 1 }, talentAffiliation: { mage: { branch: "pyromancy" } } });
    assert.deepEqual(s.talents, { mage_fireball_plus_pyro_geo_ranked: 3 });
    assert.equal(getSkillPowerScalingBonus("mage_fireball", s), 9);
    s.talents.mage_fireball_plus_pyro_geo_ranked = 1;
    assert.equal(getSkillPowerScalingBonus("mage_fireball", s), 3);
  });
});
