import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { buildDefaultState, mergeWithDefaults, selectClass, setTreePick, WS_CLASSES, type CalcState } from "@wscalc/calc";
import { getGameData, setGameTrees } from "@/data/game";
import { skillPlusBonuses, skillPlusMeaning, skillPlusTargets } from "./skill-plus";

setGameTrees(JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "../../../public/game-data/trees.json"), "utf8")));

const make = (classId: string, picks: Record<string, number>): CalcState => {
  const s = buildDefaultState();
  selectClass(s, classId);
  for (const [k, v] of Object.entries(picks)) setTreePick(s, k, v);
  return s;
};

describe("узлы «Навык +»", () => {
  it("описание → к чему прибавляется", () => {
    const m = (d: string) => skillPlusMeaning(d);
    assert.deepEqual(m("Увеличивает силу навыка от магической силы персонажа на %1.")!.scaling, [{ n: 1, power: "magic" }]);
    assert.deepEqual(m("Увеличивает силу навыка от физической и магической силы персонажа на %1.")!.scaling, [{ n: 1 }]);
    assert.deepEqual(m("Увеличивает прирост силы периодического урона навыка от физического урона персонажа на %1.")!.scaling, [{ n: 1, power: "physical", delivery: "periodic" }]);
    assert.deepEqual(m('Увеличивает силу эффекта "Горение" от навыка от магической силы персонажа на %1.')!.scaling, [{ n: 1, power: "magic", part: "secondary" }]);
    assert.deepEqual(m('Увеличивает силу эффекта от навыка, увеличивающего параметр "Скорость атаки" у персонажа, на %1.')!.effects, [{ effect: "attackSpeed", n: 1 }]);
    assert.equal(m("Увеличивает силу лечения от навыка на %1."), null);
    assert.equal(m("Увеличивает время действия навыка на %1 сек."), null);
  });

  it("ранг узла → пункты навыка; узлы с привязкой не дублируются", () => {
    const s = make("mage", { "14:669": 1 });
    const { skills, used } = skillPlusBonuses(s);
    assert.deepEqual(used, ["14:669"]);
    assert.deepEqual(Object.values(skills), [{ scaling: [{ value: 7.5, power: "magic" }] }]);
    assert.deepEqual(skillPlusBonuses(make("mage", { "14:121": 1 })).used, []);
  });

  it("старые отметки «Яростное пламя +» переходят на узел, который стоит там теперь", () => {
    const s = buildDefaultState();
    selectClass(s, "mage");
    s.talents.mage_raging_flame_plus_pyro = 1;
    const loaded = mergeWithDefaults(JSON.parse(JSON.stringify(s)));
    assert.equal(loaded.talents.mage_raging_flame_plus_pyro, undefined);
    assert.equal(loaded.treePicks?.["14:669"], 1);
  });

  it("у каждого класса каждый «Навык +» навыка урона, говорящий о силе урона, распознан", () => {
    const missed: string[] = [];
    for (const c of WS_CLASSES) {
      const data = getGameData(c.id)!;
      for (const tree of data.trees) {
        for (const node of tree.nodes) {
          if (!/ \+$/.test(node.name) || data.binding.talents[`${tree.id}:${node.id}`]) continue;
          if (!skillPlusTargets(c.id, node.name).skills.length) continue;
          const d = node.description.replace(/\s+/g, " ");
          if (/(прирост силы|силу) (навыка|урона навыка|(мгновенного|периодического) урона навыка) от/.test(d) && !skillPlusMeaning(d)?.scaling.length) {
            missed.push(`${c.id} ${tree.id}:${node.id} ${node.name}: ${d}`);
          }
        }
      }
    }
    assert.deepEqual(missed, []);
  });
});
