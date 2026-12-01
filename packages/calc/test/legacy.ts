/**
 * Загружает данные, формулы и состояние СТАРОГО сайта (ws-calc) в изолированный
 * контекст — в том же порядке, что и index.html старого сайта.
 * Путь к старому сайту: переменная LEGACY_WS_CALC или папка ws-calc рядом с монорепо.
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

export const legacyRoot = path.resolve(
  process.env.LEGACY_WS_CALC ?? path.join(import.meta.dirname, "../../../../ws-calc"),
);

export const legacyAvailable = fs.existsSync(path.join(legacyRoot, "js/formulas.js"));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function loadLegacy(): any {
  const html = fs.readFileSync(path.join(legacyRoot, "index.html"), "utf8");
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)]
    .map((m) => m[1]!)
    .filter((s) => s.startsWith("data/") || s === "js/formulas.js" || s === "js/state.js");
  const code =
    scripts.map((s) => fs.readFileSync(path.join(legacyRoot, s), "utf8")).join("\n;\n") +
    "\n;globalThis.__out = { WS_CLASSES, WS_TALENTS, WS_TARGETS, WS_RELICS, WS_DAMAGE_GRID, WS_POTION_OPTIONS, WS_GROUP_BUFFS, WS_STATS, WsFormulas, WsState };";
  const ctx: Record<string, unknown> = {};
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return ctx.__out;
}
