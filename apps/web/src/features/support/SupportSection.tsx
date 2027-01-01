/*
 * «Лечение и щиты» в блоке «Итог»: навыки класса, которые лечат или поглощают урон (@wscalc/calc support.ts).
 * Формулы — по описаниям навыков игры, с записями боя не сверены (см. support.ts).
 */
import { useMemo } from "react";
import {
  characterParamLines,
  characterParams,
  getSupportBreakdown,
  setSupportInput,
  supportSkillsFor,
  type CalcState,
  type EffectiveStats,
  type SupportInputs,
  type SupportSkill,
} from "@wscalc/calc";
import { Field, FormulaTooltip, Hint, NumberField, SectionTitle } from "@/components/form";
import { formulaTooltip, round2 } from "@/lib/tooltips";
import { skillConfigOf, useCalc } from "@/state/store";
import { useEquipment } from "../equipment/data";
import { externalParamLines } from "../params/derived";
import { supportExtras } from "./extras";

function SupportCard({ skill, state, eff, inputs }: { skill: SupportSkill; state: CalcState; eff: EffectiveStats; inputs: SupportInputs }) {
  const setSkillLevel = useCalc((x) => x.setSkillLevel);
  const cfg = skillConfigOf(state, skill.id);
  const extras = supportExtras(state, skill);
  const parts = getSupportBreakdown(skill, eff, cfg, inputs, extras);
  const kinds = new Set(skill.parts.map((p) => p.kind));

  return (
    <div className="surface flex flex-col gap-1.5 p-2" data-support={skill.id}>
      <div className="flex items-start justify-between gap-2">
        <span className="min-w-0 font-medium text-sm leading-tight">
          {skill.name}
          <span className="ml-1.5 text-xs font-normal text-muted-foreground">{[...kinds].map((k) => (k === "heal" ? "лечение" : "щит")).join(", ")}</span>
        </span>
        <label className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
          Ур.
          <NumberField
            className="h-8 w-14"
            aria-label={`${skill.name}: уровень`}
            min={1}
            max={skill.maxLevel}
            value={cfg.level}
            onChange={(v) => setSkillLevel(skill.id, Math.min(Math.max(v || 1, 1), skill.maxLevel))}
          />
        </label>
      </div>
      {parts.map((r) => {
        const extra = [
          r.crit != null ? `крит ${Math.round(r.crit)}` : null,
          r.ticks ? `за ${r.ticks} тик. ${Math.round(r.total!)}` : null,
        ].filter(Boolean);
        const tip = formulaTooltip(r.lines, r.value) + (r.crit != null ? `\nКрит (× ${r.part.crit} + сила крит. лечения): ${round2(r.crit)}` : "");
        return (
          <div key={r.part.label} className="flex flex-wrap items-baseline justify-between gap-x-2 text-xs">
            <span className="text-muted-foreground">{r.part.label}:</span>
            <span className="flex items-baseline gap-2 tabular-nums">
              <FormulaTooltip text={tip}>
                <span tabIndex={0} className="cursor-help text-base font-bold text-primary">
                  {Math.round(r.value)}
                </span>
              </FormulaTooltip>
              {extra.length > 0 && <span className="text-rarity-legendary">{extra.join(" · ")}</span>}
            </span>
          </div>
        );
      })}
      {skill.note && <div className="text-xs text-muted-foreground">{skill.note}</div>}
      {extras.unknown && extras.unknown.length > 0 && (
        <div className="text-xs text-muted-foreground italic">Не учтено (чисел ранга нет в справочнике): {extras.unknown.join(", ")}</div>
      )}
    </div>
  );
}

export function SupportSection({ state, eff }: { state: CalcState; eff: EffectiveStats }) {
  const mutate = useCalc((x) => x.mutate);
  const { idx } = useEquipment();
  const skills = supportSkillsFor(state.classId);
  const needHp = skills.some((s) => s.parts.some((p) => p.percentMaxHp || p.percentMissingHp));
  const needMissing = skills.some((s) => s.parts.some((p) => p.missingHpBonus || p.percentMissingHp));
  const hasHeal = skills.some((s) => s.parts.some((p) => p.kind === "heal"));
  // Здоровье по умолчанию — из «Параметров» (без базы класса и уровня), пока не введено своё
  const paramsHp = useMemo(() => {
    if (!needHp) return 0;
    const ext = externalParamLines(state, idx);
    return Math.round(characterParams(characterParamLines(state, ext.lines)).find((t) => t.def.id === "hp")?.value ?? 0);
  }, [needHp, state, idx]);
  if (!skills.length) return null;
  const inputs: SupportInputs = { ...state.support, ...(needHp && !state.support?.maxHp ? { maxHp: paramsHp } : {}) };
  const set = (key: keyof SupportInputs) => (v: number) => mutate((s) => setSupportInput(s, key, v));

  return (
    <section className="flex flex-col gap-2">
      <SectionTitle>Лечение и щиты</SectionTitle>
      <Hint>По описаниям навыков игры, с записями боя не сверено. «Сила навыков» к лечению не прибавляется.</Hint>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-2">
        {hasHeal && (
          <>
            <Field label="Сила лечения, %" hint="«Увеличивает силу лечения от навыков персонажа»: таланты, бафы. Узлы деревьев с известными числами калькулятор прибавит сам.">
              {(id) => <NumberField id={id} min={0} value={state.support?.healPower ?? 0} onChange={set("healPower")} />}
            </Field>
            <Field label="Сила крит. лечения, %" hint="Сверх базы ×2: «силу критического лечения» от талантов, бафов и эффектов.">
              {(id) => <NumberField id={id} min={0} value={state.support?.critHealPower ?? 0} onChange={set("critHealPower")} />}
            </Field>
          </>
        )}
        {needHp && (
          <Field label="Макс. здоровье" hint={`Для щитов от здоровья. Пусто — из «Параметров» (${paramsHp}, без базы класса и уровня).`}>
            {(id) => <NumberField id={id} min={0} value={state.support?.maxHp ?? paramsHp} onChange={set("maxHp")} />}
          </Field>
        )}
        {needMissing && (
          <Field label="Нет здоровья, %" hint="Недостающее здоровье персонажа: щит «Магического преобразования» прочнее.">
            {(id) => <NumberField id={id} min={0} max={100} value={state.support?.missingHp ?? 0} onChange={set("missingHp")} />}
          </Field>
        )}
      </div>
      <div className="grid gap-2">
        {skills.map((s) => (
          <SupportCard key={s.id} skill={s} state={state} eff={eff} inputs={inputs} />
        ))}
      </div>
    </section>
  );
}
