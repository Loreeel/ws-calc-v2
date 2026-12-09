/**
 * Числа навыков из архива игры (skills.csd) для тестов-сверок. Архив: WARSPEAR_PAK или
 * ../ws-dd-counter/game-files/warspear.pak; если его нет — тесты со сверкой пропускаются (skipArchive).
 */
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const root = path.resolve(import.meta.dirname, "../../..");
export const pakPath = process.env.WARSPEAR_PAK ?? path.join(root, "../ws-dd-counter/game-files/warspear.pak");
export const skipArchive = fs.existsSync(pakPath) ? false : `нет архива игры: ${pakPath}`;

/** id навыка → %1…%10 по уровням */
export async function skillLevels(): Promise<Map<number, number[][]>> {
  const { openPak, records } = await import(pathToFileURL(path.join(root, "tools/pak.mjs")).href);
  const pak = openPak(pakPath);
  const b = pak.file("skills.csd");
  const levels = new Map<number, number[][]>();
  for (const r of records(b, b[0], "skills.csd") as Buffer[]) {
    if (r.length < 140 || r[121] !== 10) continue;
    let o = 132;
    const count = r[o++]!;
    const lv: number[][] = [];
    for (let i = 0; i < count; i++, o += 41) lv.push(Array.from({ length: 10 }, (_, k) => r.readFloatLE(o + 1 + k * 4)));
    levels.set(r.readUInt32LE(0), lv);
  }
  return levels;
}

/** Есть ли %N, равный ряду by на всех уровнях (scale: 100 — проценты) */
export function matchesSome(levels: number[][], by: Record<number, number>, scale: number): boolean {
  return Array.from({ length: 10 }, (_, k) => k).some((k) =>
    Object.entries(by).every(([l, v]) => levels[+l - 1] != null && Math.abs(levels[+l - 1]![k]! * scale - v) < 0.011),
  );
}
