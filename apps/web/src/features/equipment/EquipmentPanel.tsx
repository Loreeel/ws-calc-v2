/*
 * Вкладка «Экипировка»: предметы из игры по ячейкам, как в окне персонажа. Для предмета — усиление (+N)
 * и двое чар (обычные или великие). Урон предмета сразу пишется в ячейку сетки ДД на вкладке «Основная»;
 * остальные бонусы показываются сводкой.
 */
import { useMemo, useState } from "react";
import {
  ARMOR_NAMES,
  GEAR_SLOTS,
  ITEM_TYPE,
  MAX_UPGRADE,
  WEAPON_NAMES,
  charmLevels,
  charmsFor,
  classGear,
  enchantFits,
  enchantValue,
  fitsSlot,
  hasGreat,
  isWeapon,
  pickBonuses,
  setBonusLines,
  setCharm,
  setGearPick,
  sumBonuses,
  type EquipmentIndex,
  type GearPick,
  type GearSlot,
  type ItemRow,
} from "@wscalc/calc";
import { GameIcon } from "@/components/GameIcon";
import { Field, Hint, NumberField, PixelCheckbox, PixelSelect, SectionTitle } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useCalc, useCalcState } from "@/state/store";
import { bonusName, formatBonus, useEquipment } from "./data";

/** Сколько предметов показывать в списке выбора (дальше — уточнять поиском) */
const LIST_LIMIT = 120;

function itemKind(row: ItemRow): string {
  if (isWeapon(row)) return WEAPON_NAMES[row[3]] ?? "Оружие";
  if (row[2] === ITEM_TYPE.shield) return "Щит";
  return ARMOR_NAMES[row[3]] ?? "";
}

/** Первый бонус предмета — тот, что растёт с усилением */
function mainBonus(idx: EquipmentIndex, row: ItemRow): string {
  const b = row[6][0];
  return b == null ? "" : `${bonusName(idx, b)} ${formatBonus(idx, b, row[7][0]! / 100)}`;
}

function BonusList({ idx, pick }: { idx: EquipmentIndex; pick: GearPick }) {
  const lines = pickBonuses(idx, pick, useCalcState().charms);
  const total = sumBonuses(lines);
  return (
    <ul className="flex flex-col gap-0.5 text-sm">
      {[...total].map(([bonus, { value, exact }]) => {
        const parts = lines.filter((l) => l.bonus === bonus);
        const title = parts
          .map((l) => `${l.source === "item" ? "предмет" : l.source === "upgrade" ? `усиление +${pick.upgrade}` : l.source === "talent" ? "талант «Закалённое …»" : "чары"}:${formatBonus(idx, bonus, l.value)}${l.exact ? "" : " (≈)"}`)
          .join("\n");
        return (
          <li key={bonus} className="flex justify-between gap-3" title={title}>
            <span className="text-muted-foreground">{bonusName(idx, bonus)}</span>
            <span className={cn("tabular-nums", parts.some((p) => p.source !== "item") && "text-primary")}>
              {exact ? "" : "≈ "}
              {formatBonus(idx, bonus, value)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function SlotDialog({ idx, slot }: { idx: EquipmentIndex; slot: GearSlot }) {
  const state = useCalcState();
  const mutate = useCalc((x) => x.mutate);
  const pick = state.gear?.[slot.id];
  const gear = classGear(idx.data, state.classId);
  const mainHand = slot.id === 4 && state.gear?.[2] ? idx.item(state.gear[2].item) : null;
  const [query, setQuery] = useState("");
  const [minLevel, setMinLevel] = useState(Math.max(1, (state.stats.level ?? 34) - 6));

  const candidates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return idx.data.items.filter(
      (r) => r[4] >= minLevel && fitsSlot(r, slot.id, gear, mainHand) && (!q || r[1].toLowerCase().includes(q)),
    );
  }, [idx, slot.id, gear, mainHand, query, minLevel]);

  const set = (next: GearPick | null) => mutate((s) => setGearPick(s, slot.id, next, idx));
  const row = pick ? idx.item(pick.item) : undefined;
  const enchantOptions = row ? idx.data.enchants.filter((e) => enchantFits(e, row)) : [];

  return (
    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
      <DialogHeader>
        <DialogTitle className="text-xl font-medium text-primary">{slot.name}</DialogTitle>
        <DialogDescription>
          {gear ? "Показаны предметы, которые может носить класс." : "Класс не выбран — показаны все предметы."}
        </DialogDescription>
      </DialogHeader>

      {row && pick && (
        <section className="surface flex flex-col gap-3 p-3">
          <div className="flex items-center gap-3">
            <GameIcon id={row[5]} size={32} />
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{row[1]}</div>
              <div className="text-xs text-muted-foreground">
                {itemKind(row)} · ур. {row[4]}
              </div>
            </div>
            <Button type="button" variant="secondary" size="sm" onClick={() => set(null)}>
              Снять
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-[6rem_1fr_1fr]">
            <Field label="Усиление">
              {() => (
                <PixelSelect
                  aria-label="Усиление"
                  value={pick.upgrade}
                  options={Array.from({ length: MAX_UPGRADE + 1 }, (_, n) => [n, n ? `+${n}` : "нет"] as const)}
                  onChange={(upgrade) => set({ ...pick, upgrade })}
                />
              )}
            </Field>
            {[0, 1].map((i) => {
              const cur = pick.enchants[i] ?? null;
              const e = cur ? idx.enchant(cur.id) : undefined;
              const setEnchant = (next: GearPick["enchants"][number]) => {
                const enchants = [pick.enchants[0] ?? null, pick.enchants[1] ?? null];
                enchants[i] = next;
                set({ ...pick, enchants });
              };
              return (
                <Field key={i} label={`Чары ${i + 1}`}>
                  {() => (
                    <div className="flex flex-col gap-1">
                      <PixelSelect
                        aria-label={`Чары ${i + 1}`}
                        value={cur?.id ?? 0}
                        options={[
                          [0, "нет"] as const,
                          ...enchantOptions.map((x) => {
                            const v = enchantValue(x, row, false, charmLevels(idx.data, x, row, state.charms));
                            return [x.id, `${bonusName(idx, x.bonus)} ${v.exact ? "" : "≈"}${formatBonus(idx, x.bonus, v.value)} — ${x.name}`] as const;
                          }),
                        ]}
                        onChange={(id) => setEnchant(id ? { id, great: !!(cur?.great && e && hasGreat(e)) } : null)}
                      />
                      {e && hasGreat(e) && (
                        <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                          <PixelCheckbox checked={!!cur?.great} onChange={(great) => setEnchant({ id: e.id, great })} />
                          Великие (как на 4 уровня выше)
                        </label>
                      )}
                      {e &&
                        charmsFor(idx.data, e, row).map((c) => (
                          <label key={c.talent} className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                            <PixelCheckbox
                              checked={!!state.charms?.includes(c.talent)}
                              onChange={(taken) => mutate((s) => setCharm(s, c.talent, taken, idx))}
                            />
                            Талант «{c.name}» (+{c.levels} ур.)
                          </label>
                        ))}
                    </div>
                  )}
                </Field>
              );
            })}
          </div>
          <BonusList idx={idx} pick={pick} />
        </section>
      )}

      <section className="flex flex-col gap-2">
        <div className="grid gap-2 sm:grid-cols-[1fr_8rem]">
          <Input aria-label="Поиск предмета" placeholder="Название предмета" value={query} onChange={(e) => setQuery(e.target.value)} />
          <NumberField aria-label="Уровень от" title="Уровень от" value={minLevel} min={1} max={40} onChange={setMinLevel} />
        </div>
        <ul className="surface flex max-h-[45vh] flex-col overflow-y-auto">
          {candidates.slice(0, LIST_LIMIT).map((r) => (
            <li key={r[0]}>
              <button
                type="button"
                onClick={() => set({ item: r[0], upgrade: pick?.upgrade ?? 0, enchants: [] })}
                className={cn(
                  "flex w-full items-center gap-3 px-3 py-1.5 text-left text-sm hover:bg-accent",
                  pick?.item === r[0] && "bg-accent text-primary",
                )}
              >
                <GameIcon id={r[5]} size={24} />
                <span className="min-w-0 flex-1 truncate">{r[1]}</span>
                <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">{mainBonus(idx, r)}</span>
                <span className="w-24 shrink-0 text-right text-xs text-muted-foreground">
                  {itemKind(r)} · {r[4]}
                </span>
              </button>
            </li>
          ))}
          {!candidates.length && <li className="px-3 py-2 text-sm text-muted-foreground">Ничего не найдено</li>}
        </ul>
        {candidates.length > LIST_LIMIT && (
          <Hint>
            Показаны {LIST_LIMIT} из {candidates.length} — уточните поиск или уровень.
          </Hint>
        )}
      </section>
    </DialogContent>
  );
}

function SlotButton({ idx, slot, onOpen }: { idx: EquipmentIndex; slot: GearSlot; onOpen: () => void }) {
  const pick = useCalcState().gear?.[slot.id];
  const row = pick ? idx.item(pick.item) : undefined;
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={`${slot.name}${row ? `: ${row[1]}` : ""}`}
      title={row ? `${row[1]}${pick!.upgrade ? ` +${pick!.upgrade}` : ""}` : `${slot.name}: выбрать предмет`}
      className="surface flex min-w-0 items-center gap-2 p-2 text-left hover:border-primary/60"
    >
      <span className="relative grid size-10 shrink-0 place-items-center rounded-md border border-border bg-background/60">
        {row ? <GameIcon id={row[5]} size={32} /> : <span className="text-xs text-muted-foreground">—</span>}
        {!!pick?.upgrade && <span className="absolute -right-1 -bottom-1 rounded bg-background px-0.5 text-[10px] font-semibold text-primary">+{pick.upgrade}</span>}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="text-xs text-muted-foreground">{slot.name}</span>
        <span className="truncate text-sm">{row ? row[1] : "пусто"}</span>
      </span>
    </button>
  );
}

function GearSummary({ idx }: { idx: EquipmentIndex }) {
  const { gear, charms } = useCalcState();
  const sets = setBonusLines(idx, gear);
  const lines = [...Object.values(gear ?? {}).flatMap((p) => pickBonuses(idx, p, charms)), ...sets];
  if (!lines.length) return null;
  const total = [...sumBonuses(lines)].sort((a, b) => a[0] - b[0]);
  return (
    <section className="flex flex-col gap-2">
      <SectionTitle>Сумма бонусов экипировки</SectionTitle>
      <ul className="grid gap-x-6 gap-y-0.5 text-sm sm:grid-cols-2">
        {total.map(([bonus, { value, exact }]) => (
          <li key={bonus} className="flex justify-between gap-3">
            <span className="text-muted-foreground">{bonusName(idx, bonus)}</span>
            <span className="tabular-nums">
              {exact ? "" : "≈ "}
              {formatBonus(idx, bonus, value)}
            </span>
          </li>
        ))}
      </ul>
      <Hint>
        «≈» — значение приближённое: физический урон чар оружия (сервер не раскрывает формулу, возможна разница ±1).
        Бонусы серий: первый — с двух предметов серии, второй — при полной серии; урон серии идёт в расчёт силы.
        {sets.length > 0 && ` Бонусы серий: ${sets.map((l) => `${bonusName(idx, l.bonus)} +${formatBonus(idx, l.bonus, l.value)}`).join(", ")}.`}
      </Hint>
    </section>
  );
}

/** Таланты «Чарующий …» праздничных деревьев (Срединная ночь, Миророждение, Весенний Король) */
function CharmTalents({ idx }: { idx: EquipmentIndex }) {
  const taken = useCalcState().charms;
  const mutate = useCalc((x) => x.mutate);
  const charms = idx.data.charms ?? [];
  if (!charms.length) return null;
  return (
    <section className="flex flex-col gap-2">
      <SectionTitle>Таланты на чары</SectionTitle>
      <Hint>
        «Чарующие» таланты праздничных деревьев: чары в этом месте считаются на уровень выше (у великих — тоже).
      </Hint>
      <div className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        {charms.map((c) => (
          <label key={c.talent} className="flex cursor-pointer items-center gap-2">
            <PixelCheckbox checked={!!taken?.includes(c.talent)} onChange={(on) => mutate((s) => setCharm(s, c.talent, on, idx))} />
            <span>{c.name}</span>
            <span className="text-xs text-muted-foreground">{bonusName(idx, c.bonus)}</span>
          </label>
        ))}
      </div>
    </section>
  );
}

export function EquipmentPanel() {
  const { idx, error } = useEquipment();
  const [open, setOpen] = useState<GearSlot | null>(null);

  if (error) return <Hint>Не удалось загрузить справочник предметов: {error}</Hint>;
  if (!idx) return <Hint>Загрузка справочника предметов…</Hint>;

  return (
    <div className="flex flex-col gap-4">
      <Hint>
        Урон выбранных предметов (с усилением и чарами) записывается в сетку ДД на вкладке «Основная». Справочник из
        игры, версия {idx.data.version}.
      </Hint>
      <div className="grid grid-cols-3 gap-2">
        {GEAR_SLOTS.map((slot, i) =>
          slot ? <SlotButton key={slot.id} idx={idx} slot={slot} onOpen={() => setOpen(slot)} /> : <div key={`gap${i}`} />,
        )}
      </div>
      <GearSummary idx={idx} />
      <CharmTalents idx={idx} />
      <Dialog open={!!open} onOpenChange={(v) => !v && setOpen(null)}>
        {open && <SlotDialog idx={idx} slot={open} />}
      </Dialog>
    </div>
  );
}
