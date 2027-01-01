/**
 * Навыки калькулятора — как в архиве игры (skills.csd): максимальный уровень и каждый ряд формулы урона по уровням
 * (фикс., % от силы, гибридные, второй источник, условные, стаки) — один из %N навыка; так же пассивные
 * навыки-таланты (TALENT_GAME_SKILL_IDS).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getTalentPercentValue, SKILL_GAME_IDS, TALENT_GAME_SKILL_IDS, WS_CLASSES, WS_TALENTS, WS_TARGET_DEBUFFS, type DamageFormula, type TalentEffect } from "../src/index";
import { matchesSome, skillLevels } from "./game-archive";

/** Ряды, посчитанные из чисел игры, а не взятые как есть (объяснение — в note навыка) */
const DERIVED = new Set([
  "templar_whirlwind_of_repentance baseByLevel", // фикс. часть входит дважды: 2 × %9
  "ranger_arrow_rain secondary.percentByLevel", // %1 этого урона × %3
  "reaper_hell_hand stacks.max", // «серия из двух атак» — словами
]);

function series(f: DamageFormula | undefined, p = ""): [string, Record<number, number>, number][] {
  if (!f) return [];
  const out: [string, Record<number, number>, number][] = [];
  if (f.percentByLevel) out.push([p + "percentByLevel", f.percentByLevel, 100]);
  if (Object.values(f.baseByLevel ?? {}).some((x) => x)) out.push([p + "baseByLevel", f.baseByLevel, 1]);
  if (f.hybridPercentByLevel) out.push([p + "hybrid.physical", f.hybridPercentByLevel.physical, 100], [p + "hybrid.magic", f.hybridPercentByLevel.magic, 100]);
  if (f.hybridBaseByLevel) out.push([p + "hybridBase.physical", f.hybridBaseByLevel.physical, 1], [p + "hybridBase.magic", f.hybridBaseByLevel.magic, 1]);
  if (f.penetrationByLevel) out.push([p + "penetration", f.penetrationByLevel, 100]);
  if (f.conditional) out.push([p + "conditional", f.conditional.percentByLevel, 100]);
  if (f.stacks?.percentPerStackByLevel) out.push([p + "stacks.percent", f.stacks.percentPerStackByLevel, 100]);
  if (f.stacks?.maxByLevel) out.push([p + "stacks.max", f.stacks.maxByLevel, 1]);
  return [...out, ...series(f.secondary, p + "secondary.")];
}

describe("навыки и архив игры", () => {
  it("формулы урона навыков", async () => {
    const levels = await skillLevels();
    const problems: string[] = [];
    for (const cls of WS_CLASSES) {
      for (const sk of cls.skills) {
        const lv = levels.get(SKILL_GAME_IDS[sk.id]!);
        if (!lv) continue;
        if (lv.length !== sk.maxLevel) problems.push(`${sk.id}: уровней ${sk.maxLevel}, в игре ${lv.length}`);
        for (const [name, by, scale] of series(sk.damageFormula)) {
          if (DERIVED.has(`${sk.id} ${name}`)) continue;
          if (!matchesSome(lv, by, scale) && !matchesSome(lv, by, 1)) problems.push(`${sk.id}: ${name} ${JSON.stringify(Object.values(by))}`);
        }
      }
    }
    assert.deepEqual(problems, []);
  });

  it("пассивные навыки-таланты", async () => {
    const levels = await skillLevels();
    const problems: string[] = [];
    const seen = new Set<string>();
    for (const list of Object.values(WS_TALENTS)) {
      for (const t of list) {
        const lv = levels.get(TALENT_GAME_SKILL_IDS[t.id]!);
        if (!lv || seen.has(t.id)) continue;
        seen.add(t.id);
        if (lv.length !== t.maxLevel && !t.effect?.maxStacks) problems.push(`${t.id}: уровней ${t.maxLevel}, в игре ${lv.length}`);
        for (const e of [t.effect, ...(t.extraEffects ?? [])].filter(Boolean) as TalentEffect[]) {
          if (e.stackHpStepByLevel && !matchesSome(lv, e.stackHpStepByLevel, 100)) problems.push(`${t.id}: шаг ${JSON.stringify(e.stackHpStepByLevel)}`);
          if (!e.valueByLevel && e.valuePerLevel == null) continue;
          const by = Object.fromEntries(Array.from({ length: t.maxLevel }, (_, i) => [i + 1, getTalentPercentValue(e, i + 1)]));
          // «за предмет» у навыков оружия: в калькуляторе — итог за два предмета (описание таланта)
          const ok = [100, 1, 200].some((scale) => matchesSome(lv, by, scale)) || isWeaponSum(t.id);
          if (!ok) problems.push(`${t.id}: ${e.type} ${JSON.stringify(Object.values(by))}`);
        }
      }
    }
    assert.deepEqual(problems, []);
  });

  it("дебаффы на цели", async () => {
    const levels = await skillLevels();
    for (const d of WS_TARGET_DEBUFFS) {
      const lv = levels.get(d.gameId)!;
      for (const by of [d.damageTaken, d.defence, d.critTaken]) if (by) assert.ok(matchesSome(lv, by, 100), `${d.name}: ${JSON.stringify(Object.values(by))}`);
      const own = WS_CLASSES.flatMap((c) => c.skills).find((s) => s.id === d.id);
      if (own?.debuffDamageTakenByLevel) assert.deepEqual(own.debuffDamageTakenByLevel, d.damageTaken, d.id);
      if (SKILL_GAME_IDS[d.id] != null) assert.equal(SKILL_GAME_IDS[d.id], d.gameId);
    }
    for (const s of WS_CLASSES.flatMap((c) => c.skills)) if (s.debuffDamageTakenByLevel) assert.ok(WS_TARGET_DEBUFFS.some((d) => d.id === s.id), s.id);
  });
});

/** «Мощь клинков: меч и топор» — сумма двух разных %N (меч + топор) */
const isWeaponSum = (id: string) => id === "bd_blade_power_sword_axe";
