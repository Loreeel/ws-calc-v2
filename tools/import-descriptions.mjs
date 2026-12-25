/**
 * Описания навыков всех классов со связанными талантами (вкладка «Описания») — apps/web/public/game-data/skills.json.
 *
 *   npx tsx tools/import-descriptions.mjs
 *   make import-descriptions   (после make import-skills: таланты берутся из trees.json)
 *
 * Тексты, перезарядка, энергия и дальность — skills.csd архива игры, числа навыков — readSkillValues()
 * (в архивах с 2026-12-24 их нет), таланты — trees.json и classes.json. Состав классов, значения по игрокам и
 * поправки ведутся руками в tools/data/skill-descriptions.json.
 *
 * Талант связан с навыком, если назван как навык с плюсом или в описании навык стоит в кавычках.
 *
 * Формат: { "<класс>": { skills: [навык], common: [{ name, icon, text }] } }, типы — features/skill-guide/data.ts.
 * Числа в тексте навыка остаются %N (values), в тексте таланта уже подставлены по рангам в [[…]]; [[?]] — числа нет.
 *
 * Поля skills.csd (от начала записи): +0 id, +4 название, +12 иконка, +18 u16 дальность, +21 u16 × уровни энергия,
 * +112 u16 перезарядка, +116 u8 уровней, +117 описание, +127 u8 вид (1 — базовый, 2 — экспертный),
 * последний байт — ультимативный.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openPak, pngBytes, records } from "./pak.mjs";
import { readSkillValues } from "./skill-values.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pakPath = process.env.WARSPEAR_PAK ?? path.resolve(root, "../ws-dd-counter/game-files/warspear.pak");
const outFile = path.join(root, "apps/web/public/game-data/skills.json");
const iconDir = path.join(root, "apps/web/public/game-icons");
const readJson = (file) => JSON.parse(fs.readFileSync(path.join(root, file), "utf8"));

const manual = readJson("tools/data/skill-descriptions.json");
const { trees, classSlots } = readJson("apps/web/public/game-data/trees.json");
const classInfo = readJson("apps/web/src/data/game/classes.json");
const values = readSkillValues();

const pak = openPak(pakPath);
const ru = pak.strings("strings_ru.dat");
const table = pak.file("skills.csd");
const skillRecords = new Map(records(table, table[0], "skills.csd").map((r) => [r.readUInt32LE(0), r]));

const clean = (s) => (s ?? "").replace(/[\r\uFEFF]/g, "").replace(/[ \t]+\n/g, "\n").replace(/\n{2,}/g, "\n").trim();
const norm = (s) => s.toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9]+/g, " ").trim();
const round = (x) => Math.round(x * 1000) / 1000;
const show = (x) => String(round(x)).replace(".", ",");
const argsOf = (text) => [...new Set([...text.matchAll(/%(\d+)/g)].map((m) => Number(m[1])))];

/** Расстояние Левенштейна: в описаниях талантов названия навыков местами с опечатками и в другом падеже */
function distance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[b.length];
}

/** «Навык +», который в игре назван иначе, чем навык: id таланта → id навыка */
const TALENT_SKILL = { 685: 125 }; // «Отталкивающий удар +» усиливает «Ошеломительный удар» Паладина

function readSkill(id) {
  const r = skillRecords.get(id);
  if (!r) throw new Error(`Нет навыка ${id} в skills.csd`);
  const text = clean(ru.get(r.readUInt32LE(117)));
  const levels = r[116];
  const energy = Array.from({ length: levels }, (_, i) => r.readUInt16LE(21 + 2 * i));
  const known = values.get(id);
  const args = {};
  for (const n of known ? argsOf(text) : []) {
    const percent = !!known.percent[n - 1];
    const pvp = manual.pvp[id]?.[n];
    args[n] = { ...(percent && { percent }), values: known.levels.map((l) => round(l[n - 1] * (percent ? 100 : 1))), ...(pvp && { pvp }) };
  }
  return {
    id,
    name: ru.get(r.readUInt32LE(4)),
    icon: r.readUInt32LE(12),
    ...(r[127] === 2 && { expert: true }),
    ...(r[r.length - 1] && { ultimate: true }),
    levels,
    cooldown: r.readUInt16LE(112),
    range: r.readUInt16LE(18),
    ...(energy.some(Boolean) && { energy }),
    text,
    args,
    ...(manual.notes[id] && { note: manual.notes[id] }),
    talents: [],
  };
}

/** Навык, общий для нескольких классов: числа первого уровня сразу в тексте */
function readCommon(id) {
  const { name, icon, text, args } = readSkill(id);
  return { name, icon, text: text.replace(/%(\d+)/g, (_, n) => (args[n] ? show(args[n].values[0]) + (args[n].percent ? "%" : "") : "?")) };
}

/** Название ветки, к которой ведут узлы-предки; общая часть дерева — null */
function branchOf(tree) {
  const byId = new Map(tree.nodes.map((n) => [n.id, n]));
  const names = new Map((tree.subtrees ?? []).map((s) => [s.id, s.name]));
  const find = (node, seen = new Set()) => {
    if (!node || seen.has(node.id)) return null;
    seen.add(node.id);
    if (node.sub?.length) return names.get(node.sub[0]) ?? null;
    for (const p of node.pre) {
      const hit = find(byId.get(p), seen);
      if (hit) return hit;
    }
    return null;
  };
  return find;
}

function classNodes(classId) {
  const out = [];
  const tree = trees[classInfo[classId].tree];
  const branch = branchOf(tree);
  for (const n of tree.nodes) {
    const b = branch(n);
    out.push({ node: n, order: b ? 1 : 0, where: b ? `ветка «${b}»` : tree.name[0].toLowerCase() + tree.name.slice(1) });
  }
  for (const t of Object.values(trees)) {
    if (t.kind === "class") continue;
    const guild = /^Гильдия (\S+)/.exec(t.name)?.[1];
    const place = { order: 2, guild, where: guild ? `гильдия ${guild}` : t.name };
    for (const s of t.slots ?? []) if (classSlots[classId]?.[s.slot]) out.push({ node: classSlots[classId][s.slot], ...place });
    for (const n of t.nodes) out.push({ node: n, ...place });
  }
  return out;
}

function readTalent({ node, order, guild, where }) {
  const max = node.max ?? 1;
  const args = { ...manual.talentValues[node.id] };
  if (node.values) {
    for (const n of argsOf(node.description)) {
      const percent = node.values.percent[n - 1];
      const byRank = node.values.ranks.slice(0, max).map((r) => (r[n - 1] ?? 0) / (percent ? 100 : 10000));
      if (byRank.some(Boolean)) args[n] = (new Set(byRank).size === 1 ? byRank.slice(0, 1) : byRank).map(show).join(" / ") + (percent ? "%" : "");
    }
  }
  const text = clean(node.description.replace(/%(\d+)/g, (_, n) => `[[${String(args[n] ?? "?").replace(".", ",")}]]`));
  // Предел 5 у крупных талантов без чисел по рангам — особенность дерева, а не пять рангов эффекта
  const ranks = max > 1 && (text.includes(" / ") || (max < 5 && text.includes("[[?]]"))) ? max : 1;
  return {
    id: node.id, name: node.name, icon: node.icon, text, where, order, guilds: guild ? [guild] : [], major: node.frame === "major",
    ...(ranks > 1 && { ranks }),
    ...(node.values && node.forum === "13.4" && text.includes("[[") && { old: true }),
    ...(manual.talentPvp[node.id] && { pvp: manual.talentPvp[node.id] }),
  };
}

function link(skills, nodes) {
  for (const entry of nodes) {
    const { node } = entry;
    const plus = /\+\s*$/.test(node.name);
    const base = norm(node.name.replace(/\+\s*$/, ""));
    const quoted = [...node.description.matchAll(/(\S*)\s*["“]([^"”]+)["”]/g)].filter((m) => !/^(параметр|значени)/i.test(m[1])).map((m) => norm(m[2]));
    for (const s of skills) {
      const name = norm(s.name);
      const hit =
        TALENT_SKILL[node.id] === s.id ||
        (plus && distance(base, name) <= 2) ||
        quoted.some((q) => q === name || (q.length > 7 && distance(q, name) <= 2));
      if (!hit) continue;
      const talent = readTalent(entry);
      const same = s.talents.find((t) => t.id === talent.id);
      if (same) same.guilds.push(...talent.guilds.filter((g) => !same.guilds.includes(g)));
      else s.talents.push(talent);
    }
  }
  for (const s of skills) {
    s.talents.sort((a, b) => a.order - b.order || Number(b.major) - Number(a.major) || a.where.localeCompare(b.where, "ru"));
    s.talents = s.talents.map(({ order, major, guilds, where, ...t }) => ({
      ...t,
      where: guilds.length === 3 ? "все гильдии" : guilds.length === 2 ? `гильдии ${guilds.join(" и ")}` : where,
    }));
  }
}

const icons = new Set();
const out = {};
for (const [classId, ids] of Object.entries(manual.classes)) {
  const skills = ids.skills.map(readSkill).sort((a, b) => Number(!!a.ultimate) - Number(!!b.ultimate) || Number(!!a.expert) - Number(!!b.expert));
  link(skills, classNodes(classId));
  const common = ids.common.map(readCommon);
  for (const x of [...skills, ...common, ...skills.flatMap((s) => s.talents)]) icons.add(x.icon);
  out[classId] = { skills, common };
}

const rows = Object.entries(out).map(([id, c]) => {
  const list = (items) => items.map((x) => `\n  ${JSON.stringify(x)}`).join(",");
  return `"${id}":{"skills":[${list(c.skills)}],"common":[${list(c.common)}]}`;
});
fs.writeFileSync(outFile, `{\n${rows.join(",\n")}\n}\n`);

let written = 0;
for (const icon of icons) {
  const dst = path.join(iconDir, `${icon}.png`);
  const src = `icons/db_icons/large/${icon}.imgp`;
  if (fs.existsSync(dst)) continue;
  if (!pak.has(src)) throw new Error(`Нет иконки ${icon}`);
  const im = pak.file(src);
  fs.writeFileSync(dst, pngBytes(im.readUInt32LE(4), im.readUInt32LE(8), im.subarray(12)));
  written++;
}

const all = Object.values(out).flatMap((c) => c.skills);
console.log(`Навыков ${all.length}, связей с талантами ${all.reduce((n, s) => n + s.talents.length, 0)}, новых иконок ${written}`);
