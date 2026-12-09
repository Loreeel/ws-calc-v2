/**
 * Числа талантов калькулятора — как в игре: каждый ряд по уровням (valueByLevel, valuePerLevel, capByLevel…)
 * совпадает с одним из %N узла дерева (пакет 255 → trees.json), максимальный уровень — с рангами узла.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { getTalentPercentValue, WS_CLASSES, WS_TALENTS, type Talent, type TalentEffect } from "@wscalc/calc";
import { getGameData, setGameTrees } from "@/data/game";

setGameTrees(JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "../../../public/game-data/trees.json"), "utf8")));

/** Расхождения, о которых известно: в игре 2 ранга, чисел рангов в записях нет — у калькулятора один уровень на итог */
const KNOWN_MAX = new Set(["ranger_arrow_rain_plus_adventurers_guild"]);

function series(t: Talent, e: TalentEffect): [string, Record<number, number>][] {
  const out: [string, Record<number, number>][] = [];
  if (e.valueByLevel || e.valuePerLevel != null) {
    out.push(["значение", Object.fromEntries(Array.from({ length: t.maxLevel }, (_, i) => [i + 1, getTalentPercentValue(e, i + 1)]))]);
  }
  for (const [name, by] of [["perPlayerByLevel", e.perPlayerByLevel], ["capByLevel", e.capByLevel], ["stackHpStepByLevel", e.stackHpStepByLevel]] as const) {
    if (by) out.push([name, by]);
  }
  return out;
}

describe("таланты калькулятора и числа рангов игры", () => {
  it("каждый ряд по уровням — один из %N узла; уровней столько же, сколько рангов", () => {
    const problems: string[] = [];
    for (const cls of WS_CLASSES) {
      const data = getGameData(cls.id);
      if (!data) continue;
      for (const [key, tid] of Object.entries(data.binding.talents)) {
        const t = WS_TALENTS[cls.id]?.find((x) => x.id === tid);
        const [treeId, nodeId] = key.split(":").map(Number);
        const node = data.trees.find((x) => x.id === treeId)?.nodes.find((n) => n.id === nodeId);
        if (!t || !node) continue;
        const tag = `${cls.id} ${tid} [${key} «${node.name}»]`;
        const max = node.max ?? node.values?.ranks.length;
        if (max && max !== t.maxLevel && !t.effect?.maxStacks && !KNOWN_MAX.has(tid)) problems.push(`${tag}: уровней ${t.maxLevel}, в игре ${max}`);
        const values = node.values;
        if (!values) continue;
        const at = (k: number, rank: number) => (values.ranks[rank - 1]?.[k] ?? NaN) / (values.percent[k] ? 100 : 10000);
        for (const e of [t.effect, ...(t.extraEffects ?? [])].filter(Boolean) as TalentEffect[]) {
          for (const [name, by] of series(t, e)) {
            const levels = Object.keys(by).map(Number).filter((l) => l <= values.ranks.length);
            const ok = Array.from({ length: 10 }, (_, k) => k).some((k) => levels.every((l) => Math.abs(at(k, l) - by[l]!) < 0.011));
            if (!ok) problems.push(`${tag}: ${e.type} ${name} ${JSON.stringify(Object.values(by))}`);
          }
        }
      }
    }
    assert.deepEqual(problems, []);
  });
});
