/**
 * Навыки гильдии из архива игры → packages/calc/src/data/guild-skills.ts.
 *
 *   node tools/import-guild-skills.mjs [путь к warspear.pak]
 *
 * guild_skills.csd `02 | len | 131 байт` (../ws-dd-counter, docs/character.md): +0 u16 id, +2 u32 название,
 * +11 u32 общее описание, описания уровней 1–3 — u32 на +40, +69, +98 (строки strings_ru.dat).
 * Пассивные навыки действуют на всех участников гильдии всегда, «Страж гильдии» — пока страж на локации.
 * Числа уровня берутся из описания («… на 3%»): у всех навыков ниже — одно число на уровень.
 * Что из этого считает калькулятор — GUILD_EFFECTS (кроме чисел — руками, по описанию).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openPak, records } from "./pak.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pakPath = path.resolve(process.argv[2] ?? process.env.WARSPEAR_PAK ?? path.join(root, "../ws-dd-counter/game-files/warspear.pak"));
const out = path.join(root, "packages/calc/src/data/guild-skills.ts");

/** id навыка игры → что он даёт в калькуляторе (stat — поле EffectiveStats, power — % к физ. и маг. силе) */
const GUILD_EFFECTS = {
  1: { kind: "passive" },
  2: { kind: "passive" },
  3: { kind: "passive" },
  4: { kind: "passive" },
  5: { kind: "passive" },
  6: { kind: "passive" },
  7: { kind: "passive", target: "critDamagePower" },
  8: { kind: "passive", target: "attackSpeed" },
  18: { kind: "passive", target: "power" },
  19: { kind: "passive", target: "penetrationPower" },
  24: { kind: "passive", target: "accuracy" },
  25: { kind: "passive" },
  27: { kind: "active", target: "power" },
};

const pak = openPak(pakPath);
const ru = pak.strings("strings_ru.dat");
const text = (r, o) => (ru.get(r.readUInt32LE(o)) ?? "").replace(/\s+/g, " ").trim();
const b = pak.file("guild_skills.csd");
const skills = [];
for (const r of records(b, b[0], "guild_skills.csd")) {
  const id = r.readUInt16LE(0);
  const fx = GUILD_EFFECTS[id];
  if (!fx) continue;
  const levels = [40, 69, 98].map((o) => text(r, o));
  const values = levels.map((d) => {
    const m = [...d.matchAll(/на (\d+(?:[.,]\d+)?)%/g)];
    if (m.length !== 1) throw new Error(`Навык гильдии ${id}: в описании уровня не одно число «на N%»: ${d}`);
    return Number(m[0][1].replace(",", "."));
  });
  skills.push({ id, name: text(r, 2), kind: fx.kind, ...(fx.target ? { target: fx.target } : {}), values, levels });
}

const body = skills.map((s) => "  " + JSON.stringify(s)).join(",\n");
fs.writeFileSync(
  out,
  `// Сгенерировано tools/import-guild-skills.mjs из архива игры (guild_skills.csd) — не править руками.
import type { GuildSkill } from "../guild-skills-types";

export const GUILD_SKILLS: GuildSkill[] = [
${body}
];
`,
);
console.log(`навыков гильдии: ${skills.length} → ${path.relative(root, out)}`);
