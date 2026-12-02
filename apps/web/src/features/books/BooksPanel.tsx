/*
 * Внеклассовые учебники (из архива игры): какие взяты в билд, уровень, «условие выполнено» для учебников
 * с условием. Сначала — те, что влияют на расчёт (сила критического урона, пробивная способность, сила навыков,
 * физическая и магическая сила), затем остальные: их можно отметить для сборки.
 */
import { useMemo, useState } from "react";
import { bookEffect, bookText, GAME_BOOKS, setBook, setBookCondition, type GameBook } from "@wscalc/calc";
import { GameIcon } from "@/components/GameIcon";
import { Hint, PixelCheckbox, PixelSelect, SectionTitle } from "@/components/form";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useCalc, useCalcState } from "@/state/store";

/** Сколько учебников активно в билде игры (ячейки 1–15) */
const BOOK_SLOTS = 15;

const TARGET_NAMES: Record<string, string> = {
  critDamagePower: "сила критического урона",
  penetrationPower: "пробивная способность",
  skillPower: "сила навыков",
  power: "физическая и магическая сила",
};

function BookRow({ book }: { book: GameBook }) {
  const state = useCalcState();
  const mutate = useCalc((x) => x.mutate);
  const level = state.books?.[book.id] ?? 0;
  const effect = bookEffect(book, Math.max(level, 1));
  const conditionOn = !!state.bookConditions?.includes(book.id);
  return (
    <li className={cn("flex items-start gap-3 border-b py-2 last:border-0", level === 0 && "opacity-70")}>
      <PixelCheckbox aria-label={book.name} checked={level > 0} onChange={(on) => mutate((s) => setBook(s, book.id, on ? Math.max(level, 1) : 0))} />
      <GameIcon id={book.icon} size={32} className="mt-0.5 shrink-0 rounded-sm" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium text-sm">{book.name}</span>
          {effect && (
            <span className="rounded border border-primary/40 px-1 text-[10px] text-primary" title="Влияет на расчёт">
              {TARGET_NAMES[effect.target] ?? effect.target}
            </span>
          )}
          {book.max > 1 && (
            <PixelSelect
              className="ml-auto w-20"
              aria-label={`${book.name}: уровень`}
              value={Math.max(level, 1)}
              options={Array.from({ length: book.max }, (_, i) => [i + 1, `ур. ${i + 1}`] as const)}
              onChange={(l) => mutate((s) => setBook(s, book.id, l))}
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

export function BooksPanel() {
  const state = useCalcState();
  const [query, setQuery] = useState("");
  const taken = Object.keys(state.books ?? {}).length;
  const [inCalc, other] = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = GAME_BOOKS.filter((b) => !q || b.name.toLowerCase().includes(q) || b.desc.toLowerCase().includes(q));
    const has = (b: GameBook) => (state.books?.[b.id] ? 0 : 1);
    const sorted = [...list].sort((a, b) => has(a) - has(b));
    return [sorted.filter((b) => bookEffect(b)), sorted.filter((b) => !bookEffect(b))];
  }, [query, state.books]);

  return (
    <div className="flex flex-col gap-3">
      <Hint>
        Внеклассовые учебники из игры. В билде игры активно до {BOOK_SLOTS}; бонус дают только активные. Взято: {taken}
        {taken > BOOK_SLOTS ? ` — больше, чем можно в игре` : ""}. Если характеристики на вкладке «Основная» взяты из игры
        (перенос из ddmeter), учебники в них уже учтены — их прибавку калькулятор вычитает при переносе.
      </Hint>
      <Input aria-label="Поиск учебника" placeholder="Название или эффект" value={query} onChange={(e) => setQuery(e.target.value)} />
      <section className="flex flex-col gap-1">
        <SectionTitle>Влияют на расчёт</SectionTitle>
        <ul className="surface px-3">{inCalc.map((b) => <BookRow key={b.id} book={b} />)}</ul>
      </section>
      <section className="flex flex-col gap-1">
        <SectionTitle>Остальные</SectionTitle>
        <Hint>На урон не влияют (или калькулятор этот параметр пока не считает) — отмечаются для сборки.</Hint>
        <ul className="surface px-3">{other.map((b) => <BookRow key={b.id} book={b} />)}</ul>
      </section>
    </div>
  );
}
