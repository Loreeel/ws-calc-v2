/*
 * Перенос персонажа из ddmeter на сайт: ядро (@wscalc/calc applyCharacter) + узлы игровых деревьев талантов,
 * которые есть только у сайта (src/data/game; деревья должны быть загружены — loadGameTrees).
 * Ранги узлов невыбранных веток (ti) уходят в state.treeStash, параметры экипировки и деревьев — в derivedStats.
 */
import { applyCharacter, setTreeStash, type CalcState, type CharacterTransfer, type EquipmentIndex, type TransferReport } from "@wscalc/calc";
import { areaOf, getGameData, nodeKey } from "@/data/game";
import { syncDerivedStats } from "../params/derived";
import { currentArea, nodeState, setNodeRank } from "../talent-tree/logic";

export interface FullReport extends TransferReport {
  /** Узлов дерева перенесено / всего взятых талантов в коде */
  talents: number;
  talentsTotal: number;
  /** Отложенных рангов невыбранных веток */
  stashed: number;
}

export function applyTransfer(state: CalcState, t: CharacterTransfer, idx: EquipmentIndex): FullReport {
  const report = applyCharacter(state, t, idx);
  const nodes = t.t.filter(([, , rank]) => rank > 0);
  const full: FullReport = { ...report, talents: 0, talentsTotal: nodes.length, stashed: 0 };
  const data = getGameData(state.classId);
  if (!data) {
    if (nodes.length && report.classId) full.notes.push("Деревьев талантов этого класса на сайте пока нет — таланты не перенесены.");
    syncDerivedStats(state, idx);
    return full;
  }
  const find = (treeId: number, id: number) => {
    const tree = data.trees.find((x) => x.id === treeId);
    const node = tree?.nodes.find((n) => n.id === id);
    return tree && node ? { tree, node } : null;
  };
  for (const [treeId, talent, rank] of nodes) {
    const hit = find(treeId, talent);
    if (!hit) continue;
    // Таланту калькулятора — не выше его уровней; узлу без привязки — ранг из игры как есть
    const st = nodeState(state, data, hit.tree, hit.node);
    setNodeRank(state, data, hit.tree, hit.node, st.talent ? Math.min(rank, st.max) : rank);
    full.talents++;
  }
  // После выбора веток: ранги узлов прочих веток/гильдий
  for (const [treeId, talent, rank] of t.ti ?? []) {
    const hit = find(treeId, talent);
    const area = hit && areaOf(data, hit.tree, hit.node);
    if (!hit || !area || !(rank > 0) || currentArea(state, area.slot) === area.id) continue;
    setTreeStash(state, nodeKey(hit.tree, hit.node), rank);
    full.stashed++;
  }
  syncDerivedStats(state, idx);
  return full;
}
