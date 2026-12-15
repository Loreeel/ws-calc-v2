/**
 * Настоящие максимальные ранги талантов и числа их описаний по рангам — из персонажей ddmeter.
 *
 *   node tools/update-talent-ranks.mjs [файл.json …]
 *   make update-talent-ranks
 *
 * В архиве игры рангов и чисел нет: сервер присылает максимальный ранг каждого узла с талантами персонажа при входе
 * в игру (пакет 191), а числа %1… по рангам — при открытии вкладки талантов (пакет 255). ddmeter сохраняет и то,
 * и другое у «Моего персонажа» (../ws-dd-counter, core/src/character.rs, docs/character.md).
 *
 * Источники:
 *  - база прод-версии ddmeter (DDMETER_DB или %APPDATA%/com.loreel.damagestat.app/damagestat.sqlite,
 *    ~/.local/share/com.loreel.damagestat.app/damagestat.sqlite) — таланты всех сохранённых персонажей;
 *  - файлы JSON из `cargo run --example character_dump -- ЗАПИСЬ.bin --json` (данные одного окна игры).
 *
 * Данные только дополняются: прежние значения остаются, новые записываются поверх. Результат (коммитится):
 *   tools/data/talent-ranks.json  — talents: { "<id таланта>": максимальный ранг }
 *   tools/data/talent-values.json — { "<id таланта>": { percent: [..], ranks: [[%1×10000, …], …] } }
 *   tools/data/talent-values-stale.json — { archive, talents: [id…] }: числа, записанные до обновления игры, в котором
 *     описание таланта изменилось (сайт их не показывает). Число из персонажа, сохранённого не раньше даты archive,
 *     снимает пометку; из более старого — не записывается.
 * После обновления — `make import-skills`.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ranksFile = path.join(root, "tools/data/talent-ranks.json");
const valuesFile = path.join(root, "tools/data/talent-values.json");

const sources = [];
const dbPath =
  process.env.DDMETER_DB ??
  [path.join(process.env.APPDATA ?? "", "com.loreel.damagestat.app/damagestat.sqlite"), path.join(os.homedir(), ".local/share/com.loreel.damagestat.app/damagestat.sqlite")].find((p) =>
    fs.existsSync(p),
  );
if (dbPath && fs.existsSync(dbPath)) {
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(dbPath, { readOnly: true });
  const has = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'my_character_talents'").get();
  if (!has) console.log(`${dbPath}: персонажей ещё нет (версия ddmeter без «Моего персонажа») — пропущено`);
  else for (const r of db.prepare("SELECT c.name, t.data, t.saved_ms FROM my_character_talents t JOIN my_characters c ON c.id = t.character").all()) {
    sources.push({ label: `ddmeter: ${r.name}`, talents: JSON.parse(r.data), at: r.saved_ms });
  }
}
for (const file of process.argv.slice(2)) {
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    if (!line.trim()) continue;
    const data = JSON.parse(line);
    if (data.talents) sources.push({ label: `${path.basename(file)}: ${data.own?.name ?? "?"}`, talents: data.talents, at: fs.statSync(file).mtimeMs });
  }
}
if (!sources.length) throw new Error("Нет источников: ни базы ddmeter, ни файлов character_dump --json");

const ranks = JSON.parse(fs.readFileSync(ranksFile, "utf8"));
const values = fs.existsSync(valuesFile) ? JSON.parse(fs.readFileSync(valuesFile, "utf8")) : {};
const staleFile = path.join(root, "tools/data/talent-values-stale.json");
const stale = fs.existsSync(staleFile) ? JSON.parse(fs.readFileSync(staleFile, "utf8")) : { archive: null, talents: [] };
const staleIds = new Set(stale.talents);
const staleSince = stale.archive ? Date.parse(stale.archive) : 0;
let newRanks = 0, newValues = 0, fresh = 0;
for (const { label, talents, at } of sources) {
  const talentOfNode = new Map();
  let n = 0;
  for (const tree of talents.trees ?? []) {
    for (const node of tree.nodes) {
      talentOfNode.set(`${tree.tree}:${node.node}`, node.talent);
      if (node.max > 0 && ranks.talents[node.talent] !== node.max) {
        ranks.talents[node.talent] = node.max;
        newRanks++;
      }
      n++;
    }
  }
  let v = 0;
  for (const nv of talents.values ?? []) {
    const talent = talentOfNode.get(`${nv.tree}:${nv.node}`);
    if (talent == null) continue;
    if (staleIds.has(talent)) {
      if (!(at >= staleSince)) continue; // запись до обновления игры: числа к новому описанию не подходят
      staleIds.delete(talent);
      fresh++;
    }
    const entry = { percent: nv.percent, ranks: nv.ranks };
    if (JSON.stringify(values[talent]) !== JSON.stringify(entry)) newValues++;
    values[talent] = entry;
    v++;
  }
  console.log(`${label}: узлов ${n}, с числами ${v}`);
}
ranks.source = "ddmeter: ранги из 191 и числа из 255 сохранённых персонажей (tools/update-talent-ranks.mjs)";
fs.writeFileSync(ranksFile, JSON.stringify(ranks, null, 1) + "\n");
const sorted = Object.fromEntries(Object.entries(values).sort((a, b) => Number(a[0]) - Number(b[0])));
fs.writeFileSync(valuesFile, JSON.stringify(sorted) + "\n");
if (stale.archive) fs.writeFileSync(staleFile, JSON.stringify({ archive: stale.archive, talents: [...staleIds].sort((a, b) => a - b) }) + "\n");
if (fresh) console.log(`заново записаны числа ${fresh} талантов, изменённых обновлением игры ${stale.archive}`);
console.log(`рангов: ${Object.keys(ranks.talents).length} (изменено ${newRanks}), талантов с числами: ${Object.keys(sorted).length} (изменено ${newValues})`);
