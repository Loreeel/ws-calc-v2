/** Справочник навыков (public/game-data/skills.json): полнота данных и подстановка чисел */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { WS_CLASSES } from "@wscalc/calc";
import { hasGap, problems, search, series, skillParts, type Guide } from "./data";

const publicDir = path.resolve(import.meta.dirname, "../../../public");
const guide = JSON.parse(fs.readFileSync(path.join(publicDir, "game-data/skills.json"), "utf8")) as Guide;
const skill = (classId: string, name: string) => guide[classId]!.skills.find((s) => s.name === name)!;
const text = (classId: string, name: string, level: number) => skillParts(skill(classId, name), level).map((p) => p.text).join("");

describe("справочник навыков", () => {
  it("есть все классы калькулятора: 5 базовых навыков, 9 экспертных, один ультимативный", () => {
    assert.deepEqual(Object.keys(guide).sort(), WS_CLASSES.map((c) => c.id).sort());
    for (const [id, { skills }] of Object.entries(guide)) {
      assert.equal(skills.filter((s) => s.expert).length, 9, id);
      assert.equal(skills.filter((s) => !s.expert).length, id === "reaper" ? 6 : 5, id); // у Жнеца ещё «Ненависть»
      assert.equal(skills.filter((s) => s.ultimate).length, 1, id);
    }
  });

  it("у навыков известны все числа, у каждой иконки есть файл", () => {
    for (const cls of Object.values(guide)) {
      for (const s of cls.skills) {
        assert.ok(!skillParts(s, 0).some((p) => p.kind === "unknown"), s.name);
        for (const a of Object.values(s.args)) {
          assert.equal(a.values.length, s.levels, s.name);
          if (a.pvp) assert.equal(a.pvp.length, s.levels, s.name);
        }
      }
      for (const x of [...cls.skills, ...cls.common, ...cls.skills.flatMap((s) => s.talents)]) {
        assert.ok(fs.existsSync(path.join(publicDir, `game-icons/${x.icon}.png`)), `${x.name}: иконка ${x.icon}`);
      }
    }
  });

  it("числа подставляются по уровню; уровень выше последнего — последний", () => {
    assert.equal(series([130, 140.5], 0, true), "130 / 140,5%");
    assert.equal(series([6, 6, 6], 0), "6");
    assert.equal(series([20, 25, 30, 35], 5), "35");
    assert.match(text("mage", "Огненный шар", 5), /130 ед\. и 170% \(по игрокам 153%\) от магической силы/);
    // %1 не должен задевать %10
    assert.ok(!text("death_knight", "Нити тьмы", 0).includes("%1"));
  });

  it("таланты связаны с навыками, пробелы и поиск находят их", () => {
    assert.ok(skill("mage", "Огненный шар").talents.some((t) => t.name === "Пироманьяк"));
    assert.ok(skill("paladin", "Ошеломительный удар").talents.some((t) => t.name === "Отталкивающий удар +"));
    assert.ok(problems(guide).every((h) => (h.talent ? hasGap(h.talent) : h.skill.note)));
    const hits = search(guide, "огненный");
    assert.equal(hits[0]!.skill.name, "Огненный шар");
    assert.ok(hits.some((h) => h.talent));
  });
});
