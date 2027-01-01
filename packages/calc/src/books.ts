/**
 * Внеклассовые учебники (данные — GAME_BOOKS из архива игры, tools/import-skills.mjs).
 *
 * Что учебник делает, видно по описанию из игры: «Увеличивает параметр "Сила навыков" у персонажа на %1 при
 * нахождении персонажа в бою с тремя и более противниками». В расчёт идут параметры, которые калькулятор
 * знает (BOOK_STATS), и «физическая и магическая сила». Хвост после «%1» — условие: такие учебники считаются,
 * только если отмечено «условие выполнено» (state.bookConditions). Остальные учебники выбираются для сборки,
 * но на урон не влияют.
 */
import { GAME_BOOKS } from "./data/game-skills";
import type { GameBook } from "./game-skills-types";
import type { CalcState } from "./state";

/** Параметр из описания → характеристика калькулятора (в процентах) */
export const BOOK_STATS: Record<string, string> = {
  "Сила критического урона": "critDamagePower",
  "Пробивная способность": "penetrationPower",
  "Сила навыков": "skillPower",
};

export interface BookEffect {
  /** Характеристика калькулятора; "power" — % к физической и магической силе */
  target: string;
  /** Процентные пункты за уровень учебника */
  value: number;
  /** «За каждые step пунктов параметра perStat» (Сокрушительная мощь) */
  per?: { stat: string; step: number };
  /** Условие из описания (пусто — действует всегда) */
  condition: string;
}

const bookById = new Map(GAME_BOOKS.map((b) => [b.id, b]));
export const gameBook = (id: number): GameBook | undefined => bookById.get(id);

/** Условие — хвост описания после «%1», без точки */
const tail = (s: string) => s.trim().replace(/\.$/, "").trim();
const pct = (x: number | undefined) => Math.round((x ?? 0) * 10000) / 100;

const effectMemo = new Map<GameBook, Map<number, BookEffect | null>>();

/** Эффект учебника на уровне level, если он влияет на расчёт */
export function bookEffect(book: GameBook, level = 1): BookEffect | null {
  const memo = effectMemo.get(book) ?? new Map<number, BookEffect | null>();
  effectMemo.set(book, memo);
  if (!memo.has(level)) memo.set(level, parseBookEffect(book, level));
  return memo.get(level)!;
}

function parseBookEffect(book: GameBook, level: number): BookEffect | null {
  const v = book.levels[Math.min(Math.max(level, 1), book.levels.length) - 1] ?? [];
  const desc = book.desc.replace(/\s+/g, " ").replace(/\.\s*Эффект.*$/, ".");
  const per = /^Увеличивает параметр "([^"]+)" у персонажа на %1 за каждые %2 параметра "([^"]+)"/.exec(desc);
  if (per) {
    const target = BOOK_STATS[per[1]!], stat = BOOK_STATS[per[2]!];
    return target && stat ? { target, value: pct(v[0]), per: { stat, step: pct(v[1]) }, condition: "" } : null;
  }
  const stat = /^Увеличивает параметр "([^"]+)" у персонажа на %1(.*)$/.exec(desc);
  if (stat) {
    const target = BOOK_STATS[stat[1]!];
    return target ? { target, value: pct(v[0]), condition: tail(stat[2]!) } : null;
  }
  const power = /^Увеличивает физическую и магическую силу персонажа(?: и членов группы, находящихся на локации с персонажем,)? на %1(.*)$/.exec(desc);
  if (power) return { target: "power", value: pct(v[0]), condition: tail(power[1]!) };
  return null;
}

/** Описание с числами вместо %1, %2… (как в подсказке игры) */
export function bookText(book: GameBook, level = 1): string {
  const v = book.levels[Math.min(Math.max(level, 1), book.levels.length) - 1] ?? [];
  return book.desc.replace(/%(\d+)/g, (_, n: string) => {
    const i = Number(n) - 1;
    const x = v[i] ?? 0;
    return book.percent[i] ? `${pct(x)}%` : String(Math.round(x * 100) / 100);
  });
}

/** Учебники сборки, которые сейчас действуют: эффект с учётом условия */
export function activeBookEffects(state: CalcState): { book: GameBook; effect: BookEffect }[] {
  const out: { book: GameBook; effect: BookEffect }[] = [];
  for (const [id, level] of Object.entries(state.books ?? {})) {
    const book = bookById.get(Number(id));
    const effect = book && level > 0 ? bookEffect(book, level) : null;
    if (!book || !effect) continue;
    if (effect.condition && !state.bookConditions?.includes(book.id)) continue;
    out.push({ book, effect });
  }
  return out;
}

/**
 * Учебники на параметры, которых нет в BOOK_STATS (Критический удар, Ярость, Кража здоровья, Истощающий зной…):
 * действующие всегда или с отметкой «условие выполнено». name — параметр, как он назван в игре.
 */
export function bookParamEffects(state: CalcState): { book: GameBook; name: string; value: number; per?: { name: string; step: number } }[] {
  const out: { book: GameBook; name: string; value: number; per?: { name: string; step: number } }[] = [];
  for (const [id, level] of Object.entries(state.books ?? {})) {
    const book = bookById.get(Number(id));
    if (!book || level <= 0 || bookEffect(book, level)) continue;
    const desc = book.desc.replace(/\s+/g, " ").replace(/\.\s*Эффект.*$/, ".");
    const m = /^Увеличивает (?:параметр "([^"]+)" у персонажа|скорость перезарядки навыков персонажа) на %1(.*)$/.exec(desc);
    if (!m) continue;
    const v = book.levels[Math.min(level, book.levels.length) - 1] ?? [];
    const per = / за каждые %2 параметра "([^"]+)" персонажа$/.exec(` ${tail(m[2]!)}`);
    if (!per && tail(m[2]!) && !state.bookConditions?.includes(book.id)) continue;
    out.push({ book, name: m[1] ?? "Перезарядка навыков", value: pct(v[0]), ...(per ? { per: { name: per[1]!, step: pct(v[1]) } } : {}) });
  }
  return out;
}

/** Сумма учебников по характеристике (без «за каждые N пунктов») */
export function bookStatBonus(state: CalcState, stat: string): number {
  return activeBookEffects(state).reduce((sum, { effect }) => sum + (effect.target === stat && !effect.per ? effect.value : 0), 0);
}

/** Сколько внеклассовых учебников может быть активно в билде игры (ячейки 1–15, пакет 1e7 в ../ws-dd-counter) */
export const BOOK_SLOTS = 15;

/** Активных учебников в сборке */
export const activeBookCount = (state: CalcState): number => Object.keys(state.books ?? {}).length;

/**
 * Взять / снять учебник (level 0 — снять). Новый учебник сверх BOOK_SLOTS не берётся (false), уровень уже взятого
 * меняется всегда.
 */
export function setBook(state: CalcState, id: number, level: number): boolean {
  const books = { ...state.books };
  if (level > 0 && books[id] == null && Object.keys(books).length >= BOOK_SLOTS) return false;
  if (level > 0) books[id] = level;
  else delete books[id];
  if (Object.keys(books).length) state.books = books;
  else delete state.books;
  if (level <= 0) setBookCondition(state, id, false);
  return true;
}

/** Отметить, что условие учебника выполнено (для учебников с условием) */
export function setBookCondition(state: CalcState, id: number, on: boolean): void {
  const set = new Set(state.bookConditions);
  if (on) set.add(id);
  else set.delete(id);
  if (set.size) state.bookConditions = [...set].sort((a, b) => a - b);
  else delete state.bookConditions;
}
