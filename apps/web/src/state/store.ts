import { create } from "zustand";
import { immer } from "zustand/middleware/immer";
import * as calc from "@wscalc/calc";
import type { BuffInputs, CalcState, DamageGridCellState, DamageType, TargetDebuffState, TargetStats } from "@wscalc/calc";

/** Начальное состояние, как у старого сайта: первый союз → первая фракция → первый класс. */
function initialState(): CalcState {
  const s = calc.buildDefaultState();
  const union = calc.WS_UNIONS[0]!;
  const faction = calc.WS_FACTIONS.find((f) => f.union === union.id)!;
  const cls = calc.WS_CLASSES.find((c) => c.faction === faction.id)!;
  calc.selectClass(s, cls.id);
  return s;
}

interface Actions {
  selectClass: (classId: string) => void;
  setEnvMode: (mode: CalcState["envMode"]) => void;
  setStat: (id: string, value: number) => void;
  setTargetId: (id: string) => void;
  setTargetStat: (id: keyof TargetStats, value: number) => void;
  setEquipmentMode: (mode: CalcState["equipmentMode"]) => void;
  setEquipmentAggregate: (type: DamageType, patch: Partial<{ fixed: number; percent: number }>) => void;
  setDamageGridCell: (cellId: string, patch: Partial<DamageGridCellState>) => void;
  setTalentLevel: (talentId: string, level: number) => void;
  setTalentInput: (talentId: string, value: number) => void;
  setTalentAffiliation: (classId: string, slot: "branch" | "guild", value: string | null) => void;
  setBuffInput: <K extends keyof BuffInputs>(buffId: K, patch: Partial<BuffInputs[K]>) => void;
  setPet: (id: number | null) => void;
  setTargetDebuff: (skillId: string, patch: Partial<TargetDebuffState>) => void;
  setSkillLevel: (skillId: string, level: number) => void;
  addSkillRelic: (skillId: string, relicId: string) => void;
  removeSkillRelic: (skillId: string, relicId: string) => void;
  setSkillRelicGroupSize: (skillId: string, relicId: string, groupSize: number) => void;
  /** Несколько изменений одним шагом (напр. отметка узла дерева со сменой ветки), см. features/talent-tree/logic.ts */
  mutate: (recipe: (s: CalcState) => void) => void;
  /** Загрузка сохранённой сборки (старые сборки догружают недостающие поля из дефолтов) */
  restore: (snapshot: unknown) => void;
}

export type CalcStore = { state: CalcState } & Actions;

export const useCalc = create<CalcStore>()(
  immer((set) => {
    const mut = (fn: (s: CalcState) => void) => set((d) => void fn(d.state));
    return {
      state: initialState(),
      selectClass: (classId) => mut((s) => calc.selectClass(s, classId)),
      setEnvMode: (mode) => mut((s) => void (s.envMode = mode)),
      setStat: (id, value) => mut((s) => void (s.stats[id] = value)),
      setTargetId: (id) => mut((s) => void (s.targetId = id)),
      setTargetStat: (id, value) => mut((s) => void (s.targetStats[id] = value)),
      setEquipmentMode: (mode) =>
        mut((s) => {
          s.equipmentMode = mode;
          calc.normalizeForClass(s);
        }),
      setEquipmentAggregate: (type, patch) => mut((s) => calc.setEquipmentAggregate(s, type, patch)),
      setDamageGridCell: (cellId, patch) => mut((s) => calc.setDamageGridCell(s, cellId, patch)),
      setTalentLevel: (talentId, level) => mut((s) => calc.setTalentLevel(s, talentId, level)),
      setTalentInput: (talentId, value) => mut((s) => calc.setTalentInput(s, talentId, value)),
      setTalentAffiliation: (classId, slot, value) => mut((s) => calc.setTalentAffiliation(s, classId, slot, value)),
      setBuffInput: (buffId, patch) => mut((s) => calc.setBuffInput(s, buffId, patch)),
      setPet: (id) => mut((s) => calc.setPet(s, id)),
      setTargetDebuff: (skillId, patch) => mut((s) => calc.setTargetDebuff(s, skillId, patch)),
      setSkillLevel: (skillId, level) => mut((s) => calc.setSkillLevel(s, skillId, level)),
      addSkillRelic: (skillId, relicId) => mut((s) => calc.addSkillRelic(s, skillId, relicId)),
      removeSkillRelic: (skillId, relicId) => mut((s) => calc.removeSkillRelic(s, skillId, relicId)),
      setSkillRelicGroupSize: (skillId, relicId, groupSize) =>
        mut((s) => calc.setSkillRelicGroupSize(s, skillId, relicId, groupSize)),
      mutate: (recipe) => mut(recipe),
      restore: (snapshot) =>
        set((d) => {
          const s = calc.mergeWithDefaults(snapshot);
          calc.normalizeForClass(s);
          d.state = s;
        }),
    };
  }),
);

/** Текущее состояние сборки */
export const useCalcState = () => useCalc((x) => x.state);

/** Настройки навыка без побочных эффектов (старый сайт создавал запись при отрисовке) */
export function skillConfigOf(state: CalcState, skillId: string): calc.SkillConfig {
  return state.skillsConfig[skillId] ?? { level: 1, relics: [] };
}
