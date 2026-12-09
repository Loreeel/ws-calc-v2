/*
 * Параметры персонажа, которые сайт считает сам: экипировка (справочник предметов) и узлы деревьев талантов без
 * привязки к талантам калькулятора (state.treePicks). Итог для расчёта урона пишется в state.derivedStats
 * (@wscalc/calc params.ts), строки с источниками показывает вкладка «Параметры».
 */
import { useEffect } from "react";
import { derivedStatsOf, gearParamLines, setDerivedStats, treeNodeParamLines, type CalcState, type EquipmentIndex, type ParamLine } from "@wscalc/calc";
import { getGameData, useGameTrees } from "@/data/game";
import { useCalc } from "@/state/store";
import { useEquipment } from "../equipment/data";

export interface ExternalParams {
  lines: ParamLine[];
  /** Узлы, параметр которых понятен, а значение ранга неизвестно (нет чисел из записи персонажа) */
  unknown: string[];
}

/** Строки узлов деревьев без привязки; деревья должны быть загружены (loadGameTrees), иначе пусто */
export function treeParamLines(state: CalcState): ExternalParams {
  const out: ExternalParams = { lines: [], unknown: [] };
  const data = getGameData(state.classId);
  if (!data) return out;
  for (const [key, rank] of Object.entries(state.treePicks ?? {})) {
    if (!(rank > 0) || data.binding.talents[key]) continue;
    const [treeId, nodeId] = key.split(":").map(Number);
    const tree = data.trees.find((t) => t.id === treeId);
    const node = tree?.nodes.find((n) => n.id === nodeId);
    if (!tree || !node) continue;
    const label = `${node.name} (${rank} ранг), ${tree.name}`;
    const r = treeNodeParamLines(node.description, node.values, rank, label);
    out.lines.push(...r.lines);
    if (r.unknown) out.unknown.push(label);
  }
  return out;
}

/** Все внешние для ядра строки: экипировка (если справочник загружен) + деревья */
export function externalParamLines(state: CalcState, idx: EquipmentIndex | null): ExternalParams {
  const tree = treeParamLines(state);
  return { lines: [...(idx ? gearParamLines(state, idx) : []), ...tree.lines], unknown: tree.unknown };
}

/** Пересчитать state.derivedStats; true — изменились */
export function syncDerivedStats(state: CalcState, idx: EquipmentIndex | null): boolean {
  return setDerivedStats(state, derivedStatsOf(externalParamLines(state, idx).lines));
}

/**
 * Держит state.derivedStats в согласии с экипировкой и деревьями (после правок, загрузки сборки и переноса).
 * Пока справочник экипировки не загружен, ничего не пишет, чтобы не обнулить прибавки сохранённой сборки.
 */
export function useDerivedStatsSync(): void {
  const { idx } = useEquipment();
  const { ready } = useGameTrees();
  const gear = useCalc((x) => x.state.gear);
  const charms = useCalc((x) => x.state.charms);
  const picks = useCalc((x) => x.state.treePicks);
  const classId = useCalc((x) => x.state.classId);
  const mutate = useCalc((x) => x.mutate);
  useEffect(() => {
    if (!idx || !ready) return;
    const current = useCalc.getState().state;
    const next = derivedStatsOf(externalParamLines(current, idx).lines);
    if (!sameStats(current.derivedStats, next)) mutate((s) => void setDerivedStats(s, next));
  }, [idx, ready, gear, charms, picks, classId, mutate]);
}

function sameStats(a: Record<string, number> | undefined, b: Record<string, number>): boolean {
  const ka = Object.keys(a ?? {});
  const kb = Object.keys(b);
  return ka.length === kb.length && kb.every((k) => a?.[k] === b[k]);
}
