/**
 * Числа талантов калькулятора — как в игре: каждый ряд по уровням (valueByLevel, valuePerLevel, capByLevel…)
 * совпадает с одним из %N узла дерева (пакет 255 → trees.json), максимальный уровень — с рангами узла.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { getTalentPercentValue, SKILL_GAME_TALENT_IDS, WS_CLASSES, WS_TALENTS, type Talent, type TalentEffect } from "@wscalc/calc";
import { getGameData, setGameTrees } from "@/data/game";

setGameTrees(JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, "../../../public/game-data/trees.json"), "utf8")));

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
        if (max && max !== t.maxLevel && !t.effect?.maxStacks) problems.push(`${tag}: уровней ${t.maxLevel}, в игре ${max}`);
        const values = node.values;
        if (!values) continue;
        const at = (k: number, rank: number) => (values.ranks[rank - 1]?.[k] ?? NaN) / (values.percent[k] ? 100 : 10000);
        for (const e of [t.effect, ...(t.extraEffects ?? [])].filter(Boolean) as TalentEffect[]) {
          for (const [name, signed] of series(t, e)) {
            // «Уменьшает на %1»: в игре число без знака
            const by = Object.fromEntries(Object.entries(signed).map(([l, v]) => [l, Math.abs(v)]));
            const levels = Object.keys(by).map(Number).filter((l) => l <= values.ranks.length);
            const ok = Array.from({ length: 10 }, (_, k) => k).some((k) => levels.every((l) => Math.abs(at(k, l) - by[l]!) < 0.011));
            if (!ok) problems.push(`${tag}: ${e.type} ${name} ${JSON.stringify(Object.values(by))}`);
          }
        }
      }
    }
    assert.deepEqual(problems, []);
  });

  it("навыки от талантов (Skill.fromTalent): каждый % от силы — один из %N узла", () => {
    const problems: string[] = [];
    for (const cls of WS_CLASSES) {
      const data = getGameData(cls.id);
      for (const sk of cls.skills.filter((x) => x.fromTalent)) {
        const node = data?.trees.flatMap((t) => t.nodes).find((n) => n.id === SKILL_GAME_TALENT_IDS[sk.id]);
        const row = node?.values;
        if (!row) {
          problems.push(`${cls.id} ${sk.id}: нет узла или чисел`);
          continue;
        }
        const values = row.ranks[0]!.map((v, k) => v / (row.percent[k] ? 100 : 10000));
        const f = sk.damageFormula!;
        for (const percent of [f.percentByLevel?.[1], f.secondary?.percentByLevel?.[1]]) {
          if (percent != null && !values.some((v) => Math.abs(v - percent) < 0.011)) problems.push(`${cls.id} ${sk.id}: ${percent}, в игре ${values}`);
        }
      }
    }
    assert.deepEqual(problems, []);
  });
});
