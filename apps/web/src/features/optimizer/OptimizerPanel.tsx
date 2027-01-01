/*
 * «Оптимизатор»: урон сборки в минуту в модели боя с одной целью и варианты экипировки, кристаллов и прокачки,
 * которые дают больше (@wscalc/calc, optimizer). Меняются только они: бафы, расходники, навыки гильдии, замок и
 * учебники берутся из сборки такими, какие отмечены, и новые не предлагаются.
 */
import { useState, type ReactNode } from "react";
import {
  CHARACTER_PARAMS, GEAR_SLOTS, GUILD_SKILLS, guildSkillLevel, levelsOf, manualLevelSkills, petById, pickEnchantOf, RAID_BOSSES, ROTATION_SKILLS, SKILL_ARGS, skillPointsAt, spentPoints, WS_CLASSES, WS_POTION_OPTIONS,
  type BuildVariant, type CalcState, type EquipmentIndex, type GearPick,
} from "@wscalc/calc";
import { GameIcon } from "@/components/GameIcon";
import { ChoiceRow, Field, Hint, InfoHint, NumberField, PixelCheckbox, SectionTitle, Stepper } from "@/components/form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useGameTrees } from "@/data/game";
import { useCalc, useCalcState } from "@/state/store";
import { useEquipment } from "../equipment/data";
import { SquadSettings } from "./SquadSettings";
import { applyVariant, manualLevels, toggled, useOptimizer } from "./store";

const fmt = (n: number) => Math.round(n).toLocaleString("ru-RU");
const round1 = (n: number) => Math.round(n * 10) / 10;
const BOSSES = [...Object.entries(RAID_BOSSES).map(([id, b]) => ({ id, label: b.name })), { id: "build", label: "Из блока «Цель»" }];
const PLACES = [{ id: "land", label: "Обычная земля" }, { id: "water", label: "Под водой" }, { id: "sand", label: "Пески Альмахада" }];
const DURATIONS = [["60", "1 мин"], ["180", "3 мин"], ["300", "5 мин"]] as const;

/** Что из бафов сборки участвует в расчёте — словами */
function includedBuffs(s: CalcState): string[] {
  const b = s.buffInputs, out: string[] = [];
  const potion = WS_POTION_OPTIONS.find((o) => o.id === b.potion.optionId);
  if (potion && potion.id !== "none") out.push(`зелье ${potion.name}`);
  if (b.scroll.value) out.push(`свиток ${b.scroll.value}${b.scroll.mode === "percent" ? "%" : ""}`);
  const guild = GUILD_SKILLS.filter((g) => guildSkillLevel(s, g.id));
  if (guild.length) out.push(`навыки гильдии: ${guild.length}`);
  if (b.castle.stacks) out.push(`замок ×${b.castle.stacks}`);
  if (b.battle.active) out.push("битва");
  const group = Object.values(b.groupBuffs).filter(Boolean).length;
  if (group) out.push(`бафы группы: ${group}`);
  const pet = petById(s.pet);
  if (pet) out.push(`питомец ${pet.name}`);
  const books = Object.keys(s.books ?? {}).length;
  if (books) out.push(`учебники: ${books}`);
  return out;
}

function Check({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <PixelCheckbox aria-label={label} checked={checked} onChange={onChange} />
      <span>{label}</span>
      {hint && <InfoHint text={hint} />}
    </label>
  );
}

function FightSettings() {
  const { fight, set } = useOptimizer();
  const patch = (p: Partial<typeof fight>) => set({ fight: { ...fight, ...p } });
  const extra = (p: Partial<typeof fight.extra>) => patch({ extra: { ...fight.extra, ...p } });
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>Бой</SectionTitle>
      <ChoiceRow label="Длительность боя" items={DURATIONS.map(([id, label]) => ({ id, label }))} value={String(fight.duration)} onChange={(d) => patch({ duration: Number(d) })} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field label="Темп, сек. на навык" hint="Время от одного применения до следующего. Предел игры около 1.5 сек., в записях боёв выходит 1.6–1.65.">
          {(id) => <NumberField id={id} min={1} max={5} step={0.05} value={fight.pace} onChange={(v) => patch({ pace: Math.min(5, Math.max(1, v)) })} />}
        </Field>
        <Field label="Урон питомцев в сек." hint="Сколько питомец бьёт сам: средний урон в секунду из ddmeter. Прибавляется к итогу, на выбор вещей не влияет. Бафы питомца считаются отдельно: он выбирается на вкладке «Бафы».">
          {(id) => <NumberField id={id} min={0} value={fight.petDps} onChange={(v) => patch({ petDps: Math.max(0, v) })} />}
        </Field>
        <Field label="Уклонение цели, %" hint="Сколько ударов цель избегает без «Точности». При 0 точность урона не прибавляет.">
          {(id) => <NumberField id={id} min={0} max={100} value={fight.dodge} onChange={(v) => patch({ dodge: Math.min(100, Math.max(0, v)) })} />}
        </Field>
        <Field label="Крит дополнительно, %" hint="Прибавка к «Критическому удару», которой нет ни в сборке, ни в отряде: еда и прочее.">
          {(id) => <NumberField id={id} value={fight.extra.crit} onChange={(v) => extra({ crit: v })} />}
        </Field>
        <Field label="Перезарядка дополнительно, %">{(id) => <NumberField id={id} value={fight.extra.cooldown} onChange={(v) => extra({ cooldown: v })} />}</Field>
        <Field label="Скорость атаки дополнительно, %">{(id) => <NumberField id={id} value={fight.extra.attackSpeed} onChange={(v) => extra({ attackSpeed: v })} />}</Field>
      </div>
      <ChoiceRow label="Защита цели" items={BOSSES} value={fight.boss} onChange={(b) => patch({ boss: b as typeof fight.boss })} />
      <span className="text-xs text-muted-foreground">
        {fight.boss === "build"
          ? "Защита берётся из блока «Цель»."
          : `По записям рейдов: пронзающая атака там в среднем бьёт в ${RAID_BOSSES[fight.boss]!.pierce.toLocaleString("ru-RU")} раза сильнее обычной. Для вашей пробивной способности множитель считается отдельно, он в «Подробнее».`}
      </span>
      <ChoiceRow label="Где бой" items={PLACES} value={fight.place} onChange={(p) => patch({ place: p as typeof fight.place })} />
      {fight.place === "sand" && (
        <Field label="Устойчивость монстра, %" className="max-w-56" hint="«Истощающий зной» снижает её, но не ниже нуля. Сколько её у боссов песков, в записях пока не измерено; при 0 зной урона не прибавляет.">
          {(id) => <NumberField id={id} min={0} max={60} value={fight.resilience} onChange={(v) => patch({ resilience: Math.min(60, Math.max(0, v)) })} />}
        </Field>
      )}
    </section>
  );
}

function SkillSettings({ state }: { state: CalcState }) {
  const o = useOptimizer();
  const levels = levelsOf(state, o.levels);
  const manual = new Set(manualLevelSkills(state.classId).map((s) => s.game));
  const spent = spentPoints(levels);
  const byLevel = skillPointsAt(state.stats.level || 1);
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>Прокачка навыков</SectionTitle>
      <Check label="Подбирать прокачку" checked={o.trainSkills} onChange={(v) => o.set({ trainSkills: v })} />
      {o.trainSkills && (
        <>
          <Field label="Очков навыков" className="max-w-56" hint={`Очки на навыки из списка ниже. В сборке вложено ${spent}, на ${state.stats.level || 1} уровне персонажа всего ${byLevel}. Экспертным навыкам достаются только очки сверх 10 в базовых.`}>
            {(id) => <NumberField id={id} min={0} max={60} value={o.points ?? spent} onChange={(v) => o.set({ points: Math.max(0, Math.round(v)) })} />}
          </Field>
          <span className="text-xs text-muted-foreground">Отметьте навыки, уровень которых менять нельзя:</span>
        </>
      )}
      <ul className="grid gap-1.5 sm:grid-cols-2">
        {(ROTATION_SKILLS[state.classId ?? ""] ?? []).map((s) => (
          <li key={s.game} className="surface flex items-center gap-2 px-2 py-1.5 text-sm">
            {o.trainSkills && (
              <PixelCheckbox aria-label={`${s.name}: не менять уровень`} checked={o.lockedSkills.includes(s.game)} onChange={() => o.set({ lockedSkills: toggled(o.lockedSkills, s.game) })} />
            )}
            <GameIcon id={SKILL_ARGS[s.game]!.icon} size={24} className="rounded-sm" />
            <span className="min-w-0 flex-1 truncate" title={s.name}>{s.name}</span>
            {manual.has(s.game) ? (
              <Stepper label={`${s.name}: уровень`} min={1} max={SKILL_ARGS[s.game]!.levels} value={levels[s.game]!} onChange={(l) => o.set({ levels: { ...o.levels, [s.game]: l } })} />
            ) : (
              <span className="tabular-nums text-muted-foreground">{levels[s.game]} / {SKILL_ARGS[s.game]!.levels}</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

function GearSettings({ state, idx }: { state: CalcState; idx: EquipmentIndex }) {
  const o = useOptimizer();
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>Экипировка</SectionTitle>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        <Check label="Не менять вид оружия" checked={o.keepWeapon} onChange={(v) => o.set({ keepWeapon: v })} />
        <Check
          label="Великие кристаллы везде"
          hint="Без отметки новый кристалл великий только там, где великий стоит сейчас: сравнение идёт при тех же вложениях."
          checked={o.greatCrystals}
          onChange={(v) => o.set({ greatCrystals: v })}
        />
      </div>
      <span className="text-xs text-muted-foreground">Не трогать:</span>
      <div className="flex flex-wrap gap-1.5">
        {GEAR_SLOTS.filter((s) => s != null).map((s) => {
          const item = state.gear?.[s.id] && idx.item(state.gear[s.id]!.item);
          const locked = o.lockedSlots.includes(s.id);
          return (
            <Button key={s.id} size="xs" variant={locked ? "default" : "secondary"} aria-pressed={locked} title={item ? item[1] : "пусто"} onClick={() => o.set({ lockedSlots: toggled(o.lockedSlots, s.id) })}>
              {s.name}
              {s.id === 11 || s.id === 13 ? " 2" : ""}
            </Button>
          );
        })}
      </div>
      {o.excluded.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-muted-foreground">Не предлагать:</span>
          {o.excluded.map((id) => (
            <Button key={id} size="xs" variant="secondary" title="Вернуть" onClick={() => o.set({ excluded: toggled(o.excluded, id) })}>
              {idx.item(id)?.[1] ?? id} ✕
            </Button>
          ))}
        </div>
      )}
    </section>
  );
}

function pickText(idx: EquipmentIndex, pick: GearPick | undefined): { name: string; crystal: string } {
  const row = pick && idx.item(pick.item);
  if (!pick || !row) return { name: "пусто", crystal: "" };
  const c = pickEnchantOf(idx, pick, "crystal");
  return { name: `${row[1]} +${pick.upgrade}`, crystal: c ? `${idx.enchant(c.id)!.name}${c.great ? " (великий)" : ""}` : "без кристалла" };
}

function SkillLine({ classId, games }: { classId: string | null; games: number[] }) {
  const byId = new Map((ROTATION_SKILLS[classId ?? ""] ?? []).map((s) => [s.game, s]));
  return (
    <ol className="flex flex-wrap items-center gap-1">
      {games.map((g, i) => (
        <li key={i} title={byId.get(g)?.name}>
          <GameIcon id={SKILL_ARGS[g]?.icon} size={24} className="rounded-sm" />
          <span className="sr-only">{byId.get(g)?.name}</span>
        </li>
      ))}
    </ol>
  );
}

function VariantCard({ v, source, idx, classId, children }: { v: BuildVariant; source: BuildVariant; idx: EquipmentIndex; classId: string | null; children?: ReactNode }) {
  const o = useOptimizer();
  const [open, setOpen] = useState(false);
  const gain = (v.plan.result.total / source.plan.result.total - 1) * 100;
  const skills = ROTATION_SKILLS[classId ?? ""] ?? [];
  const calcSkills = WS_CLASSES.find((c) => c.id === classId)?.skills ?? [];
  const nameOf = (id: string) => (id === "auto" ? "Автоатаки" : id === "pet" ? "Питомцы" : skills.find((s) => s.skill === id)?.name ?? calcSkills.find((s) => s.id === id)?.name ?? id);
  const shifts = CHARACTER_PARAMS.map((p) => ({ p, d: (v.totals[p.id] ?? 0) - (source.totals[p.id] ?? 0) })).filter(({ p, d }) => Math.abs(d) >= (p.percent ? 0.1 : 1));
  const order = v.plan.policy.order.filter((g) => v.plan.result.casts[g]);
  return (
    <article aria-label={v.title} data-variant={v.id} className="surface flex flex-col gap-3 p-3">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h4 className="font-semibold">{v.title}</h4>
        <span className="text-lg font-bold text-primary tabular-nums" data-dpm>{fmt(v.plan.result.dpm)}</span>
        <span className="text-xs text-muted-foreground">урона в минуту</span>
        {v.id !== "source" && <Badge variant="outline" className="tabular-nums">{gain >= 0 ? "+" : ""}{round1(gain)}%</Badge>}
      </div>

      {v.changed.length > 0 && (
        <ul className="flex flex-col gap-2 text-sm">
          {v.changed.map((slot) => {
            const was = pickText(idx, source.gear[slot]), now = pickText(idx, v.gear[slot]);
            const same = source.gear[slot]?.item === v.gear[slot]?.item;
            const row = v.gear[slot] && idx.item(v.gear[slot]!.item);
            return (
              <li key={slot} className="flex items-start gap-2">
                <GameIcon id={row?.[5]} size={32} className="rounded-sm" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs text-muted-foreground">{GEAR_SLOTS.find((s) => s?.id === slot)?.name}</div>
                  {!same && <div><span className="font-medium">{now.name}</span>{row ? <span className="text-muted-foreground">, {row[4]} ур.</span> : null}</div>}
                  <div className={same ? "" : "text-xs text-muted-foreground"}>{now.crystal}</div>
                  <div className="text-xs text-muted-foreground">вместо: {same ? was.crystal : `${was.name}${was.crystal ? `, ${was.crystal}` : ""}`}</div>
                </div>
                {!same && row && (
                  <Button size="xs" variant="secondary" title="Такой вещи не достать: убрать из следующего подбора" onClick={() => o.set({ excluded: toggled(o.excluded, row[0]) })}>
                    {o.excluded.includes(row[0]) ? "исключено" : "нет в доступе"}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {shifts.length > 0 && (
        <div className="flex flex-col gap-1 text-sm">
          <span className="text-xs text-muted-foreground">Что изменится в параметрах</span>
          <ul className="flex flex-wrap gap-x-4 gap-y-1">
            {shifts.map(({ p, d }) => (
              <li key={p.id} className="whitespace-nowrap">
                {p.name} <span className={`tabular-nums ${d < 0 ? "text-destructive" : "text-primary"}`}>{d > 0 ? "+" : "−"}{p.percent ? `${round1(Math.abs(d))}%` : fmt(Math.abs(d))}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="flex flex-col gap-1 text-sm">
        <span className="text-xs text-muted-foreground">Порядок навыков: применять первый готовый слева</span>
        <SkillLine classId={classId} games={order} />
      </div>

      <div className="flex flex-wrap gap-2">
        {children}
        <Button size="sm" variant="secondary" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Свернуть" : "Подробнее"}</Button>
      </div>

      {open && (
        <div className="grid gap-4 text-sm sm:grid-cols-2">
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Прокачка</span>
            {skills.map((s) => (
              <div key={s.game} className="flex justify-between gap-2">
                <span>{s.name}</span>
                <span className="tabular-nums">
                  {v.levels[s.game] !== source.levels[s.game] && <span className="text-muted-foreground">{source.levels[s.game]} → </span>}
                  {v.levels[s.game]}
                </span>
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Доля урона</span>
            {Object.entries(v.plan.result.bySource).sort((a, b) => b[1] - a[1]).map(([id, x]) => (
              <div key={id} className="flex justify-between gap-2">
                <span>{nameOf(id)}</span>
                <span className="tabular-nums">{round1((x / v.plan.result.total) * 100)}%</span>
              </div>
            ))}
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Параметры в бою</span>
            {([
              ["Критический удар", `${round1(v.params.crit)}%${v.params.crit > v.params.critCap ? ` (предел ${v.params.critCap}%)` : ""}`],
              ["Перезарядка навыков", `${round1(v.params.cooldown)}%`],
              ["Пробивная способность", `${round1(v.params.penetration)}%${v.params.penetration > v.params.penetrationCap ? ` (предел ${v.params.penetrationCap}%)` : ""}`],
              ["Точность", `${round1(v.params.accuracy)}%${v.params.accuracyBuffed > v.params.accuracy ? ` (с навыками ${round1(v.params.accuracyBuffed)}%)` : ""}`],
              ["Пронзающая атака", `${round1(v.params.piercing)}%, удар ×${v.params.pierceGain.toFixed(2)}`],
              ["Скорость атаки", `${round1(v.params.attackSpeed)}%`],
              ["Ярость", `${round1(v.params.rage)}%`],
              ["Содействие", `${round1(v.params.assistance)}%`],
              ["Подчинение", `${round1(v.params.subjugation)}%`],
            ] as const).map(([k, x]) => (
              <div key={k} className="flex justify-between gap-2"><span>{k}</span><span className="tabular-nums">{x}</span></div>
            ))}
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">Применений за бой</span>
            {order.map((g) => (
              <div key={g} className="flex justify-between gap-2">
                <span>{skills.find((s) => s.game === g)?.name}</span>
                <span className="tabular-nums">{Math.round(v.plan.result.casts[g]!)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}

export function OptimizerPanel() {
  const state = useCalcState();
  const mutate = useCalc((x) => x.mutate);
  const { idx, error: loadError } = useEquipment();
  const { ready } = useGameTrees();
  const o = useOptimizer();
  const { result, progress } = o;
  const classId = o.computedFor?.classId ?? state.classId;
  const buffs = includedBuffs(state);
  const noDefence = o.fight.boss === "build" && !state.targetStats.physDef && !state.targetStats.magicDef;
  const stale = result && o.computedFor !== state;

  if (loadError) return <Hint>Справочник экипировки не загрузился: {loadError}</Hint>;
  if (!idx || !ready) return <Hint>Загрузка справочника…</Hint>;

  return (
    <div className="flex flex-col gap-6">
      <Hint>
        Считает урон сборки в минуту по одной цели и подбирает вещи, кристаллы, прокачку и порядок навыков, с которыми он выше.
        Бафы, расходники, гильдия, замок, учебники и питомец остаются как в сборке: чего не отмечено, то не предлагается.
      </Hint>
      <div className="surface flex flex-col gap-1 p-3 text-sm">
        <span>Из сборки учтено: {buffs.length ? buffs.join(", ") : "бафов и расходников нет"}.</span>
        {noDefence && <span className="text-muted-foreground">У цели не задана защита, поэтому «Пробивная способность» ничего не даёт. Для рейдового босса выберите рейд ниже.</span>}
      </div>
      <FightSettings />
      <SquadSettings state={state} />
      <SkillSettings state={state} />
      <GearSettings state={state} idx={idx} />

      <div className="flex flex-wrap items-center gap-3">
        {progress ? (
          <>
            <Button variant="secondary" onClick={o.stop}>Остановить</Button>
            <div className="flex min-w-48 flex-1 flex-col gap-1" role="status">
              <span className="text-sm">{progress.stage}…</span>
              <progress className="h-1.5 w-full accent-primary" aria-label="Ход подбора" value={progress.done} max={progress.total} />
            </div>
          </>
        ) : (
          <Button onClick={() => o.start(state, idx)}>{result ? "Подобрать заново" : "Подобрать"}</Button>
        )}
      </div>
      {o.error && <Hint>Не получилось посчитать: {o.error}</Hint>}

      {result && (
        <section className="flex flex-col gap-3" aria-label="Результат подбора">
          <SectionTitle>Результат</SectionTitle>
          {stale && <Hint>Сборка с тех пор изменилась. Числа ниже относятся к прежней.</Hint>}
          <VariantCard v={result.source} source={result.source} idx={idx} classId={classId} />
          {[...(result.retrained ? [result.retrained] : []), ...result.variants].map((v) => (
            <VariantCard key={v.id} v={v} source={result.source} idx={idx} classId={classId}>
              <Button
                size="sm"
                disabled={state.classId !== classId}
                onClick={() => {
                  mutate((s) => applyVariant(s, v, idx));
                  o.set({ levels: { ...o.levels, ...manualLevels(classId, v.levels) } });
                }}
              >
                Применить к сборке
              </Button>
            </VariantCard>
          ))}
          {!result.variants.length && <Hint>Вещей и кристаллов лучше нынешних не нашлось.</Hint>}

          <SectionTitle>Что сейчас прибавляет больше урона</SectionTitle>
          <ul className="surface grid gap-x-6 gap-y-1 p-3 text-sm sm:grid-cols-2">
            {result.weights.filter((w) => w.gain > 0).map((w) => (
              <li key={w.param} className="flex justify-between gap-2">
                <span>{w.name} +{w.step}{w.percent ? "%" : ""}</span>
                <span className="tabular-nums">+{round1(w.gain)}%</span>
              </li>
            ))}
          </ul>
          {result.weights.some((w) => !w.gain) && (
            <Hint>
              В этом бою урона не прибавляют: {result.weights.filter((w) => !w.gain).map((w) => w.name).join(", ")}. Причина — предел
              параметра, место боя, цель или то, что у сборки нет навыков, которые от него зависят.
            </Hint>
          )}
          <Hint>
            Не учтено: энергия, реликвии со срабатыванием, штраф второй руки, активные навыки серий и промахи из-за движения.
            Где взять вещь, в базе игры не указано: недоступные отмечайте «нет в доступе». Разница меньше 1–2% в пределах точности модели.
          </Hint>
        </section>
      )}
    </div>
  );
}
