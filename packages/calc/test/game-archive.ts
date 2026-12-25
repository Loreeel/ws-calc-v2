/**
 * Числа навыков из архива игры для тестов-сверок: tools/data/skill-values.json (tools/skill-values.mjs).
 */
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = path.resolve(import.meta.dirname, "../../..");

/** id навыка → %1…%10 по уровням */
export async function skillLevels(): Promise<Map<number, number[][]>> {
  const { readSkillValues } = await import(pathToFileURL(path.join(root, "tools/skill-values.mjs")).href);
  const values = readSkillValues() as Map<number, { levels: number[][] }>;
  return new Map([...values].map(([id, v]) => [id, v.levels]));
}

/** Есть ли %N, равный ряду by на всех уровнях (scale: 100 — проценты) */
export function matchesSome(levels: number[][], by: Record<number, number>, scale: number): boolean {
  return Array.from({ length: 10 }, (_, k) => k).some((k) =>
    Object.entries(by).every(([l, v]) => levels[+l - 1] != null && Math.abs(levels[+l - 1]![k]! * scale - v) < 0.011),
  );
}
