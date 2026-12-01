/*
 * Панель «Цель»: тип цели, защита (пока не участвует в формулах) и дебаффы на цели,
 * повышающие входящий урон от любого навыка. Перенесено из ws-calc/js/ui-target.js.
 */
import { getTargetDebuffDamageBonusPercent, WS_CLASSES, WS_TARGETS, type TargetStats } from "@wscalc/calc";
import { ChoiceRow, Field, NumberField, PixelCheckbox, SectionTitle, Stepper } from "@/components/form";
import { GameIcon } from "@/components/GameIcon";
import { getGameData } from "@/data/game";
import { useCalc, useCalcState } from "@/state/store";

const TARGET_STAT_FIELDS: { id: keyof TargetStats; label: string }[] = [
  { id: "physDef", label: "Physical Defense (ДФ физ.)" },
  { id: "magicDef", label: "Magic Defense (ДФ маг.)" },
  { id: "resilience", label: "Устойчивость, %" },
  { id: "flatReduction", label: "Прямой срез урона (резист)" },
];

export function TargetPanel() {
  const state = useCalcState();
  const setTargetId = useCalc((x) => x.setTargetId);
  const setTargetStat = useCalc((x) => x.setTargetStat);
  const setTargetDebuff = useCalc((x) => x.setTargetDebuff);

  const skills = WS_CLASSES.find((c) => c.id === state.classId)?.skills ?? [];
  const debuffSkills = skills.filter((s) => s.debuffDamageTakenByLevel);

  return (
    <div className="flex flex-col gap-4">
      <ChoiceRow label="Тип цели" size="xs" items={WS_TARGETS.map((t) => ({ id: t.id, label: t.name }))} value={state.targetId} onChange={setTargetId} />

      <section className="flex flex-col gap-2">
        <SectionTitle>Защита цели</SectionTitle>
        <div className="grid grid-cols-2 gap-3">
          {TARGET_STAT_FIELDS.map((f) => (
            <Field key={f.id} label={f.label}>
              {(id) => <NumberField id={id} value={state.targetStats[f.id] || 0} onChange={(v) => setTargetStat(f.id, v)} />}
            </Field>
          ))}
        </div>
      </section>

      {debuffSkills.length > 0 && (
        <section className="flex flex-col gap-2">
          <SectionTitle>Дебаффы на цели (доп. урон)</SectionTitle>
          <div className="surface px-2">
            {debuffSkills.map((skill) => {
              const cfg = state.targetDebuffs[skill.id] || { active: false, level: 1 };
              const levels = Object.keys(skill.debuffDamageTakenByLevel!).map(Number).sort((a, b) => a - b);
              const maxLevel = levels[levels.length - 1]!;
              // % именно этого дебаффа: считаем формулой с одним этим дебаффом
              const percent = getTargetDebuffDamageBonusPercent({ ...state, targetDebuffs: { [skill.id]: cfg } });
              return (
                <div key={skill.id} className="flex flex-wrap items-center gap-2 border-b py-2 last:border-0">
                  <PixelCheckbox aria-label={skill.name} checked={!!cfg.active} onChange={(active) => setTargetDebuff(skill.id, { active })} />
                  <GameIcon id={getGameData(state.classId)?.skillIcons[skill.id]} size={24} className="rounded-sm" />
                  <span className="flex-1 font-medium text-sm">{skill.name}</span>
                  <Stepper label={`${skill.name}: уровень`} value={cfg.level || 1} min={1} max={maxLevel} onChange={(level) => setTargetDebuff(skill.id, { level })} />
                  <span className="w-full text-xs text-primary sm:w-auto">
                    {cfg.active ? `+${Math.round(percent * 100) / 100}% урона по цели` : "неактивен"}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
