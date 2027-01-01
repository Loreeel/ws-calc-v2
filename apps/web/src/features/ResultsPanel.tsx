/*
 * Панель «Итог»: сводка характеристик и карточки навыков с уроном, критом, вторым
 * источником урона, «зеркалами» фантома, уровнем и реликвиями.
 * Перенесено из ws-calc/js/ui-results.js.
 */
import { useMemo } from "react";
import { GameIcon } from "@/components/GameIcon";
import { getGameData } from "@/data/game";
import { X } from "lucide-react";
import {
  getCritDamageMultiplier,
  getDamageTypes,
  getDepthsWrathMultiplier,
  getEffectiveStats,
  getSkillDamageBreakdown,
  getSkillStacks,
  getTarget,
  WS_CLASSES,
  relicById,
  relicsForSkill,
  type Relic,
  type SkillRelicRef,
  type CalcState,
  type EffectiveStats,
  type Skill,
  type SkillConfig,
  type Target,
} from "@wscalc/calc";
import { FormulaTooltip, Hint, InfoHint, NumberField, PixelCheckbox, PixelSelect, SectionTitle, Stepper } from "@/components/form";
import {
  critDamage,
  critSkillDamageTooltip,
  formatSummaryValue,
  formulaTooltip,
  PHANTOM_NOTE,
  powerTooltip,
  round2,
  SUMMARY_ROWS,
} from "@/lib/tooltips";
import { skillConfigOf, useCalc, useCalcState } from "@/state/store";
import { SupportSection } from "./support/SupportSection";

export function Summary({ state, eff, withTooltips = true }: { state: CalcState; eff: EffectiveStats; withTooltips?: boolean }) {
  const damageTypes = getDamageTypes(state.classId);
  return (
    <dl className="flex flex-col">
      {SUMMARY_ROWS.filter((r) => !r.type || damageTypes.includes(r.type)).map((r) => {
        const row = (
          <div
            tabIndex={withTooltips && r.type ? 0 : undefined}
            className="flex items-baseline justify-between gap-3 border-b py-1.5 last:border-0 data-[tip=true]:cursor-help"
            data-tip={withTooltips && !!r.type}
          >
            <dt className="text-sm text-muted-foreground">{r.label}</dt>
            <dd className="text-lg font-bold tabular-nums text-primary">{formatSummaryValue(eff[r.id] || 0, r.type)}</dd>
          </div>
        );
        return withTooltips && r.type ? (
          <FormulaTooltip key={r.id} text={powerTooltip(state, r.type)}>
            {row}
          </FormulaTooltip>
        ) : (
          <div key={r.id}>{row}</div>
        );
      })}
    </dl>
  );
}

/** Реликвии из игры, которые подходят навыку и ещё не добавлены */
function relicOptionsFor(skill: Skill, cfg: SkillConfig) {
  return relicsForSkill(skill.id).filter((relic) => !cfg.relics.some((r) => r.id === relic.id));
}

/** Что реликвия даёт в расчёте */
function relicEffect(relic: Relic, ref?: SkillRelicRef): string {
  if (relic.variableByGroupSize) return `урон +${relic.variableByGroupSize[ref?.groupSize || 1] || 0}%`;
  if (relic.damageBonusPercent) return `урон +${relic.damageBonusPercent * (ref?.stacks ?? 1)}%`;
  if (relic.critDamagePercent) return `крит. урон +${relic.critDamagePercent}%`;
  if (relic.penetrationPercent) return `пробивание +${relic.penetrationPercent}%`;
  if (relic.powerBuff) return `${relic.powerBuff.type === "magic" ? "маг." : "физ."} сила +${relic.powerBuff.percent}%`;
  return "";
}

function Relics({ skill, cfg }: { skill: Skill; cfg: SkillConfig }) {
  const addSkillRelic = useCalc((x) => x.addSkillRelic);
  const removeSkillRelic = useCalc((x) => x.removeSkillRelic);
  const setGroupSize = useCalc((x) => x.setSkillRelicGroupSize);
  const mutate = useCalc((x) => x.mutate);
  const options = relicOptionsFor(skill, cfg);
  const setActive = (relicId: string, active: boolean) =>
    mutate((s) => {
      const ref = s.skillsConfig[skill.id]?.relics.find((r) => r.id === relicId);
      if (!ref) return;
      if (active) ref.active = true;
      else delete ref.active;
    });

  return (
    <div className="flex flex-wrap items-center gap-1">
      {cfg.relics.map((ref) => {
        const relic = relicById(ref.id);
        if (!relic) return null;
        const effect = relicEffect(relic, ref);
        const counted = relic.powerBuff
          ? ref.active
            ? `В расчёте: ${effect} (${relic.powerBuff.trigger}) — срабатывание учтено`
            : `Не учтено: отметьте срабатывание (${relic.powerBuff.trigger}), чтобы прибавить ${effect}`
          : effect
            ? `В расчёте: ${effect}`
            : "На расчёт не влияет";
        const title = [relic.name, relic.description, counted].filter(Boolean).join("\n");
        return (
          <span key={ref.id} title={title} className="surface flex h-8 items-center gap-1 px-0.5 text-sm">
            {relic.gameIcon != null ? <GameIcon id={relic.gameIcon} size={24} className="rounded-sm" /> : <span aria-hidden>{relic.icon}</span>}
            {ref.stacks > 1 && <span className="text-xs font-bold">×{ref.stacks}</span>}
            {relic.powerBuff && (
              <label className="flex cursor-pointer items-center gap-1 text-[11px] text-muted-foreground" title="Учитывать срабатывание реликвии">
                <PixelCheckbox aria-label={`${relic.name}: срабатывание`} checked={!!ref.active} onChange={(on) => setActive(relic.id, on)} />
                сраб.
              </label>
            )}
            {relic.variableByGroupSize && (
              <PixelSelect
                className="h-6 w-16 border-0 text-xs"
                aria-label={`${relic.name}: группа`}
                value={ref.groupSize || 1}
                options={Object.keys(relic.variableByGroupSize).map((n) => [Number(n), `${n} чел.`] as const)}
                onChange={(n) => setGroupSize(skill.id, relic.id, n)}
              />
            )}
            <button
              type="button"
              aria-label={`Убрать: ${relic.name}`}
              className="grid size-5 place-items-center text-muted-foreground hover:text-destructive"
              onClick={() => removeSkillRelic(skill.id, relic.id)}
            >
              <X className="size-3" />
            </button>
          </span>
        );
      })}
      <PixelSelect
        className="h-8 w-44 text-xs"
        aria-label={`${skill.name}: добавить реликвию`}
        disabled={options.length === 0}
        value=""
        options={[["", options.length ? "+ реликвия…" : relicsForSkill(skill.id).length ? "Все добавлены" : "В игре без реликвий"], ...options.map((r) => [r.id, relicEffect(r) ? `${r.name} — ${relicEffect(r)}` : r.name] as const)]}
        onChange={(id) => id && addSkillRelic(skill.id, id)}
      />
    </div>
  );
}

function SkillCard({ skill, state, eff, target }: { skill: Skill; state: CalcState; eff: EffectiveStats; target: Target }) {
  const setSkillLevel = useCalc((x) => x.setSkillLevel);
  const mutate = useCalc((x) => x.mutate);
  const conditional = skill.damageFormula?.conditional;
  const setCondition = (on: boolean) =>
    mutate((s) => {
      const c = skillConfigOf(s, skill.id);
      s.skillsConfig[skill.id] = { ...c, ...(on ? { conditionOn: true } : {}) };
      if (!on) delete s.skillsConfig[skill.id]!.conditionOn;
    });
  const cfg = skillConfigOf(state, skill.id);
  const b = getSkillDamageBreakdown(skill, eff, target, cfg, state);
  const stackDef = skill.damageFormula?.stacks;
  const stacks = getSkillStacks(skill.damageFormula, cfg.level, cfg);
  const isMirror = !!skill.mirrorsSkills;
  const crit = critDamage(b.final, state, skill.id);

  return (
    <div className="surface flex flex-col gap-1.5 p-2">
      <div className="flex items-start justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2">
          <GameIcon id={getGameData(state.classId)?.skillIcons[skill.id]} className="rounded-md" />
          <span className="font-medium text-sm leading-tight">{skill.name}</span>
          {skill.note && <InfoHint text={skill.note} />}
        </span>
        {!isMirror && (
          <span className="flex shrink-0 items-baseline gap-2 tabular-nums">
            <FormulaTooltip text={formulaTooltip(b.lines, b.final)}>
              <span tabIndex={0} className="cursor-help text-lg font-bold text-primary">{Math.round(b.final)}</span>
            </FormulaTooltip>
            <FormulaTooltip text={critSkillDamageTooltip(b.final, state, skill.id)}>
              <span tabIndex={0} className="cursor-help text-xs text-rarity-legendary">крит: {Math.round(crit)}</span>
            </FormulaTooltip>
          </span>
        )}
      </div>

      {b.secondary && (
        <div className="flex items-baseline justify-between gap-2 text-xs">
          <span className="text-muted-foreground">{b.secondary.label}:</span>
          <FormulaTooltip text={formulaTooltip(b.secondary.lines, b.secondary.final)}>
            <span tabIndex={0} className="cursor-help text-sm font-bold tabular-nums">{Math.round(b.secondary.final)}</span>
          </FormulaTooltip>
        </div>
      )}

      {b.pierced != null && b.pierced > 0 && (
        <div className="flex items-baseline justify-between gap-2 text-xs" title="Пронзающая атака игнорирует защиту цели">
          <span className="text-muted-foreground">Пронзающий удар:</span>
          <span className="text-sm font-bold tabular-nums">{Math.round(b.pierced)}</span>
        </div>
      )}
      {b.pvpUnknown && <div className="text-xs text-rarity-legendary/80 italic">PvP-процентов этого навыка нет в данных: посчитан по числам для монстров.</div>}

      {b.mirrors?.map((m) => {
        // Скилл-специфичный крит (напр. Пироманьяк) фантому не передаётся — общий множитель
        const mCrit = m.final * getCritDamageMultiplier(state) * getDepthsWrathMultiplier(state);
        return (
          <div key={m.skillId} className="flex items-baseline justify-between gap-2 text-xs">
            <span className="text-muted-foreground">{m.name}:</span>
            <FormulaTooltip text={`Копия «${m.name}».\nОбычный: ${round2(m.final)}\nКрит: ${round2(mCrit)}\n\n${PHANTOM_NOTE}`}>
              <span tabIndex={0} className="cursor-help text-sm font-bold tabular-nums">
                {Math.round(m.final)} / крит: {Math.round(mCrit)}
              </span>
            </FormulaTooltip>
          </div>
        );
      })}

      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1 text-xs text-muted-foreground" title="Уровень прокачки навыка">
          Ур.
          <NumberField
            className="h-8 w-14"
            aria-label={`${skill.name}: уровень`}
            min={1}
            max={skill.maxLevel || 1}
            value={cfg.level}
            onChange={(v) => setSkillLevel(skill.id, v || 1)}
          />
        </label>
        {skill.damageFormula?.perTargetMissingHp && (
          <label className="flex items-center gap-1 text-xs text-muted-foreground" title="+1% урона за каждый 1% недостающего здоровья цели">
            Нет HP цели, %
            <NumberField
              className="h-8 w-16"
              aria-label={`${skill.name}: недостающее здоровье цели, %`}
              min={0}
              max={100}
              value={cfg.targetMissingHp ?? 0}
              onChange={(v) =>
                mutate((s) => {
                  const c = skillConfigOf(s, skill.id);
                  s.skillsConfig[skill.id] = { ...c, targetMissingHp: Math.min(Math.max(v || 0, 0), 100) };
                  if (!s.skillsConfig[skill.id]!.targetMissingHp) delete s.skillsConfig[skill.id]!.targetMissingHp;
                })
              }
            />
          </label>
        )}
        {skill.damageFormula?.manualBonus && (
          <label className="flex items-center gap-1 text-xs text-muted-foreground" title={skill.damageFormula.manualBonus.hint}>
            {skill.damageFormula.manualBonus.label}
            <NumberField
              className="h-8 w-16"
              aria-label={`${skill.name}: ${skill.damageFormula.manualBonus.label}`}
              min={0}
              value={cfg.manualBonus ?? 0}
              onChange={(v) =>
                mutate((s) => {
                  const next = { ...skillConfigOf(s, skill.id), manualBonus: Math.max(v || 0, 0) };
                  if (!next.manualBonus) delete (next as SkillConfig).manualBonus;
                  s.skillsConfig[skill.id] = next;
                })
              }
            />
          </label>
        )}
        {stackDef && stacks && (
          <div
            className="flex items-center gap-1 text-xs text-muted-foreground"
            title={
              stackDef.percentPerStackByLevel
                ? `+${stackDef.percentPerStackByLevel[cfg.level] ?? 0}% урона за стак, до +${stackDef.capPercent ?? "∞"}%`
                : "Урон считается за все эффекты на цели"
            }
          >
            {stackDef.label}
            <Stepper
              label={`${skill.name}: ${stackDef.label}`}
              min={0}
              max={stacks.max}
              maxButton
              value={stacks.stacks}
              onChange={(v) =>
                mutate((s) => {
                  const c = skillConfigOf(s, skill.id);
                  s.skillsConfig[skill.id] = { ...c, stacks: Math.min(Math.max(Math.floor(v || 0), 0), stacks.max) };
                })
              }
            />
          </div>
        )}
        {conditional && (
          <label
            className="flex cursor-pointer items-center gap-1 text-xs text-muted-foreground"
            title={`+${conditional.percentByLevel[cfg.level] ?? 0}% урона навыка`}
          >
            <PixelCheckbox aria-label={`${skill.name}: ${conditional.label}`} checked={!!cfg.conditionOn} onChange={setCondition} />
            {conditional.label}
          </label>
        )}
        {!skill.noRelics && <Relics skill={skill} cfg={cfg} />}
      </div>
    </div>
  );
}

export function ResultsPanel() {
  const state = useCalcState();
  const eff = useMemo(() => getEffectiveStats(state), [state]);
  const target = getTarget(state.targetId);
  const cls = WS_CLASSES.find((c) => c.id === state.classId);

  return (
    <div className="flex flex-col gap-4">
      <Summary state={state} eff={eff} />
      <section className="flex flex-col gap-2">
        <SectionTitle>Навыки</SectionTitle>
        {!cls ? (
          <Hint>Выберите класс, чтобы увидеть урон по навыкам.</Hint>
        ) : cls.skills.length === 0 ? (
          <Hint>Для этого класса навыки ещё не добавлены.</Hint>
        ) : (
          <div className="grid gap-2">
            {cls.skills.map((skill) => (
              <SkillCard key={skill.id} skill={skill} state={state} eff={eff} target={target} />
            ))}
          </div>
        )}
      </section>
      <SupportSection state={state} eff={eff} />
    </div>
  );
}
