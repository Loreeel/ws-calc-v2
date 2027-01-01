/*
 * Панель «Цель»: тип цели, защита и устойчивость, дебаффы на цели — свои и группы.
 * Перенесено из ws-calc/js/ui-target.js; защита, PvP и дебаффы группы — новые (@wscalc/calc target.ts).
 */
import {
  defenceFromPercent,
  defencePercent,
  DEFENCE_CAP,
  FEROCITY_CAP,
  getDefenceInfo,
  getTargetDebuffDamageBonusPercent,
  groupDebuffsFor,
  isPlayerTarget,
  RAID_BOSSES,
  RESILIENCE_CAP,
  setGroupDebuff,
  WS_CLASSES,
  WS_TARGETS,
  type CalcState,
  type DamageType,
  type TargetDebuff,
} from "@wscalc/calc";
import { ChoiceRow, Field, Hint, NumberField, PixelCheckbox, SectionTitle, Stepper } from "@/components/form";
import { GameIcon } from "@/components/GameIcon";
import { Button } from "@/components/ui/button";
import { getGameData } from "@/data/game";
import { useCalc, useCalcState } from "@/state/store";

const round1 = (x: number) => Math.round(x * 10) / 10;

const DEFENCES: { id: "physDef" | "magicDef"; type: DamageType; label: string }[] = [
  { id: "physDef", type: "physical", label: "Физическая защита" },
  { id: "magicDef", type: "magic", label: "Магическая защита" },
];

/** Защита цели: число из окна персонажа или проценты — одно пересчитывается в другое */
function DefenceRow({ state, field }: { state: CalcState; field: (typeof DEFENCES)[number] }) {
  const setTargetStat = useCalc((x) => x.setTargetStat);
  const value = state.targetStats[field.id] || 0;
  const info = getDefenceInfo(state, field.type, 0);
  return (
    <div className="flex flex-wrap items-end gap-3">
      <Field label={field.label} className="w-36">
        {(id) => <NumberField id={id} min={0} value={value} onChange={(v) => setTargetStat(field.id, Math.max(0, v))} />}
      </Field>
      <Field label="или в %" className="w-24">
        {(id) => (
          <NumberField
            id={id}
            aria-label={`${field.label}, %`}
            min={0}
            max={DEFENCE_CAP}
            value={round1(defencePercent(value))}
            onChange={(v) => setTargetStat(field.id, defenceFromPercent(v))}
          />
        )}
      </Field>
      {info.reduction > 0 && value > 0 && (
        <span className="pb-2 text-xs text-primary">
          с дебаффами {Math.round(info.defence)} ({round1(info.percent)}%)
        </span>
      )}
    </div>
  );
}

/** «Death Knight (Рыцарь смерти)» → «Рыцарь смерти» */
const className = (id: string) => {
  const name = WS_CLASSES.find((c) => c.id === id)?.name ?? id;
  return /\((.+)\)/.exec(name)?.[1] ?? name;
};

/** Что даёт дебафф группы на уровне */
function debuffText(d: TargetDebuff, level: number): string {
  const parts: string[] = [];
  if (d.damageTaken) parts.push(`+${d.damageTaken[level]}% урона`);
  if (d.defence) parts.push(`−${d.defence[level]}% ${d.defenceType === "magic" ? "маг. " : d.defenceType === "physical" ? "физ. " : ""}защиты`);
  if (d.critTaken) parts.push(`+${d.critTaken[level]}% крит. урона`);
  return parts.join(", ") + (d.pveOnly ? " (только по монстрам)" : "");
}

function GroupDebuffs({ state }: { state: CalcState }) {
  const mutate = useCalc((x) => x.mutate);
  const list = groupDebuffsFor(state).filter((d) => !(d.pveOnly && isPlayerTarget(state.targetId)));
  if (!list.length) return null;
  return (
    <section className="flex flex-col gap-2">
      <SectionTitle>Дебаффы группы</SectionTitle>
      <Hint>Дебаффы классов вашего союза, которые усиливают урон по цели. Несколько процентов складываются — в игре это ещё не проверено.</Hint>
      <div className="surface px-2">
        {list.map((d) => {
          const level = state.groupDebuffs?.[d.id] ?? 0;
          const values = d.damageTaken ?? d.defence ?? d.critTaken!;
          const max = Object.keys(values).length;
          const label = `${d.name} — ${className(d.classId)}`;
          return (
            <div key={d.id} className="flex flex-wrap items-center gap-2 border-b py-2 last:border-0">
              <PixelCheckbox aria-label={label} checked={level > 0} onChange={(on) => mutate((s) => setGroupDebuff(s, d.id, on ? max : 0))} />
              <span className="min-w-0 flex-1 text-sm">{label}</span>
              {level > 0 && <Stepper label={`${label}: уровень`} value={level} min={1} max={max} onChange={(v) => mutate((s) => setGroupDebuff(s, d.id, v))} />}
              <span className={level > 0 ? "w-full text-xs text-primary" : "w-full text-xs text-muted-foreground"}>{debuffText(d, level || max)}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function TargetPanel() {
  const state = useCalcState();
  const setTargetId = useCalc((x) => x.setTargetId);
  const setTargetStat = useCalc((x) => x.setTargetStat);
  const setTargetDebuff = useCalc((x) => x.setTargetDebuff);

  const setStat = useCalc((x) => x.setStat);
  const pvp = isPlayerTarget(state.targetId);
  const setRaidBoss = (raid: (typeof RAID_BOSSES)[string]) => {
    const mean = (list: number[]) => defenceFromPercent(list.reduce((a, b) => a + b, 0) / list.length);
    setTargetStat("magicDef", mean(raid.magic));
    setTargetStat("physDef", mean(raid.physical));
  };

  const skills = WS_CLASSES.find((c) => c.id === state.classId)?.skills ?? [];
  const debuffSkills = skills.filter((s) => s.debuffDamageTakenByLevel);

  return (
    <div className="flex flex-col gap-4">
      <ChoiceRow label="Тип цели" size="xs" items={WS_TARGETS.map((t) => ({ id: t.id, label: t.name }))} value={state.targetId} onChange={setTargetId} />

      <section className="flex flex-col gap-2">
        <SectionTitle
          aside={
            !pvp && (
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(RAID_BOSSES).map(([id, raid]) => (
                  <Button key={id} size="xs" variant="secondary" title="Средняя защита боссов по записям рейдов" onClick={() => setRaidBoss(raid)}>
                    {raid.name}
                  </Button>
                ))}
              </div>
            )
          }
        >
          Защита цели
        </SectionTitle>
        <Hint>
          Урон × (1 − (защита% − пробивание%)). Физический урон режет физическая защита, магический — магическая. Ноль — защита не
          учитывается.
        </Hint>
        {DEFENCES.map((f) => (
          <DefenceRow key={f.id} state={state} field={f} />
        ))}
        <div className="flex flex-wrap gap-3">
          {pvp && (
            <Field label="Устойчивость цели, %" className="w-44" hint={`Параметр цели, уменьшает урон от игроков. Не больше ${RESILIENCE_CAP}`}>
              {(id) => <NumberField id={id} min={0} max={RESILIENCE_CAP} value={state.targetStats.resilience || 0} onChange={(v) => setTargetStat("resilience", v)} />}
            </Field>
          )}
          {pvp && (
            <Field label="Ваша свирепость, %" className="w-44" hint={`Параметр атакующего, увеличивает урон по игрокам. Не больше ${FEROCITY_CAP}. То же поле — на вкладке «Основная».`}>
              {(id) => <NumberField id={id} min={0} max={FEROCITY_CAP} value={state.stats.ferocity || 0} onChange={(v) => setStat("ferocity", v)} />}
            </Field>
          )}
          <Field label="Снижение урона, %" className="w-44" hint="Навыки и эффекты цели, уменьшающие входящий урон: щит, стойка, аура. Умножается на остальное.">
            {(id) => <NumberField id={id} min={0} max={100} value={state.targetStats.damageReduction || 0} onChange={(v) => setTargetStat("damageReduction", v)} />}
          </Field>
        </div>
        {pvp && (
          <Hint>
            По игроку навыки считаются по PvP-процентам игры, база крита — ×1.5 вместо ×2. Формула свирепости и устойчивости — из руководств
            форума, записями боёв ещё не проверена.
          </Hint>
        )}
      </section>

      {debuffSkills.length > 0 && (
        <section className="flex flex-col gap-2">
          <SectionTitle>Ваши дебаффы на цели</SectionTitle>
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

      <GroupDebuffs state={state} />
    </div>
  );
}
