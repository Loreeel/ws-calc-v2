import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { buildDefaultState, selectClass } from "@wscalc/calc";
import { findTree, getGameData, nodeKey, setGameTrees } from "@/data/game";
import { currentArea, nodeState, resetTree, selectArea, setNodeRank } from "./logic";

// Деревья сайт загружает из public/game-data; в тестах — с диска
setGameTrees(JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "../../../public/game-data/trees.json"), "utf8")));
const data = getGameData("mage")!;
const classTree = findTree(data, 14);
const node = (tree: ReturnType<typeof findTree>, id: number) => tree.nodes.find((n) => n.id === id)!;

function mage() {
  const s = buildDefaultState();
  selectClass(s, "mage");
  return s;
}

describe("дерево талантов Мага", () => {
  it("все привязки указывают на существующие узлы и таланты калькулятора", () => {
    const s = mage();
    for (const [key, talentId] of Object.entries(data.binding.talents)) {
      const [treeId, nodeId] = key.split(":").map(Number);
      const tree = findTree(data, treeId!);
      const n = node(tree, nodeId!);
      assert.ok(n, `нет узла ${key}`);
      assert.equal(nodeState(s, data, tree, n).talent?.id, talentId, key);
    }
  });

  it("узел с привязкой меняет уровень таланта, без привязки — treePicks", () => {
    const s = mage();
    setNodeRank(s, data, classTree, node(classTree, 52), 3); // Силовая атака I
    assert.equal(s.talents.power_attack_rank1, 3);
    setNodeRank(s, data, classTree, node(classTree, 46), 1); // Точность I — без привязки
    assert.deepEqual(s.treePicks, { "14:46": 1 });
    resetTree(s, data, classTree);
    assert.deepEqual(s.talents, {});
    assert.equal(s.treePicks, undefined);
  });

  it("узел ветки выбирает ветку; узел другой ветки переключает её и снимает прежние отметки", () => {
    const s = mage();
    setNodeRank(s, data, classTree, node(classTree, 396), 1); // Магмовая глыба (пиро)
    setNodeRank(s, data, classTree, node(classTree, 806), 1); // Крит. урон II (пиро, без привязки)
    setNodeRank(s, data, classTree, node(classTree, 464), 2); // Силовая атака III (пиро) → ранг 4
    assert.equal(currentArea(s, "branch"), "pyromancy");

    setNodeRank(s, data, classTree, node(classTree, 399), 1); // Манипуляция пространством (тайная)
    assert.equal(currentArea(s, "branch"), "arcane_magic");
    assert.equal(s.talents.mage_magma_boulder, undefined);
    assert.equal(s.treePicks, undefined, "отметка пиро-узла без привязки снята");
    // «Силовая атака» ранг 4 есть и в новой ветке — уровень сохраняется
    assert.equal(s.talents.power_attack_rank4, 2);
    assert.equal(nodeState(s, data, classTree, node(classTree, 464)).rank, 0, "пиро-узел не показывает уровень");
    assert.equal(nodeState(s, data, classTree, node(classTree, 528)).rank, 2);
  });

  it("гильдия: узел дерева другой гильдии переключает её", () => {
    const s = mage();
    const mages = findTree(data, 52);
    const adventurers = findTree(data, 49);
    setNodeRank(s, data, mages, node(mages, 1137), 1); // Боевая фаланга
    assert.equal(currentArea(s, "guild"), "guild_mages");
    setNodeRank(s, data, adventurers, adventurers.nodes[0]!, 1);
    assert.equal(currentArea(s, "guild"), "guild_adventurers");
    assert.equal(s.talents.guild_of_mages_battle_phalanx, undefined);
    assert.deepEqual(s.treePicks, { [nodeKey(adventurers, adventurers.nodes[0]!)]: 1 });
    selectArea(s, data, "guild", null);
    assert.equal(currentArea(s, "guild"), null);
    assert.equal(s.treePicks, undefined);
  });
});
