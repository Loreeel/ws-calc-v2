import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { buildDefaultState, selectClass, WS_TALENTS } from "@wscalc/calc";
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

  it("ранги прежней ветки откладываются и возвращаются при её повторном выборе", () => {
    const s = mage();
    setNodeRank(s, data, classTree, node(classTree, 396), 1); // Магмовая глыба (пиро)
    setNodeRank(s, data, classTree, node(classTree, 806), 1); // Крит. урон II (пиро, без привязки)
    setNodeRank(s, data, classTree, node(classTree, 464), 2); // общая «Силовая атака» ранг 4
    setNodeRank(s, data, classTree, node(classTree, 399), 1); // тайная ветка
    assert.deepEqual(s.treeStash, { "14:396": 1, "14:806": 1 }, "общий талант не откладывается");
    assert.equal(nodeState(s, data, classTree, node(classTree, 396)).rank, 1, "отложенный ранг виден");
    assert.equal(s.talents.mage_magma_boulder, undefined, "но не действует");

    selectArea(s, data, "branch", "pyromancy");
    assert.equal(s.talents.mage_magma_boulder, 1);
    assert.deepEqual(s.treePicks, { "14:806": 1 });
    assert.equal(s.talents.power_attack_rank4, 2);
    assert.deepEqual(s.treeStash, { "14:399": 1 }, "теперь отложена тайная ветка");

    resetTree(s, data, classTree);
    assert.equal(s.treeStash, undefined);
  });

  it("ранг без привязки выше известного сайту максимума не обрезается", () => {
    const s = mage();
    const n = node(classTree, 46);
    setNodeRank(s, data, classTree, n, (n.max ?? 1) + 2);
    assert.deepEqual(nodeState(s, data, classTree, n), { rank: (n.max ?? 1) + 2, max: (n.max ?? 1) + 2, talent: null, area: null });
  });

  it("гильдия: узел дерева другой гильдии переключает её", () => {
    const s = mage();
    const mages = findTree(data, 52);
    const adventurers = findTree(data, 49);
    setNodeRank(s, data, mages, node(mages, 1137), 1); // Боевая фаланга
    assert.equal(currentArea(s, "guild"), "guild_mages");
    setNodeRank(s, data, adventurers, adventurers.nodes[0]!, 1);
    assert.equal(currentArea(s, "guild"), "guild_adventurers");
    assert.equal(s.talents.guild_of_mages_battle_phalanx_ranked, undefined);
    assert.deepEqual(s.treePicks, { [nodeKey(adventurers, adventurers.nodes[0]!)]: 1 });
    selectArea(s, data, "guild", null);
    assert.equal(currentArea(s, "guild"), null);
    assert.equal(s.treePicks, undefined);
  });
});

describe("дерево талантов Искателя", () => {
  const sd = getGameData("seeker")!;
  const tree = findTree(sd, 21);
  const seeker = () => {
    const s = buildDefaultState();
    selectClass(s, "seeker");
    s.talents = {};
    return s;
  };

  it("общие и свои узлы привязаны к существующим талантам; ветки — по подветкам игры", () => {
    const s = seeker();
    assert.deepEqual(sd.binding.branches.map((b) => [b.id, b.name, b.cols]), [
      ["seeker_steel_whirlwind", "Стальной смерч", [0, 1, 2]],
      ["seeker_ruthlessness", "Беспощадность", [3, 4, 5]],
      ["seeker_righteous_fury", "Праведная ярость", [6, 7, 8]],
    ]);
    for (const [key, talentId] of Object.entries(sd.binding.talents)) {
      const [treeId, nodeId] = key.split(":").map(Number);
      const t = findTree(sd, treeId!);
      const n = node(t, nodeId!);
      assert.ok(n, `нет узла ${key}`);
      assert.equal(nodeState(s, sd, t, n).talent?.id, talentId, key);
    }
    assert.equal(sd.binding.talents["21:53"], "moment_of_power");
    assert.equal(sd.binding.talents["21:528"], "power_attack_rank4");
  });

  it("узел ветки выбирает ветку и ставит уровень таланта; смена ветки его снимает", () => {
    const s = seeker();
    setNodeRank(s, sd, tree, node(tree, 667), 3); // Праведная ярость: Рассекание +
    assert.equal(currentArea(s, "branch"), "seeker_righteous_fury");
    assert.equal(s.talents.seeker_slash_plus_righteous_fury, 3);
    setNodeRank(s, sd, tree, node(tree, 660), 1); // Беспощадность: Ожесточение +
    assert.equal(currentArea(s, "branch"), "seeker_ruthlessness");
    assert.equal(s.talents.seeker_slash_plus_righteous_fury, undefined);
    assert.equal(s.treePicks?.["21:660"], 1);
    assert.equal(nodeKey(tree, node(tree, 660)), "21:660");
  });
});

describe("привязки деревьев классов", () => {
  for (const [classId, treeId, count] of [
    ["paladin", 17, 4], ["priest", 26, 6], ["templar", 13, 4],
    ["blade_dancer", 22, 4], ["ranger", 23, 2], ["druid", 27, 4], ["warden", 18, 3], ["beastmaster", 39, 2],
    // Легион: ключевые таланты веток, «Навык +» считает skill-plus.ts
    ["barbarian", 19, 1], ["rogue", 15, 2], ["shaman", 28, 1], ["hunter", 24, 0], ["chieftain", 12, 4],
    ["death_knight", 20, 2], ["necromancer", 29, 3], ["warlock", 25, 2], ["charmer", 31, 3], ["reaper", 40, 1],
  ] as const) {
    it(`${classId}: привязки указывают на существующие узлы и таланты калькулятора`, () => {
      const d = getGameData(classId)!;
      const s = buildDefaultState();
      selectClass(s, classId);
      const own = Object.keys(d.binding.talents).filter((k) => k.startsWith(`${treeId}:`) && !/^\d+:(45|140|141|142|157|159|161|163|52|150|463|464|528|535|51|53|478|479|480|481)$/.test(k));
      assert.equal(own.length, count);
      for (const [key, talentId] of Object.entries(d.binding.talents)) {
        const [t, n] = key.split(":").map(Number);
        const tree = findTree(d, t!);
        assert.ok(node(tree, n!), `нет узла ${key}`);
        assert.equal(nodeState(s, d, tree, node(tree, n!)).talent?.id, talentId, key);
      }
    });
  }
});

describe("ячейки гильдий Альмахада (talents_by_class.csd)", () => {
  it("в дерево гильдии подставляются таланты класса, требования через ячейки — их id", () => {
    const d = getGameData("druid")!;
    const adventurers = findTree(d, 49);
    assert.equal(node(adventurers, 1088)?.name, "Молния +");
    assert.equal(d.binding.talents["49:1088"], "druid_lightning_plus_almahada_guild");
    assert.ok(!adventurers.nodes.some((n) => n.pre.some((x) => x < 0)));
    // у Мага в той же ячейке — свой талант
    assert.equal(node(findTree(getGameData("mage")!, 49), 1027)?.name, "Огненный шар +");
    assert.equal(node(adventurers, 1027), undefined);
  });

  it("таланты калькулятора «Гильдия …» стоят в деревьях гильдий", () => {
    for (const classId of ["mage", "priest", "seeker", "ranger", "druid", "warden"]) {
      const d = getGameData(classId)!;
      const bound = new Set(Object.values(d.binding.talents));
      const s = buildDefaultState();
      selectClass(s, classId);
      const guild = (WS_TALENTS[classId] ?? []).filter((t) => /^Гильдия (Авантюристов|Ассасинов|Магов|Альмахада)?:? /.test(t.name) && /\+$/.test(t.name));
      for (const t of guild) assert.ok(bound.has(t.id), `${classId}: ${t.name}`);
    }
  });
});
