/*
 * Логика игрового дерева талантов поверх состояния калькулятора.
 * Узел с привязкой меняет уровень таланта калькулятора, узел без привязки — отметку в state.treePicks.
 * Ветка дерева класса и гильдия Альмахада — по одной, как в игре: отметка узла другой ветки/гильдии
 * переключает её и снимает всё, что было отмечено в прежней.
 * Ранги узлов прежней ветки/гильдии при этом не теряются, а уходят в state.treeStash (как в игре: сохраняются, но не
 * действуют) и возвращаются, если выбрать её снова.
 * «Чарующие» узлы праздничных деревьев — это state.charms (как галочки на вкладке «Экипировка»).
 */
import { setCharm, setTalentAffiliation, setTalentLevel, setTreePick, setTreeStash, WS_TALENTS, type CalcState, type Talent } from "@wscalc/calc";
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
  const key = nodeKey(tree, node);
  const calcId = data.binding.talents[key];
  const talent = calcId ? talentById(state, calcId) : null;
  // Узел невыбранной ветки/гильдии показывает отложенный ранг (treeStash), а не уровень общего с другой веткой таланта
  const inactiveArea = area && currentArea(state, area.slot) !== area.id;
  const stashed = inactiveArea ? state.treeStash?.[key] || 0 : 0;
  if (talent) {
    return { rank: inactiveArea ? stashed : state.talents[talent.id] || 0, max: talent.maxLevel || 1, talent, area };
  }
  if (isCharmNode(tree, node)) return { rank: state.charms?.includes(node.id) ? 1 : 0, max: 1, talent: null, area };
  // Ранг из игры может быть выше, чем знает справочник сайта, — не обрезается
  const rank = inactiveArea ? stashed : state.treePicks?.[key] || 0;
  return { rank, max: Math.max(node.max ?? 1, rank), talent: null, area };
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
 * Выбор ветки/гильдии (null — никакой): ранги узлов прежней ветки/гильдии того же вида уходят в state.treeStash,
 * ранги новой возвращаются оттуда; выставляет talentAffiliation калькулятора.
 */
export function selectArea(state: CalcState, data: ClassGameData, slot: TreeArea["slot"], id: string | null): void {
  if (!state.classId) return;
  const prev = currentArea(state, slot);
  if (prev === id) return;

  const keep = new Set<string>();
  const drop = new Set<string>();
  const restore: [key: string, calcId: string | undefined, rank: number][] = [];
  const stash: [key: string, calcId: string | undefined, rank: number][] = [];
  for (const tree of data.trees) {
    for (const node of tree.nodes) {
      const a = areaOf(data, tree, node);
      if (!a || a.slot !== slot || isCharmNode(tree, node)) continue;
      const key = nodeKey(tree, node);
      const calcId = data.binding.talents[key];
      if (a.id === id) {
        if (calcId) keep.add(calcId);
        const rank = state.treeStash?.[key];
        if (rank) restore.push([key, calcId, rank]);
        setTreeStash(state, key, 0);
      } else if (a.id === prev) {
        const rank = calcId ? state.talents[calcId] || 0 : state.treePicks?.[key] || 0;
        if (calcId) drop.add(calcId);
        else setTreePick(state, key, 0);
        stash.push([key, calcId, rank]);
      }
    }
  }
  // Талант, который есть и в новой ветке (напр. «Силовая атака» ранг 4), сохраняет уровень
  for (const calcId of drop) if (!keep.has(calcId)) setTalentLevel(state, calcId, 0);
  // Уровень общего таланта остаётся в силе, откладывать его незачем
  for (const [key, calcId, rank] of stash) if (!calcId || !keep.has(calcId)) setTreeStash(state, key, rank);
  for (const [key, calcId, rank] of restore) {
    if (!calcId) setTreePick(state, key, rank);
    else if (!drop.has(calcId)) setTalentLevel(state, calcId, rank);
  }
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
    setTreeStash(state, nodeKey(tree, node), 0);
    const calcId = data.binding.talents[nodeKey(tree, node)];
    if (calcId) setTalentLevel(state, calcId, 0);
    else if (isCharmNode(tree, node)) setCharm(state, node.id, false);
    else setTreePick(state, nodeKey(tree, node), 0);
  }
}
