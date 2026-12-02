/*
 * Логика игрового дерева талантов поверх состояния калькулятора.
 * Узел с привязкой меняет уровень таланта калькулятора, узел без привязки — отметку в state.treePicks.
 * Ветка дерева класса и гильдия Альмахада — по одной, как в игре: отметка узла другой ветки/гильдии
 * переключает её и снимает всё, что было отмечено в прежней.
 * «Чарующие» узлы праздничных деревьев — это state.charms (как галочки на вкладке «Экипировка»).
 */
import { setCharm, setTalentAffiliation, setTalentLevel, setTreePick, WS_TALENTS, type CalcState, type Talent } from "@wscalc/calc";
import { areaOf, nodeKey, type ClassGameData, type GameNode, type GameTree, type TreeArea } from "@/data/game";

export interface NodeState {
  rank: number;
  max: number;
  /** Талант калькулятора, если узел влияет на расчёт */
  talent: Talent | null;
  area: TreeArea | null;
}

/** «Чарующий …» праздничного дерева: чары в своём месте на уровень выше (state.charms) */
export const isCharmNode = (tree: GameTree, node: GameNode) =>
  tree.kind === "holiday" && node.description.startsWith("Увеличивает бонус от зачарования");

const talentById = (state: CalcState, id: string) => (state.classId && WS_TALENTS[state.classId]?.find((t) => t.id === id)) || null;

export const currentArea = (state: CalcState, slot: TreeArea["slot"]) =>
  (state.classId && state.talentAffiliation[state.classId]?.[slot]) || null;

export function nodeState(state: CalcState, data: ClassGameData, tree: GameTree, node: GameNode): NodeState {
  const area = areaOf(data, tree, node);
  const calcId = data.binding.talents[nodeKey(tree, node)];
  const talent = calcId ? talentById(state, calcId) : null;
  // Узел невыбранной ветки/гильдии не показывает уровень общего с другой веткой таланта
  const inactiveArea = area && currentArea(state, area.slot) !== area.id;
  if (talent) {
    return { rank: inactiveArea ? 0 : state.talents[talent.id] || 0, max: talent.maxLevel || 1, talent, area };
  }
  if (isCharmNode(tree, node)) return { rank: state.charms?.includes(node.id) ? 1 : 0, max: 1, talent: null, area };
  return { rank: state.treePicks?.[nodeKey(tree, node)] || 0, max: node.max ?? 1, talent: null, area };
}

/** Доступен ли узел по связям дерева: без предков или отмечен хотя бы один предок */
export function isReachable(state: CalcState, data: ClassGameData, tree: GameTree, node: GameNode): boolean {
  if (node.pre.length === 0) return true;
  return node.pre.some((id) => {
    const parent = tree.nodes.find((n) => n.id === id);
    return parent ? nodeState(state, data, tree, parent).rank > 0 : false;
  });
}

/**
 * Выбор ветки/гильдии (null — никакой): снимает отметки всех узлов прочих веток/гильдий того же вида
 * и выставляет talentAffiliation калькулятора.
 */
export function selectArea(state: CalcState, data: ClassGameData, slot: TreeArea["slot"], id: string | null): void {
  if (!state.classId || currentArea(state, slot) === id) return;

  const keep = new Set<string>();
  const drop = new Set<string>();
  for (const tree of data.trees) {
    for (const node of tree.nodes) {
      const a = areaOf(data, tree, node);
      if (!a || a.slot !== slot) continue;
      const calcId = data.binding.talents[nodeKey(tree, node)];
      if (a.id === id) {
        if (calcId) keep.add(calcId);
      } else if (calcId) {
        drop.add(calcId);
      } else {
        setTreePick(state, nodeKey(tree, node), 0);
      }
    }
  }
  // Талант, который есть и в новой ветке (напр. «Силовая атака» ранг 4), сохраняет уровень
  for (const calcId of drop) if (!keep.has(calcId)) setTalentLevel(state, calcId, 0);
  setTalentAffiliation(state, state.classId, slot, id);
}

export function setNodeRank(state: CalcState, data: ClassGameData, tree: GameTree, node: GameNode, rank: number): void {
  const area = areaOf(data, tree, node);
  if (rank > 0 && area) selectArea(state, data, area.slot, area.id);
  const calcId = data.binding.talents[nodeKey(tree, node)];
  if (calcId) setTalentLevel(state, calcId, rank);
  else if (isCharmNode(tree, node)) setCharm(state, node.id, rank > 0);
  else setTreePick(state, nodeKey(tree, node), rank);
}

/** Сбросить все отметки дерева (уровни привязанных талантов и отметки без привязки) */
export function resetTree(state: CalcState, data: ClassGameData, tree: GameTree): void {
  for (const node of tree.nodes) {
    const calcId = data.binding.talents[nodeKey(tree, node)];
    if (calcId) setTalentLevel(state, calcId, 0);
    else if (isCharmNode(tree, node)) setCharm(state, node.id, false);
    else setTreePick(state, nodeKey(tree, node), 0);
  }
}
