/**
 * Перезарядка и числа описаний навыков для модели ротации: apps/web/public/game-data/skills.json (make import-descriptions)
 * → packages/calc/src/data/skill-args.ts. Берутся только навыки из packages/calc/src/optimizer/rotation-data.ts.
 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const skills = JSON.parse(fs.readFileSync(path.join(root, "apps/web/public/game-data/skills.json"), "utf8"));
const wanted = new Set([...fs.readFileSync(path.join(root, "packages/calc/src/optimizer/rotation-data.ts"), "utf8").matchAll(/\bgame: (\d+)/g)].map((m) => +m[1]));

const out = [];
for (const cls of Object.values(skills)) {
  for (const s of cls.skills) {
    if (!wanted.delete(s.id)) continue;
    const args = Object.fromEntries(Object.entries(s.args ?? {}).map(([k, v]) => [k, new Set(v.values).size === 1 ? [v.values[0]] : v.values]));
    out.push([s.id, { cooldown: s.cooldown ?? 0, levels: s.levels, ...(s.expert ? { expert: true } : {}), icon: s.icon, args }]);
  }
}
if (wanted.size) throw new Error(`Нет в skills.json: ${[...wanted].join(", ")}`);
out.sort((x, y) => x[0] - y[0]);
fs.writeFileSync(
  path.join(root, "packages/calc/src/data/skill-args.ts"),
  `// Сгенерировано tools/import-skill-args.mjs из описаний навыков (skills.json) — не править руками.
/** Навык игры: перезарядка (сек.), число уровней, экспертный ли, иконка и числа описания: %N → по уровням (одно — одинаковое) */
export interface SkillArgs {
  cooldown: number;
  levels: number;
  expert?: true;
  icon: number;
  args: Record<number, number[]>;
}

export const SKILL_ARGS: Record<number, SkillArgs> = {
${out.map(([id, v]) => `  ${id}: ${JSON.stringify(v)},`).join("\n")}
};
`,
);
console.log(`Навыков: ${out.length}`);
