import type { Target } from "../types";

/*
 * Типы целей. Официальных или комьюнити-модификаторов урона по типам целей
 * (обычный/элитный/рейдбосс) на форуме/вики НЕ найдено — цифры ниже условная
 * заглушка для структуры интерфейса, требуют ручной калибровки через debug-вкладку
 * по реальным боевым логам.
 */

export const WS_TARGETS: Target[] = [
  { id: "normal", name: "Обычный", defMod: 1.0, resMod: 1.0 },
  { id: "regular", name: "Нормальный", defMod: 1.1, resMod: 1.1 },
  { id: "strong", name: "Сильный", defMod: 1.3, resMod: 1.3 },
  { id: "elite", name: "Элитный", defMod: 1.6, resMod: 1.6 },
  { id: "boss", name: "Минибосс / Рейдбосс", defMod: 2.2, resMod: 2.2 },
  // Игрок: проценты навыков — PvP (data/pvp.ts), устойчивость, свирепость, крит от ×1.5 (target.ts)
  { id: "player", name: "Игрок (PvP)", defMod: 1.0, resMod: 1.0 }
];
