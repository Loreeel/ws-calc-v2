/*
 * Игровые данные из архива игры (деревья талантов, иконки) и их привязка к калькулятору.
 * JSON генерирует tools/import-pak-data.mjs; привязку узлов к талантам калькулятора ведём руками.
 */
import mageJson from "./mage.json";
import { MAGE_BINDING } from "./mage-binding";

export interface GameNode {
  /** id таланта в игре */
  id: number;
  row: number;
  col: number;
  /** id узлов-предков (достаточно любого) */
  pre: number[];
  name: string;
  /** Описание из игры; числа зависят от ранга и в архиве не найдены — заменены на X */
  description: string;
  icon: number | null;
}

export interface GameTree {
  id: number;
  name: string;
  kind: "class" | "almahad_guild" | "tritons" | string;
  nodes: GameNode[];
}

/** Ветка дерева класса или гильдия: выбирается одна, как в игре */
export interface TreeArea {
  slot: "branch" | "guild";
  /** id ветки/гильдии калькулятора (TALENT_BRANCH_IDS / TALENT_GUILD_IDS) */
  id: string;
}

export interface TreeBinding {
  classTreeId: number;
  /** С этого ряда дерево класса делится на ветки по столбцам */
  branchStartRow: number;
  branches: { id: string; name: string; cols: number[] }[];
  /** Деревья гильдий Альмахада */
  guildTrees: { treeId: number; guild: string; name: string }[];
  /** Дерево репутации Айвондила (Кладбище Кораблей) */
  shipGraveyardTreeId: number;
  /** "<treeId>:<id узла>" → id таланта калькулятора */
  talents: Record<string, string>;
}

export interface ClassGameData {
  classId: string;
  trees: GameTree[];
  /** id навыка калькулятора → id иконки */
  skillIcons: Record<string, number>;
  /** id таланта калькулятора → id иконки (найдено по названию; узел дерева в приоритете) */
  talentIcons: Record<string, number>;
  binding: TreeBinding;
}

const DATA: Record<string, ClassGameData> = {
  mage: { ...(mageJson as Omit<ClassGameData, "binding">), binding: MAGE_BINDING },
};

export const getGameData = (classId: string | null): ClassGameData | null => (classId && DATA[classId]) || null;

export const iconUrl = (iconId: number) => `${import.meta.env.BASE_URL}game-icons/${iconId}.png`;

export const nodeKey = (tree: GameTree, node: GameNode) => `${tree.id}:${node.id}`;

export function findTree(data: ClassGameData, treeId: number): GameTree {
  const tree = data.trees.find((t) => t.id === treeId);
  if (!tree) throw new Error(`Нет дерева ${treeId}`);
  return tree;
}

/** Иконка таланта калькулятора — по первому привязанному к нему узлу */
export function talentIcon(data: ClassGameData | null, talentId: string): number | null {
  if (!data) return null;
  for (const [key, id] of Object.entries(data.binding.talents)) {
    if (id !== talentId) continue;
    const [treeId, nodeId] = key.split(":").map(Number);
    const node = data.trees.find((t) => t.id === treeId)?.nodes.find((n) => n.id === nodeId);
    if (node?.icon != null) return node.icon;
  }
  return data.talentIcons[talentId] ?? null;
}

/** id талантов калькулятора, у которых есть узел в дереве игры */
export const boundTalentIds = (data: ClassGameData) => new Set(Object.values(data.binding.talents));

/** К какой ветке/гильдии относится узел (null — общая часть дерева) */
export function areaOf(data: ClassGameData, tree: GameTree, node: GameNode): TreeArea | null {
  const b = data.binding;
  if (tree.id === b.classTreeId && node.row >= b.branchStartRow) {
    const branch = b.branches.find((x) => x.cols.includes(node.col));
    return branch ? { slot: "branch", id: branch.id } : null;
  }
  const guild = b.guildTrees.find((g) => g.treeId === tree.id);
  return guild ? { slot: "guild", id: guild.guild } : null;
}
