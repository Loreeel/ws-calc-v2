/**
 * Питомцы (прислужники) и их навыки из архива игры → packages/calc/src/data/pets.ts, картинки → apps/web/public/game-icons.
 *
 *   node tools/import-pets.mjs [путь к warspear.pak]
 *
 * summon_items.csd (тег 0x43): +0 u32 предмет, +10 u32 название «Призыв …», +14 u32 картинка, +44 u8 число навыков,
 * дальше пары u32 навык, u32 уровень. Один питомец — несколько предметов с одной картинкой.
 * summon_skills.csd (тег 0x54): +0 u32 навык, +8 u32 название, +12 u32 описание, +29 u8 число уровней, дальше по
 * уровням: u32 номер, u8 число значений, f32 × число (%1, %2…; доли — 0.1 = 10%).
 * Название в именительном падеже — из ../ws-dd-counter (summon_pets.json, ключ — картинка).
 * Перезарядки навыков питомцев в архиве нет. Что из навыков считается — packages/calc/src/pet.ts, руками.
 */
import fs from "node:fs";
import path from "node:path";
import { openPak, pngBytes, records } from "./pak.mjs";

const root = path.resolve(import.meta.dirname, "..");
const pak = openPak(path.resolve(process.argv[2] ?? process.env.WARSPEAR_PAK ?? path.join(root, "../ws-dd-counter/game-files/warspear.pak")));
const ru = pak.strings("strings_ru.dat");
const text = (id) => (ru.get(id) ?? "").replace(/\s+/g, " ").trim();
const names = JSON.parse(fs.readFileSync(path.join(root, "../ws-dd-counter/prod/src-tauri/resources/summon_pets.json"), "utf8"));

const skills = new Map();
for (const r of records(pak.file("summon_skills.csd"), 0x54, "summon_skills.csd")) {
  const levels = [];
  for (let i = 0, o = 30; i < r[29]; i++, o += 5 + r[o + 4] * 4) {
    const v = Array.from({ length: r[o + 4] }, (_, k) => +r.readFloatLE(o + 5 + k * 4).toFixed(4));
    while (v.length && !v.at(-1)) v.pop();
    levels.push(v);
  }
  skills.set(r.readUInt32LE(0), { name: text(r.readUInt32LE(8)), desc: text(r.readUInt32LE(12)), levels });
}

const pets = new Map();
for (const r of records(pak.file("summon_items.csd"), 0x43, "summon_items.csd")) {
  const title = text(r.readUInt32LE(10)), icon = r.readUInt32LE(14);
  if (!title.startsWith("Призыв ") || !r[44]) continue;
  const own = Array.from({ length: r[44] }, (_, i) => [r.readUInt32LE(45 + i * 8), r.readUInt32LE(49 + i * 8)]);
  // Последний предмет с этой картинкой — самый новый
  pets.set(icon, { id: icon, name: names[icon]?.name_ru ?? title.slice(7), skills: own });
}
const used = new Set([...pets.values()].flatMap((p) => p.skills.map(([id]) => id)));
for (const icon of pets.keys()) {
  const src = `icons/db_icons/large/${icon}.imgp`, dst = path.join(root, "apps/web/public/game-icons", `${icon}.png`);
  if (!pak.has(src) || fs.existsSync(dst)) continue;
  const im = pak.file(src);
  fs.writeFileSync(dst, pngBytes(im.readUInt32LE(4), im.readUInt32LE(8), im.subarray(12)));
}
const list = [...pets.values()].sort((a, b) => a.name.localeCompare(b.name, "ru"));
fs.writeFileSync(
  path.join(root, "packages/calc/src/data/pets.ts"),
  `// Сгенерировано tools/import-pets.mjs из warspear.pak (${pak.version}) — не править руками.
/** Питомец: id — картинка предмета призыва; skills — [навык, уровень] */
export interface Pet {
  id: number;
  name: string;
  skills: [number, number][];
}
/** Навык питомца: levels — значения %1, %2… по уровням (доли: 0.1 = 10%) */
export interface PetSkill {
  name: string;
  desc: string;
  levels: number[][];
}

export const PETS: Pet[] = [
${list.map((p) => `  ${JSON.stringify(p)},`).join("\n")}
];

export const PET_SKILLS: Record<number, PetSkill> = {
${[...skills].filter(([id]) => used.has(id)).map(([id, s]) => `  ${id}: ${JSON.stringify(s)},`).join("\n")}
};
`,
);
console.log(`питомцев: ${list.length}, навыков: ${used.size}`);
pak.close();
