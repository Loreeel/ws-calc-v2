/** Типы данных из архива игры (packages/calc/src/data/game-skills.ts, tools/import-skills.mjs) */

/** Внеклассовый учебник */
export interface GameBook {
  /** id навыка в игре */
  id: number;
  name: string;
  icon: number;
  max: number;
  /** Описание эффекта с %1, %2… */
  desc: string;
  /** Какие из %1…%4 — проценты */
  percent: number[];
  /** По уровням: %1…%n (проценты — доли) */
  levels: number[][];
}

/** Реликвия */
export interface GameRelic {
  id: number;
  name: string;
  icon: number;
  /** id навыков игры, к которым подходит */
  skills: number[];
  /** %1…%10: %9 — шанс, %10 — секунды; проценты — доли */
  p: number[];
  /** Какие из %1…%8 — проценты */
  percent: number[];
  desc: string;
}
