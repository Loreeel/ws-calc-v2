/**
 * Числа навыков по уровням (%1…%10 описаний) — tools/data/skill-values.json.
 *
 *   node tools/skill-values.mjs [путь к warspear.pak]
 *   make update-skill-values
 *
 * До архива 2026-12-15 включительно числа лежали в skills.csd (`+121 u8 n = 10 | n байт типов (1 — проценты) |
 * u8 уровней | по уровню n | n × f32`). В архиве 2026-12-24 их нет: n = 0 у всех навыков, а числа присылает сервер
 * при входе в игру (пакет 253, ../ws-dd-counter, docs/game-data-2026-12-24.md) — уже с прибавками талантов персонажа.
 * Поэтому последние известные числа хранятся здесь, а импорт и тесты читают их отсюда.
 *
 * Формат: { archive, skills: { "<id навыка>": { percent: [0|1 × 10], levels: [[%1…%10], …] } } } — проценты долями.
 * Запуск по архиву с числами записывает их поверх; навыки, у которых чисел в архиве нет, остаются прежними.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { openPak, records } from "./pak.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const valuesFile = path.join(root, "tools/data/skill-values.json");
const COUNT = 10;
const round = (x) => Math.round(x * 1e5) / 1e5;

/** id навыка → { percent, levels }: последние числа архива с правками разработчиков после него (skill-changes.json) */
export function readSkillValues() {
  const data = JSON.parse(fs.readFileSync(valuesFile, "utf8"));
  const changes = JSON.parse(fs.readFileSync(path.join(root, "tools/data/skill-changes.json"), "utf8")).skills;
  for (const [id, change] of Object.entries(changes)) {
    for (const [arg, values] of Object.entries(change)) {
      values.forEach((v, level) => (data.skills[id].levels[level][Number(arg.slice(1)) - 1] = v));
    }
  }
  return new Map(Object.entries(data.skills).map(([id, v]) => [Number(id), v]));
}

/** Числа записи skills.csd; null — в архиве их нет */
export function parseSkillValues(r) {
  if (r.length < 122 + COUNT + 1 || r[121] !== COUNT) return null;
  const percent = [...r.subarray(122, 122 + COUNT)].map((x) => (x === 1 ? 1 : 0));
  let o = 122 + COUNT;
  const levels = [];
  for (let left = r[o++]; left > 0; left--) {
    if (r[o++] !== COUNT) return null;
    levels.push(Array.from({ length: COUNT }, (_, k) => round(r.readFloatLE(o + 4 * k))));
    o += 4 * COUNT;
  }
  return { percent, levels };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const pakPath = path.resolve(process.argv[2] ?? process.env.WARSPEAR_PAK ?? path.join(root, "../ws-dd-counter/game-files/warspear.pak"));
  const pak = openPak(pakPath);
  const table = pak.file("skills.csd");
  const old = fs.existsSync(valuesFile) ? JSON.parse(fs.readFileSync(valuesFile, "utf8")) : { archive: "", skills: {} };
  let found = 0;
  for (const r of records(table, table[0], "skills.csd")) {
    const values = parseSkillValues(r);
    if (!values) continue;
    old.skills[r.readUInt32LE(0)] = values;
    found++;
  }
  if (!found) console.log(`архив ${pak.version}: чисел навыков в skills.csd нет — остаются числа архива ${old.archive}`);
  else {
    const rows = Object.entries(old.skills).map(([id, v]) => `  "${id}": ${JSON.stringify(v)}`);
    fs.writeFileSync(valuesFile, `{\n "archive": "${pak.version}",\n "skills": {\n${rows.join(",\n")}\n }\n}\n`);
    console.log(`архив ${pak.version}: числа ${found} навыков → tools/data/skill-values.json`);
  }
  pak.close();
}
