/*
 * Перенос персонажа из ddmeter на сайт: ядро (@wscalc/calc applyCharacter) + узлы игровых деревьев талантов,
 * которые есть только у сайта (src/data/game; деревья должны быть загружены — loadGameTrees).
 */
import { applyCharacter, type CalcState, type CharacterTransfer, type EquipmentIndex, type TransferReport } from "@wscalc/calc";
import { getGameData } from "@/data/game";
import { nodeState, setNodeRank } from "../talent-tree/logic";

export interface FullReport extends TransferReport {
  /** Узлов дерева перенесено / всего взятых талантов в коде */
  talents: number;
  talentsTotal: number;
}

export function applyTransfer(state: CalcState, t: CharacterTransfer, idx: EquipmentIndex): FullReport {
  const report = applyCharacter(state, t, idx);
  const nodes = t.t.filter(([, , rank]) => rank > 0);
  const full: FullReport = { ...report, talents: 0, talentsTotal: nodes.length };
  const data = getGameData(state.classId);
  if (!data) {
    if (nodes.length && report.classId) full.notes.push("Деревьев талантов этого класса на сайте пока нет — таланты не перенесены.");
    return full;
  }
  for (const [treeId, talent, rank] of nodes) {
    const tree = data.trees.find((x) => x.id === treeId);
    const node = tree?.nodes.find((n) => n.id === talent);
    if (!tree || !node) continue;
    setNodeRank(state, data, tree, node, Math.min(rank, nodeState(state, data, tree, node).max));
    full.talents++;
  }
  return full;
}
