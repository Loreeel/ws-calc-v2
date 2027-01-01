/*
 * Настройки и результат оптимизатора. Живут отдельно от сборки (CalcState): формат сохранённых сборок не меняется,
 * а настройки и результат не пропадают при переходе на другую вкладку.
 */
import { create } from "zustand";
import {
  applyLevels, DEFAULT_FIGHT, DEFAULT_SQUAD, levelsOf, manualLevelSkills, normalizeSquad, setGearPick, spentPoints,
  type BuildVariant, type CalcState, type EquipmentIndex, type FightOptions, type SearchProgress, type SearchResult, type SkillLevels,
} from "@wscalc/calc";
import { treeParamLines } from "../params/derived";
import type { WorkerReply, WorkerRequest } from "./worker";

export interface OptimizerStore {
  fight: FightOptions;
  keepWeapon: boolean;
  greatCrystals: boolean;
  /** Подбирать прокачку */
  trainSkills: boolean;
  /** Очков навыков; null — столько, сколько вложено в сборке */
  points: number | null;
  lockedSkills: number[];
  lockedSlots: number[];
  excluded: number[];
  /** Уровни навыков, которых нет в сборке (manualLevelSkills) */
  levels: SkillLevels;
  progress: SearchProgress | null;
  error: string | null;
  result: SearchResult | null;
  /** Сборка, для которой посчитан результат */
  computedFor: CalcState | null;
  set: (patch: Partial<OptimizerStore>) => void;
  start: (state: CalcState, idx: EquipmentIndex) => void;
  stop: () => void;
}

let worker: Worker | null = null;
const toggle = (list: number[], id: number) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
export const toggled = toggle;

/** Отряд запоминается между посещениями, отдельно от сборок */
const SQUAD_KEY = "ws_calc_squad";
function loadSquad() {
  try {
    return normalizeSquad(JSON.parse(localStorage.getItem(SQUAD_KEY) ?? "null"));
  } catch {
    return DEFAULT_SQUAD;
  }
}

export const useOptimizer = create<OptimizerStore>()((set, get) => ({
  fight: { ...DEFAULT_FIGHT, boss: "raid34", squad: loadSquad() },
  keepWeapon: true,
  greatCrystals: false,
  trainSkills: true,
  points: null,
  lockedSkills: [],
  lockedSlots: [],
  excluded: [],
  levels: {},
  progress: null,
  error: null,
  result: null,
  computedFor: null,
  set: (patch) => {
    if (patch.fight && patch.fight.squad !== get().fight.squad) {
      try {
        localStorage.setItem(SQUAD_KEY, JSON.stringify(patch.fight.squad));
      } catch {
        /* хранилище недоступно: отряд живёт до закрытия страницы */
      }
    }
    set(patch);
  },
  start: (state, idx) => {
    get().stop();
    const o = get();
    worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
    set({ progress: { stage: "Запуск", done: 0, total: 1 }, error: null, result: null, computedFor: state });
    worker.onmessage = ({ data }: MessageEvent<WorkerReply>) => {
      if ("progress" in data) return set({ progress: data.progress });
      get().stop();
      set("result" in data ? { result: data.result } : { error: data.error });
    };
    worker.onerror = (e) => {
      get().stop();
      set({ error: e.message || "не удалось запустить расчёт" });
    };
    const request: WorkerRequest = {
      state,
      treeLines: treeParamLines(state).lines,
      data: idx.data,
      options: {
        fight: { ...o.fight, squad: normalizeSquad(o.fight.squad, state.classId) },
        keepWeapon: o.keepWeapon,
        greatCrystals: o.greatCrystals,
        lockedSlots: o.lockedSlots,
        excluded: o.excluded,
        levels: o.levels,
        points: o.trainSkills ? { points: o.points ?? spentPoints(levelsOf(state, o.levels)), locked: o.lockedSkills } : null,
      },
    };
    worker.postMessage(request);
  },
  stop: () => {
    worker?.terminate();
    worker = null;
    set({ progress: null });
  },
}));

/** Перенести вариант в сборку: предметы изменённых ячеек и уровни навыков */
export function applyVariant(state: CalcState, v: BuildVariant, idx: EquipmentIndex): void {
  // Сначала правая рука: двуручное оружие снимает предмет с левой
  for (const slot of [...v.changed].sort((a, b) => Number(b === 2) - Number(a === 2))) setGearPick(state, slot, v.gear[slot] ?? null, idx);
  applyLevels(state, v.levels);
}

/** Уровни варианта для навыков, которых нет в сборке */
export function manualLevels(classId: string | null, levels: SkillLevels): SkillLevels {
  return Object.fromEntries(manualLevelSkills(classId).map((s) => [s.game, levels[s.game] ?? 1]));
}
