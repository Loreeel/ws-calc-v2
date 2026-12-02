/*
 * Навыки гильдии (из архива игры, guild_skills.csd): уровень 0–3 у каждого пассивного навыка и «Страж гильдии»,
 * пока он на локации. Сначала — влияющие на расчёт. Характеристики, перенесённые из ddmeter, калькулятор хранит
 * без прибавки гильдии и пересчитывает при смене уровня (@wscalc/calc, guild.ts).
 */
import { GUILD_SKILLS, guildSkillLevel, setGuildSkill, type GuildSkill } from "@wscalc/calc";
import { Hint, PixelSelect, SectionTitle } from "@/components/form";
import { cn } from "@/lib/utils";
import { useCalc, useCalcState } from "@/state/store";

const TARGET_NAMES: Record<string, string> = {
  power: "физическая и магическая сила",
  critDamagePower: "сила критического урона",
  attackSpeed: "скорость атаки",
  penetrationPower: "пробивная способность",
  accuracy: "точность",
};

const LEVELS = [[0, "нет"], [1, "ур. 1"], [2, "ур. 2"], [3, "ур. 3"]] as const;

function GuildRow({ skill }: { skill: GuildSkill }) {
  const state = useCalcState();
  const mutate = useCalc((x) => x.mutate);
  const level = guildSkillLevel(state, skill.id);
  return (
    <li className={cn("flex items-start gap-3 border-b py-2 last:border-0", level === 0 && "opacity-70")}>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-sm">{skill.name}</span>
          {skill.target && (
            <span className="rounded border border-primary/40 px-1 text-[10px] text-primary" title="Влияет на расчёт">
              {TARGET_NAMES[skill.target] ?? skill.target}
            </span>
          )}
          <PixelSelect
            className="ml-auto w-24"
            aria-label={`${skill.name}: уровень`}
            value={level}
            options={LEVELS}
            onChange={(l) => mutate((s) => setGuildSkill(s, skill.id, l))}
          />
        </div>
        <span className="text-xs text-muted-foreground">{skill.levels[Math.max(level, 1) - 1]}</span>
      </div>
    </li>
  );
}

export function GuildPanel() {
  const passive = GUILD_SKILLS.filter((s) => s.kind === "passive").sort((a, b) => Number(!!b.target) - Number(!!a.target));
  const active = GUILD_SKILLS.filter((s) => s.kind === "active");
  return (
    <div className="flex flex-col gap-3">
      <Hint>
        Уровни навыков своей гильдии. В окне характеристик игры пассивные навыки гильдии уже учтены — у персонажа,
        перенесённого из ddmeter, калькулятор вычитает их прибавку из характеристик окна, поэтому отметьте здесь
        настоящие уровни.
      </Hint>
      <section className="flex flex-col gap-1">
        <SectionTitle>Пассивные</SectionTitle>
        <ul className="surface px-3">
          {passive.map((s) => (
            <GuildRow key={s.id} skill={s} />
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-1">
        <SectionTitle>Активные (пока действуют)</SectionTitle>
        <ul className="surface px-3">
          {active.map((s) => (
            <GuildRow key={s.id} skill={s} />
          ))}
        </ul>
      </section>
    </div>
  );
}
