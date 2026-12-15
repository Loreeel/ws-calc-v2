/*
 * Вкладка «Учебники»: внеклассовые учебники из архива игры. Активных в билде игры — не больше BOOK_SLOTS (15), как
 * ячеек в окне игры; бонус дают только они. Сверху — активные, затем те, что влияют на расчёт (сила критического
 * урона, пробивная способность, сила навыков, физическая и магическая сила), затем остальные.
 * Учебники с условием считаются, только если отмечено «условие выполнено».
 */
import { useMemo, useState } from "react";
import { activeBookCount, BOOK_SLOTS, bookEffect, bookText, GAME_BOOKS, setBook, setBookCondition, type GameBook } from "@wscalc/calc";
import { GameIcon } from "@/components/GameIcon";
import { Hint, PixelCheckbox, PixelSelect, SectionTitle } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useCalc, useCalcState } from "@/state/store";

const TARGET_NAMES: Record<string, string> = {
  critDamagePower: "сила критического урона",
  penetrationPower: "пробивная способность",
  skillPower: "сила навыков",
  power: "физическая и магическая сила",
};

function BookRow({ book, full }: { book: GameBook; full: boolean }) {
  const state = useCalcState();
  const mutate = useCalc((x) => x.mutate);
  const level = state.books?.[book.id] ?? 0;
  const effect = bookEffect(book, Math.max(level, 1));
  const conditionOn = !!state.bookConditions?.includes(book.id);
  const blocked = level === 0 && full;
  return (
    <li className={cn("flex items-start gap-3 border-b py-2 last:border-0", level === 0 && "opacity-70")}>
      <PixelCheckbox
        aria-label={book.name}
        checked={level > 0}
        disabled={blocked}
        title={blocked ? `Уже ${BOOK_SLOTS} активных — снимите один, чтобы взять этот` : undefined}
        onChange={(on) => mutate((s) => void setBook(s, book.id, on ? Math.max(level, 1) : 0))}
      />
      <GameIcon id={book.icon} size={32} className="mt-0.5 shrink-0 rounded-sm" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-sm">{book.name}</span>
          {effect && (
            <span className="rounded border border-primary/40 px-1 text-[10px] text-primary" title="Влияет на расчёт">
              {TARGET_NAMES[effect.target] ?? effect.target}
            </span>
          )}
          {book.max > 1 && level > 0 && (
            <PixelSelect
              className="ml-auto w-20"
              aria-label={`${book.name}: уровень`}
              value={level}
              options={Array.from({ length: book.max }, (_, i) => [i + 1, `ур. ${i + 1}`] as const)}
              onChange={(l) => mutate((s) => void setBook(s, book.id, l))}
            />
          )}
        </div>
        <span className="text-xs text-muted-foreground">{bookText(book, Math.max(level, 1))}</span>
        {effect?.condition && level > 0 && (
          <label className="flex cursor-pointer items-center gap-2 text-xs">
            <PixelCheckbox checked={conditionOn} onChange={(on) => mutate((s) => setBookCondition(s, book.id, on))} />
            Условие выполнено — учитывать в расчёте
          </label>
        )}
      </div>
    </li>
  );
}

function BookList({ title, hint, books, full }: { title: string; hint?: string; books: GameBook[]; full: boolean }) {
  if (!books.length) return null;
  return (
    <section className="flex flex-col gap-1">
      <SectionTitle aside={<span className="text-xs text-muted-foreground">{books.length}</span>}>{title}</SectionTitle>
      {hint && <Hint>{hint}</Hint>}
      <ul className="surface px-3">
        {books.map((b) => (
          <BookRow key={b.id} book={b} full={full} />
        ))}
      </ul>
    </section>
  );
}

export function BooksPanel() {
  const state = useCalcState();
  const mutate = useCalc((x) => x.mutate);
  const [query, setQuery] = useState("");
  const taken = activeBookCount(state);
  const full = taken >= BOOK_SLOTS;
  const [active, inCalc, other] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = GAME_BOOKS.filter((b) => !q || b.name.toLowerCase().includes(q) || b.desc.toLowerCase().includes(q));
    const on = (b: GameBook) => !!state.books?.[b.id];
    return [list.filter(on), list.filter((b) => !on(b) && bookEffect(b)), list.filter((b) => !on(b) && !bookEffect(b))];
  }, [query, state.books]);

  return (
    <div className="flex flex-col gap-3">
      <div className="surface flex flex-col gap-2 px-3 py-2">
        <div className="flex items-center gap-3">
          <span className="text-sm">
            Активные учебники: <span className={cn("font-semibold", full ? "text-primary" : "text-foreground")}>{taken}</span> из {BOOK_SLOTS}
          </span>
          {taken > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto"
              onClick={() => mutate((s) => Object.keys(s.books ?? {}).forEach((id) => setBook(s, Number(id), 0)))}
            >
              Снять все
            </Button>
          )}
        </div>
        <div
          className="h-1.5 overflow-hidden rounded-full bg-muted"
          role="meter"
          aria-label="Активные учебники"
          aria-valuemin={0}
          aria-valuemax={BOOK_SLOTS}
          aria-valuenow={taken}
        >
          <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${Math.min(100, (taken / BOOK_SLOTS) * 100)}%` }} />
        </div>
        <Hint>
          Как в игре: бонус дают только активные учебники, их не больше {BOOK_SLOTS}.{" "}
          {full ? "Все ячейки заняты — чтобы взять другой учебник, снимите один из активных. " : ""}
          Перенос из ddmeter («Мой персонаж» → «Перенести в калькулятор») ставит активные учебники билда с их уровнями.
          Если характеристики на вкладке «Основная» введены из окна игры, учебники в них уже учтены.
        </Hint>
      </div>
      <Input aria-label="Поиск учебника" placeholder="Название или эффект" value={query} onChange={(e) => setQuery(e.target.value)} />
      <BookList title="Активные" books={active} full={full} />
      <BookList title="Влияют на расчёт" books={inCalc} full={full} />
      <BookList
        title="Остальные"
        hint="На урон не влияют (или калькулятор этот параметр пока не считает) — отмечаются для сборки."
        books={other}
        full={full}
      />
    </div>
  );
}
