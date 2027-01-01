/*
 * «Отряд»: другие игроки группы и что каждый даёт. Класс добавляется списком, его бафы, таланты, дебаффы на цель,
 * групповые реликвии, учебники и питомец включаются галочками. Хранится в настройках оптимизатора (store.ts), не в сборке.
 */
import { useState, type ReactNode } from "react";
import {
  gameBook, GAME_RELIC_DEFS, GROUP_BOOKS, GROUP_RELIC_CLASSES, GROUP_RELICS, groupBookGain, groupRelicPercent, normalizeSquad, newSquadMember, petById, petHelps, PET_EFFECTS, PET_SKILLS, PETS, petSkillText,
  SCARAB_MAX, SKILL_ARGS, SQUAD_MAX, squadClasses, squadDebuffsOf, squadSkillGains, squadSkillsOf, squadTalentsOf,
  type CalcState, type FightOptions, type Squad, type SquadMember, type SquadTalent, type TargetDebuff,
} from "@wscalc/calc";
import { GameIcon } from "@/components/GameIcon";
import { Field, Hint, InfoHint, NumberField, PixelCheckbox, PixelSelect, SectionTitle } from "@/components/form";
import { Button } from "@/components/ui/button";
import { useOptimizer } from "./store";
import { gainText } from "./squad-text";

const GROUP_PETS: [number, string][] = [[0, "Без питомца"], ...PETS.filter((p) => petHelps(p, true)).map((p): [number, string] => [p.id, p.name])];
const BOOK_IDS = Object.keys(GROUP_BOOKS).map(Number);
const RELIC_IDS = Object.keys(GROUP_RELICS).map(Number);
const toggle = (list: number[], id: number) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

function debuffText(d: TargetDebuff, level: number): string {
  return [
    d.damageTaken && `урон по цели +${d.damageTaken[level]}%`,
    d.defence && `${d.defenceType === "magic" ? "маг. защита" : "защита"} цели −${d.defence[level]}%`,
    d.critTaken && `крит. урон по цели +${d.critTaken[level]}%`,
  ].filter(Boolean).join(", ");
}

/** Строка с галочкой: иконка, название, что даёт, справа — уровень */
function Row({ icon, name, text, checked, onChange, label, children, nested, disabled }: {
  icon?: number; name: string; text?: string; checked: boolean; onChange: (v: boolean) => void; label: string; children?: ReactNode; nested?: boolean; disabled?: boolean;
}) {
  return (
    <div className={`flex items-center gap-2 py-1 ${nested ? "pl-6" : ""}`}>
      <label className={`flex min-w-0 flex-1 items-center gap-2 ${disabled ? "opacity-50" : "cursor-pointer"}`}>
        <PixelCheckbox aria-label={label} checked={checked} disabled={disabled} onChange={onChange} />
        <GameIcon id={icon} size={24} className="rounded-sm" />
        <span className="min-w-0 flex-1 text-sm leading-tight">
          {name}
          {text && <span className="block text-xs text-muted-foreground">{text}</span>}
        </span>
      </label>
      {children}
    </div>
  );
}

function LevelSelect({ label, max, value, onChange }: { label: string; max: number; value: number; onChange: (v: number) => void }) {
  return <PixelSelect className="w-20 shrink-0" aria-label={label} value={value} options={Array.from({ length: max }, (_, i): [number, string] => [i + 1, `${i + 1} ур.`])} onChange={onChange} />;
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <div className="flex flex-col">
    <span className="text-xs text-muted-foreground">{title}</span>
    {children}
  </div>
);

function MemberCard({ m, index, name, state, squad, fight, onChange, onRemove, startOpen }: {
  m: SquadMember; index: number; name: string; state: CalcState; squad: Squad; fight: FightOptions; onChange: (m: SquadMember) => void; onRemove: () => void; startOpen: boolean;
}) {
  const [open, setOpen] = useState(startOpen);
  const own = m.classId === state.classId;
  const others = squad.members.length;
  const skills = squadSkillsOf(m.classId), talents = squadTalentsOf(m.classId), debuffs = squadDebuffsOf(m.classId);
  const label = (x: string) => `${name} ${index + 1}: ${x}`;
  const patch = (p: Partial<SquadMember>) => onChange({ ...m, ...p });
  const talentRow = (t: SquadTalent, nested: boolean, disabled = false) => (
    <Row
      key={t.id} nested={nested} disabled={disabled} icon={nested ? undefined : t.icon} name={t.name} label={label(t.name)} checked={m.talents.includes(t.id)}
      text={t.note ?? gainText(t.gives.map(([target, value]) => ({ target, value })))} onChange={() => patch({ talents: toggle(m.talents, t.id) })}
    />
  );
  const count = Object.keys(own ? {} : m.skills).length + m.talents.length + Object.keys(m.debuffs).length + m.relics.length + m.books.length + (m.pet ? 1 : 0);
  const all = () =>
    patch({
      skills: newSquadMember(m.classId).skills, talents: talents.map((t) => t.id), debuffs: Object.fromEntries(debuffs.map((d) => [d.id, m.debuffs[d.id] ?? SKILL_ARGS[d.gameId]!.levels])),
    });
  const pet = petById(m.pet);
  return (
    <article className="surface flex flex-col gap-2 p-3" aria-label={label("соотрядник")}>
      <div className="flex items-center gap-2">
        <button type="button" className="min-w-0 flex-1 cursor-pointer text-left" aria-expanded={open} onClick={() => setOpen(!open)}>
          <span className="font-semibold">{name}</span>
          <span className="block text-xs text-muted-foreground">включено: {count}</span>
        </button>
        <Button size="sm" variant="secondary" onClick={() => setOpen(!open)}>{open ? "Свернуть" : "Настроить"}</Button>
        <Button size="sm" variant="secondary" aria-label={label("убрать из отряда")} onClick={onRemove}>✕</Button>
      </div>
      {open && (
        <div className="flex flex-col gap-3">
          <div className="flex gap-2">
            <Button size="xs" variant="secondary" onClick={all}>Все навыки и таланты</Button>
            <Button size="xs" variant="secondary" onClick={() => onChange({ classId: m.classId, skills: {}, talents: [], debuffs: {}, relics: [], books: [] })}>Снять всё</Button>
          </div>
          {own && skills.length > 0 && <Hint>Бафы своего класса не складываются с вашими: их уже применяет ротация.</Hint>}
          {!own && skills.length > 0 && (
            <Group title="Бафы">
              {skills.map((s) => {
                const level = m.skills[s.game] ?? 0, max = SKILL_ARGS[s.game]!.levels;
                const off = s.needs && !m.talents.includes(s.needs);
                return (
                  <div key={s.game}>
                    <Row
                      icon={SKILL_ARGS[s.game]!.icon} name={s.name} label={label(s.name)} checked={level > 0}
                      text={off ? "на группу не действует без таланта «Озарение истиной»" : gainText(squadSkillGains(s, level || max, others, m.talents))}
                      onChange={(on) => {
                        const next = { ...m.skills };
                        if (on) next[s.game] = max;
                        else delete next[s.game];
                        patch({ skills: next });
                      }}
                    >
                      {level > 0 && <LevelSelect label={label(`${s.name}, уровень`)} max={max} value={level} onChange={(l) => patch({ skills: { ...m.skills, [s.game]: l } })} />}
                    </Row>
                    {talents.filter((t) => t.skill === s.game).map((t) => talentRow(t, true, !level))}
                  </div>
                );
              })}
            </Group>
          )}
          {talents.some((t) => !t.skill) && <Group title="Таланты на группу">{talents.filter((t) => !t.skill).map((t) => talentRow(t, false))}</Group>}
          {debuffs.length > 0 && (
            <Group title="Дебаффы на цели">
              {debuffs.map((d) => {
                const level = m.debuffs[d.id] ?? 0, max = SKILL_ARGS[d.gameId]!.levels;
                return (
                  <Row
                    key={d.id} icon={SKILL_ARGS[d.gameId]!.icon} name={d.name} label={label(d.name)} text={debuffText(d, level || max)} checked={level > 0}
                    onChange={(on) => {
                      const next = { ...m.debuffs };
                      if (on) next[d.id] = max;
                      else delete next[d.id];
                      patch({ debuffs: next });
                    }}
                  >
                    {level > 0 && <LevelSelect label={label(`${d.name}, уровень`)} max={max} value={level} onChange={(l) => patch({ debuffs: { ...m.debuffs, [d.id]: l } })} />}
                  </Row>
                );
              })}
            </Group>
          )}
          {GROUP_RELIC_CLASSES.includes(m.classId) && (
            <Group title="Реликвии на группу">
              {RELIC_IDS.map((id) => {
                const r = GAME_RELIC_DEFS.find((x) => x.gameId === id)!;
                const v = Math.round(groupRelicPercent(id, others + 1) * 10) / 10;
                return (
                  <Row key={id} icon={r.gameIcon} name={r.name} label={label(r.name)} checked={m.relics.includes(id)} onChange={() => patch({ relics: toggle(m.relics, id) })}
                    text={GROUP_RELICS[id] === "baseDamage" ? `урон базовых атакующих навыков +${v}%` : `крит. урон навыков +${v}%`} />
                );
              })}
            </Group>
          )}
          <Group title="Внеклассовые учебники на группу">
            {BOOK_IDS.map((id) => {
              const g = groupBookGain(id, fight.enemies, fight.groupHp, others + 1);
              return (
                <Row key={id} icon={gameBook(id)!.icon} name={gameBook(id)!.name} label={label(gameBook(id)!.name)} checked={m.books.includes(id)} onChange={() => patch({ books: toggle(m.books, id) })}
                  text={id === 947 ? `пронзающая атака до +${g!.value}%, когда вся группа под «Яростью»` : g ? gainText([g]) : `сейчас 0: ${GROUP_BOOKS[id]!.kind === "crowd" ? "нужно 5 противников" : "здоровье группы выше порога"}`} />
              );
            })}
          </Group>
          <Group title="Питомец: действуют навыки на группу">
            <div className="flex items-center gap-2 py-1">
              <GameIcon id={pet?.id} size={24} className="rounded-sm" />
              <PixelSelect className="w-full max-w-72" aria-label={label("питомец")} value={pet?.id ?? 0} options={GROUP_PETS}
                onChange={(id) => {
                  const next = { ...m };
                  if (id) next.pet = id;
                  else delete next.pet;
                  onChange(next);
                }} />
            </div>
            {pet?.skills.filter(([id]) => PET_EFFECTS[id]?.group).map(([id, level]) => (
              <span key={id} className="text-xs text-muted-foreground">{PET_SKILLS[id]!.name}. {petSkillText(id, level)}</span>
            ))}
          </Group>
        </div>
      )}
    </article>
  );
}

export function SquadSettings({ state }: { state: CalcState }) {
  const { fight, set } = useOptimizer();
  const [added, setAdded] = useState(-1);
  const squad = normalizeSquad(fight.squad, state.classId);
  const save = (p: Partial<Squad>) => set({ fight: { ...fight, squad: { ...squad, ...p } } });
  const classes = squadClasses(state.classId);
  const nameOf = (id: string) => classes.find((c) => c.id === id)?.name ?? id;
  return (
    <section className="flex flex-col gap-3" aria-label="Отряд">
      <SectionTitle
        aside={
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <PixelCheckbox aria-label="Учитывать отряд" checked={squad.on} onChange={(on) => save({ on })} />
            Учитывать
          </label>
        }
      >
        Отряд
      </SectionTitle>
      {squad.on && (
        <>
          <Hint>Добавьте классы из группы и отметьте, что у них есть. Одинаковые эффекты не складываются, берётся сильнейший.</Hint>
          <div className="grid items-start gap-3 lg:grid-cols-2">
            {squad.members.map((m, i) => (
              <MemberCard
                key={`${i}:${m.classId}:${squad.members.length}`} m={m} index={i} name={nameOf(m.classId)} state={state} squad={squad} fight={fight} startOpen={i === added}
                onChange={(next) => save({ members: squad.members.map((x, k) => (k === i ? next : x)) })}
                onRemove={() => {
                  setAdded(-1);
                  save({ members: squad.members.filter((_, k) => k !== i) });
                }}
              />
            ))}
          </div>
          {squad.members.length < SQUAD_MAX && (
            <PixelSelect
              className="w-full max-w-72" aria-label="Добавить класс в отряд" value="" options={[["", "+ Добавить класс…"], ...classes.map((c): [string, string] => [c.id, c.name])]}
              onChange={(id) => {
                if (!id) return;
                setAdded(squad.members.length);
                save({ members: [...squad.members, newSquadMember(id)] });
              }}
            />
          )}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <Field label="Бафы висят, % времени" hint="Для бафов с длительностью. В записях рейдов от 71% у «Глаза дракона» до 92% у «Помощи богов». Навыки постоянного действия считаются всегда.">
              {(id) => <NumberField id={id} min={0} max={100} value={squad.uptime} onChange={(v) => save({ uptime: Math.min(100, Math.max(0, v)) })} />}
            </Field>
            <Field label="Тотемов скарабея" hint={`Каждый +3% урона, не больше ${SCARAB_MAX}.`}>
              {(id) => <NumberField id={id} min={0} max={SCARAB_MAX} value={squad.scarabs} onChange={(v) => save({ scarabs: Math.min(SCARAB_MAX, Math.max(0, Math.round(v))) })} />}
            </Field>
            <label className="flex cursor-pointer items-center gap-2 self-end pb-2 text-sm">
              <PixelCheckbox aria-label="Тотем стервятника" checked={squad.vulture} onChange={(vulture) => save({ vulture })} />
              Тотем стервятника
              <InfoHint text="Сила критического урона +30%." />
            </label>
          </div>
        </>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field label="Противников в бою" hint="От этого зависят групповые учебники, свои и соотрядников. Урон всё равно считается по одной цели.">
          {(id) => <NumberField id={id} min={1} max={30} value={fight.enemies} onChange={(v) => set({ fight: { ...fight, enemies: Math.min(30, Math.max(1, Math.round(v))) } })} />}
        </Field>
        <Field label="Здоровье группы, %" hint="Для «Незримой ловкости» и «Тактической силы»: среднее за бой.">
          {(id) => <NumberField id={id} min={1} max={100} value={fight.groupHp} onChange={(v) => set({ fight: { ...fight, groupHp: Math.min(100, Math.max(1, v)) } })} />}
        </Field>
      </div>
    </section>
  );
}
