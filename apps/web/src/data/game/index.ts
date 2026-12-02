/*
 * Игровые данные из архива игры (tools/import-skills.mjs): деревья талантов всех классов, иконки навыков
 * и талантов калькулятора. Деревья (public/game-data/trees.json, ≈0.9 МБ) загружаются по запросу
 * (loadGameTrees / useGameTrees); до загрузки getGameData отдаёт класс без деревьев.
 * Привязка узлов к талантам калькулятора — пока только у Мага (mage-binding.ts), у остальных узлы отмечаются
 * для сборки (state.treePicks).
 */
import { useEffect, useState } from "react";
import classesJson from "./classes.json";
import { MAGE_BINDING } from "./mage-binding";

export interface GameNode {
  /** id таланта в игре */
  id: number;
  /** Строка окна игры (сверху вниз) */
  row: number;
  /** Столбец */
  col: number;
  /** id узлов-предков (достаточно любого) */
  pre: number[];
  /** Подветка, которую нужно выбрать (узел сразу под выбором ветки) */
  sub?: number[];
  name: string;
  /** Описание из игры с %1, %2… (числа — в values, см. nodeText) */
  description: string;
  /** Числа описания по рангам из записи персонажа (пакет 255): percent — доли, ranks — %1… × 10000 */
  values?: { percent: boolean[]; ranks: number[][] };
  icon: number | null;
  /** Максимальный ранг (в архиве нет — из записи персонажа, см. tools/data/talent-ranks.json) */
  max?: number;
  /** Рамка в окне игры: «звёздная» (усиление навыка) или узорная (крупный талант); нет — обычная */
  frame?: "skill" | "major";
}

/** Выбор подветки (ветки дерева класса) — узел окна игры */
export interface GameSubtree {
  id: number;
  row: number;
  col: number;
  pre: number[];
  name: string;
  icon: string | null;
}

export interface GameTree {
  id: number;
  name: string;
  kind: "class" | "almahad_guild" | "tritons" | "holiday" | string;
  nodes: GameNode[];
  subtrees?: GameSubtree[];
}

/** Ветка дерева класса или гильдия: выбирается одна, как в игре */
export interface TreeArea {
  slot: "branch" | "guild";
  /** id ветки/гильдии калькулятора (TALENT_BRANCH_IDS / TALENT_GUILD_IDS или branch_<подветка> у других классов) */
  id: string;
}

export interface TreeBinding {
  classTreeId: number;
  /** С этого ряда дерево класса делится на ветки по столбцам */
  branchStartRow: number;
  branches: { id: string; name: string; cols: number[]; subtree?: number; icon?: string | null }[];
  /** Деревья гильдий Альмахада */
  guildTrees: { treeId: number; guild: string; name: string }[];
  /** Дерево репутации Айвондила (Кладбище Кораблей) */
  shipGraveyardTreeId: number;
  /** Праздничные деревья (Срединная ночь, Миророждение, Весенний Король) */
  holidayTreeIds: number[];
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

interface ClassInfo {
  tree: number | null;
  skillIcons: Record<string, number>;
  talentIcons: Record<string, number>;
}
const CLASSES = classesJson as Record<string, ClassInfo>;

const SHIP_GRAVEYARD = 1;
const GUILD_TREES = [
  { treeId: 49, guild: "guild_adventurers", name: "Гильдия Авантюристов" },
  { treeId: 50, guild: "guild_assassins", name: "Гильдия Ассасинов" },
  { treeId: 52, guild: "guild_mages", name: "Гильдия Магов" },
];
const HOLIDAY_TREES = [41, 42, 45];

// ---------- Загрузка деревьев ----------

let TREES: Record<number, GameTree> | null = null;
let pending: Promise<void> | null = null;
const listeners = new Set<() => void>();

/** Деревья из уже прочитанного файла (тесты, импорт) */
export function setGameTrees(json: { trees: Record<string, GameTree> }): void {
  TREES = Object.fromEntries(Object.values(json.trees).map((t) => [t.id, t]));
  cache.clear();
  listeners.forEach((f) => f());
}

export function loadGameTrees(): Promise<void> {
  if (TREES) return Promise.resolve();
  pending ??= fetch(`${import.meta.env.BASE_URL}game-data/trees.json`)
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    })
    .then(setGameTrees)
    .catch((e) => {
      pending = null;
      throw e;
    });
  return pending;
}

/** Загружает деревья и перерисовывает компонент, когда они придут; ошибка — текстом */
export function useGameTrees(): { ready: boolean; error: string | null } {
  const [, tick] = useState(0);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const f = () => tick((x) => x + 1);
    listeners.add(f);
    loadGameTrees().catch((e: unknown) => setError(String(e)));
    return () => {
      listeners.delete(f);
    };
  }, []);
  return { ready: TREES != null, error };
}

// ---------- Данные класса ----------

/** Ветки дерева класса по подветкам игры: строка выбора + 1, по три столбца вокруг узла подветки */
function autoBinding(classTree: GameTree | undefined): TreeBinding {
  const subs = classTree?.subtrees ?? [];
  return {
    classTreeId: classTree?.id ?? -1,
    branchStartRow: subs.length ? Math.min(...subs.map((s) => s.row)) : Infinity,
    branches: subs.map((s) => ({ id: `branch_${s.id}`, name: s.name, cols: [s.col - 1, s.col, s.col + 1], subtree: s.id, icon: s.icon })),
    guildTrees: GUILD_TREES,
    shipGraveyardTreeId: SHIP_GRAVEYARD,
    holidayTreeIds: HOLIDAY_TREES,
    talents: {},
  };
}

const cache = new Map<string, ClassGameData>();

export function getGameData(classId: string | null): ClassGameData | null {
  const info = classId ? CLASSES[classId] : undefined;
  if (!classId || !info || info.tree == null) return null;
  const hit = cache.get(classId);
  if (hit) return hit;
  const ids = [info.tree, SHIP_GRAVEYARD, ...GUILD_TREES.map((g) => g.treeId), ...HOLIDAY_TREES];
  const trees = TREES ? ids.map((id) => TREES![id]).filter((t): t is GameTree => !!t) : [];
  const auto = autoBinding(trees[0]);
  const binding: TreeBinding =
    classId === "mage"
      ? {
          ...MAGE_BINDING,
          branches: MAGE_BINDING.branches.map((b, i) => ({ ...b, subtree: auto.branches[i]?.subtree, icon: auto.branches[i]?.icon })),
        }
      : auto;
  const data: ClassGameData = { classId, trees, skillIcons: info.skillIcons, talentIcons: info.talentIcons, binding };
  if (TREES) cache.set(classId, data);
  return data;
}

export const iconUrl = (iconId: number | string) => `${import.meta.env.BASE_URL}game-icons/${iconId}.png`;

export const nodeKey = (tree: GameTree, node: { id: number }) => `${tree.id}:${node.id}`;

/** Описание узла с числами ранга (ранг 0 — как у первого); где чисел нет — «X» */
export function nodeText(node: GameNode, rank: number): string {
  const at = node.values?.ranks[Math.min(Math.max(rank, 1), node.values.ranks.length) - 1];
  return node.description.replace(/%(\d+)/g, (_, n: string) => {
    const i = Number(n) - 1;
    if (!at) return "X";
    const v = (at[i] ?? 0) / 10000;
    return node.values!.percent[i] ? `${Math.round(v * 10000) / 100}%` : String(Math.round(v * 100) / 100);
  });
}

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
