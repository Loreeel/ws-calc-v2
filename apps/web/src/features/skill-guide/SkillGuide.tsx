/*
 * Вкладка «Описания»: справочник навыков игры. У каждого навыка — описание с числами по уровням и таланты, которые
 * его меняют. Открывается на классе калькулятора; другой класс можно посмотреть, не меняя сборку.
 */
import { useEffect, useMemo, useState } from "react";
import { WS_CLASSES } from "@wscalc/calc";
import { GameIcon } from "@/components/GameIcon";
import { ChoiceRow, Field, Hint, PixelSelect, SectionTitle } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useCalcState } from "@/state/store";
import { hasGap, problems, search, series, skillParts, talentParts, useGuide, type GuideClass, type GuideHit, type GuideSkill, type GuideTalent, type TextPart } from "./data";

const LEVELS = ["0", "1", "2", "3", "4", "5"].map((id) => ({ id, label: id === "0" ? "Все" : id }));
const MAX_HITS = 60;

const classLabel = (id: string) => WS_CLASSES.find((c) => c.id === id)?.name ?? id;
const anchor = (skillId: number) => `guide-${skillId}`;

const PART_CLASS: Record<TextPart["kind"], string> = {
  text: "",
  number: "font-semibold text-foreground tabular-nums",
  pvp: "text-primary tabular-nums",
  unknown: "font-semibold text-destructive",
};

function Parts({ parts }: { parts: TextPart[] }) {
  return parts.map((p, i) => (p.kind === "text" ? p.text : <span key={i} className={PART_CLASS[p.kind]} title={p.kind === "unknown" ? "Число неизвестно" : undefined}>{p.text}</span>));
}

const yards = (n: number) => `${n} ${n === 1 ? "ярд" : n < 5 ? "ярда" : "ярдов"}`;

function facts(skill: GuideSkill, level: number): string {
  const cooldown = skill.cooldown ? `перезарядка ${skill.cooldown} сек.` : skill.energy ? "постоянного действия" : "пассивный";
  return [
    skill.ultimate && "ультимативный",
    cooldown,
    skill.energy && `энергия ${series(skill.energy, level)}`,
    skill.range > 0 && `дальность ${yards(skill.range)}`,
  ].filter(Boolean).join(", ");
}

function TalentRow({ talent, others, onOpen }: { talent: GuideTalent; others: GuideSkill[]; onOpen: (skillId: number) => void }) {
  return (
    <li className="flex items-start gap-3">
      <GameIcon id={talent.icon} size={32} className="mt-0.5 rounded-sm" />
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="text-sm font-medium">{talent.name}</span>
        <span className="text-xs text-muted-foreground">
          {[talent.where, talent.ranks && `рангов: ${talent.ranks}`, talent.old && "числа 13.4"].filter(Boolean).join(", ")}
        </span>
        <p className="text-sm whitespace-pre-line text-muted-foreground">
          <Parts parts={talentParts(talent)} />
          {talent.pvp && <span className={PART_CLASS.pvp}> По игрокам {talent.pvp}.</span>}
        </p>
        {others.length > 0 && (
          <div className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            Меняет ещё:
            {others.map((s) => (
              <button key={s.id} type="button" className="py-1 text-foreground underline underline-offset-2" onClick={() => onOpen(s.id)}>
                {s.name}
              </button>
            ))}
          </div>
        )}
      </div>
    </li>
  );
}

function SkillCard({ skill, cls, level, onOpen }: { skill: GuideSkill; cls: GuideClass; level: number; onOpen: (skillId: number) => void }) {
  return (
    <article id={anchor(skill.id)} aria-label={skill.name} className="surface grid scroll-mt-4 gap-4 p-3 sm:p-4 md:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-2 self-start md:sticky md:top-4">
        <div className="flex items-center gap-3">
          <GameIcon id={skill.icon} size={32} className="rounded-sm" />
          <div className="min-w-0">
            <h4 className="text-base">{skill.name}</h4>
            <p className="text-xs text-muted-foreground first-letter:uppercase">{facts(skill, level)}</p>
          </div>
        </div>
        <p className="text-sm whitespace-pre-line text-muted-foreground">
          <Parts parts={skillParts(skill, level)} />
        </p>
        {skill.note && <p className="text-sm text-destructive">{skill.note}</p>}
      </div>
      {skill.talents.length ? (
        <div className="flex min-w-0 flex-col gap-3">
          <span className="text-xs text-muted-foreground">Таланты, которые меняют навык</span>
          <ul className="flex min-w-0 flex-col gap-4">
            {skill.talents.map((t) => (
              <TalentRow key={t.id} talent={t} others={cls.skills.filter((s) => s !== skill && s.talents.some((x) => x.id === t.id))} onOpen={onOpen} />
            ))}
          </ul>
        </div>
      ) : (
        <Hint>Талантов, в описании которых назван этот навык, нет.</Hint>
      )}
    </article>
  );
}

function ClassGuide({ cls, level, onOpen }: { cls: GuideClass; level: number; onOpen: (skillId: number) => void }) {
  const described = cls.common.filter((s) => s.text);
  const gear = cls.common.filter((s) => !s.text);
  return (
    <>
      {([["Базовые навыки", false], ["Экспертные навыки", true]] as const).map(([title, expert]) => (
        <section key={title} className="flex flex-col gap-3">
          <SectionTitle>{title}</SectionTitle>
          {cls.skills.filter((s) => !!s.expert === expert).map((s) => (
            <SkillCard key={s.id} skill={s} cls={cls} level={level} onOpen={onOpen} />
          ))}
        </section>
      ))}
      <section className="flex flex-col gap-3">
        <SectionTitle>Общие навыки</SectionTitle>
        <ul className="surface flex flex-col gap-3 p-3 sm:p-4">
          {described.map((s) => (
            <li key={s.name} className="flex items-start gap-3">
              <GameIcon id={s.icon} size={32} className="rounded-sm" />
              <div className="min-w-0">
                <span className="text-sm font-medium">{s.name}</span>
                <p className="text-sm whitespace-pre-line text-muted-foreground">{s.text}</p>
              </div>
            </li>
          ))}
          {gear.length > 0 && <li className="text-sm text-muted-foreground">Доступное снаряжение: {gear.map((s) => s.name.toLowerCase()).join(", ")}.</li>}
        </ul>
      </section>
    </>
  );
}

function HitList({ hits, onOpen }: { hits: GuideHit[]; onOpen: (hit: GuideHit) => void }) {
  if (!hits.length) return <Hint>Ничего не нашлось. Введите часть названия навыка или таланта.</Hint>;
  return (
    <>
      <ul className="surface px-3">
        {hits.slice(0, MAX_HITS).map((h) => (
          <li key={`${h.classId}-${h.skill.id}-${h.talent?.id ?? ""}`} className="border-b last:border-0">
            <button type="button" className="flex w-full items-start gap-3 py-2 text-left" onClick={() => onOpen(h)}>
              <GameIcon id={(h.talent ?? h.skill).icon} size={32} className="mt-0.5 rounded-sm" />
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-medium">{(h.talent ?? h.skill).name}</span>
                <span className="text-xs text-muted-foreground">
                  {classLabel(h.classId)}, {h.talent ? `талант к навыку «${h.skill.name}», ${h.talent.where}` : "навык"}
                </span>
                {!h.talent && h.skill.note && <span className="text-xs text-destructive">{h.skill.note}</span>}
                {h.talent && hasGap(h.talent) && (
                  <span className="text-xs text-muted-foreground">
                    <Parts parts={talentParts(h.talent)} />
                  </span>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {hits.length > MAX_HITS && <Hint>Показаны первые {MAX_HITS} из {hits.length}. Уточните запрос.</Hint>}
    </>
  );
}

export function SkillGuide() {
  const calcClass = useCalcState().classId;
  const { guide, error } = useGuide();
  const [classId, setClassId] = useState(calcClass);
  const [level, setLevel] = useState("0");
  const [query, setQuery] = useState("");
  const [onlyProblems, setOnlyProblems] = useState(false);
  const [target, setTarget] = useState<{ skillId: number } | null>(null);

  useEffect(() => setClassId(calcClass), [calcClass]);
  useEffect(() => {
    if (target) document.getElementById(anchor(target.skillId))?.scrollIntoView({ block: "start" });
  }, [target]);

  const found = useMemo(() => (guide && query.trim().length > 1 ? search(guide, query) : null), [guide, query]);
  const gaps = useMemo(() => (guide ? problems(guide) : []), [guide]);

  if (error) return <Hint>Не удалось загрузить описания: {error}</Hint>;
  if (!guide) return <Hint>Загрузка описаний…</Hint>;

  const cls = classId ? guide[classId] : undefined;
  const hits = found ?? (onlyProblems ? gaps : null);
  const open = (id: string | null, skillId: number) => {
    setClassId(id);
    setQuery("");
    setOnlyProblems(false);
    setTarget({ skillId });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Класс">
          {() => (
            <PixelSelect
              aria-label="Описания: класс"
              value={classId ?? ""}
              options={WS_CLASSES.map((c) => [c.id, c.name] as const)}
              onChange={(id) => {
                setClassId(id);
                setQuery("");
                setOnlyProblems(false);
              }}
            />
          )}
        </Field>
        <Field label="Поиск по всем классам">
          {(id) => <Input id={id} type="search" className="h-9" placeholder="Навык или талант" value={query} onChange={(e) => setQuery(e.target.value)} />}
        </Field>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          Числа для уровня
          <ChoiceRow label="Уровень навыка в описаниях" size="xs" items={LEVELS} value={level} onChange={setLevel} />
        </div>
        <Button size="xs" variant={onlyProblems ? "default" : "secondary"} aria-pressed={onlyProblems} onClick={() => setOnlyProblems(!onlyProblems)}>
          Пробелы в данных: {gaps.length}
        </Button>
      </div>
      <Hint>
        Тексты — из игры версии 13.7. <span className={PART_CLASS.pvp}>По игрокам</span> — отдельные числа, если разработчики их объявили. «Числа 13.4» — из тем форума той версии, <span className={PART_CLASS.unknown}>?</span> — числа нет.
      </Hint>
      {hits ? (
        <HitList hits={hits} onOpen={(h) => open(h.classId, h.skill.id)} />
      ) : cls ? (
        <ClassGuide cls={cls} level={Number(level)} onOpen={(skillId) => open(classId, skillId)} />
      ) : (
        <Hint>Для этого класса описаний нет.</Hint>
      )}
    </div>
  );
}
