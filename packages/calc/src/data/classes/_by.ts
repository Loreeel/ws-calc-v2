import type { ByLevel } from "../../types";

/** Значения по уровням из ряда: by([5, 7, 9]) → { 1: 5, 2: 7, 3: 9 } */
export const by = (values: number[]): ByLevel => Object.fromEntries(values.map((v, i) => [i + 1, v]));
/** Одно значение на всех n уровнях */
export const same = (n: number, value: number): ByLevel => by(Array<number>(n).fill(value));
/** Фиксированной части нет */
export const noBase = (n: number): ByLevel => same(n, 0);
