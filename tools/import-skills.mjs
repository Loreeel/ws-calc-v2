/**
 * Импорт из архива игры того, что связано с навыками: реликвии, внеклассовые учебники, деревья талантов
 * всех классов (раскладка, связи, подветки) и иконки к ним.
 *
 *   npx tsx tools/import-skills.mjs [путь к warspear.pak]
 *   make import-skills
 *
 * Архив по умолчанию: WARSPEAR_PAK или ../ws-dd-counter/game-files/warspear.pak.
 * Результат (коммитится):
 *   packages/calc/src/data/game-skills.ts — реликвии, учебники, названия и иконки навыков (их читает расчёт)
 *   apps/web/public/game-data/trees.json  — деревья талантов (сайт загружает при открытии, ≈0.9 МБ)
 *   apps/web/src/data/game/classes.json    — дерево класса, иконки навыков и талантов калькулятора (в сборке)
 *   apps/web/public/game-icons/<icon>.png, st<icon>.png — иконки (st — подветки)
 *
 * Форматы (архив 2026-10-22; разобраны в ../ws-dd-counter, docs/character.md и docs/skills-and-effects.md):
 *   skills.csd `08 | len | тело`: +0 id, +4 название, +12 иконка, +116 u8 макс. уровень, +117 u32 описание эффекта,
 *     +121 u8 n (10), n байт типов чисел (1 — проценты), u8 число уровней, по уровню `n | n × f32` — %1…%n
 *     (с архива 2026-12-24 n = 0: числа — из tools/data/skill-values.json, см. tools/skill-values.mjs).
 *   skill_book_items.csd: по 40 байт, +32 u32 навык, +36 u32 класс (0 — внеклассовый учебник).
 *   skill_amplifier_items.csd (реликвии): +0 id, +10 название, +14 u16 иконка.
 *   skill_amplifier_bonuses.csd: +4 u32 реликвия, +8 u8 8, +9 8 × f32 — %1…%8, +41 u8 8, +42 8 байт типов
 *     (1 проценты, 2 числа), +50 f32 — %10 (секунды), +54 f32 — %9 (шанс), +58 u32 описание,
 *     +62 u8 n, n × u16 навыки, к которым реликвия подходит.
 *   talents.csd `23 | len | 32 байта`: +0 id, +4 вид узла (1 обычный, 4 «звёздная» рамка, 3 узорная), +8 название,
 *     +12 описание, +16 иконка.
 *   talents_tree.csd `24 | len | тело`: +0 id, +4 название, +12 u8 узлов, узел
 *     `node:u32 | x:u16 | y:u16 | k:u8 | k × связь:u32 | значение:u32 | тип:u8 | ?:u32`;
 *     тип 1 — талант, 2 — подветка (выбор ветки), 3 — ячейка гильдии Альмахада: значение — номер ячейки, талант
 *     в ней свой у каждого класса (talents_by_class.csd → classSlots в trees.json).
 *     x — строка окна игры, y — столбец; связи — узлы-требования.
 *   talents_subtrees.csd `55 | len | 16 байт`: +0 id, +4 название, +12 иконка (icons/talents_subtrees/).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { openPak, pngBytes, records } from "./pak.mjs";
import { parseSkillValues, readSkillValues } from "./skill-values.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pakPath = path.resolve(process.argv[2] ?? process.env.WARSPEAR_PAK ?? path.join(root, "../ws-dd-counter/game-files/warspear.pak"));
const outCalc = path.join(root, "packages/calc/src/data/game-skills.ts");
const outTrees = path.join(root, "apps/web/public/game-data/trees.json");
const outClasses = path.join(root, "apps/web/src/data/game/classes.json");
const outIcons = path.join(root, "apps/web/public/game-icons");

const calc = await import(pathToFileURL(path.join(root, "packages/calc/src/index.ts")).href).catch(() => null);
if (!calc) throw new Error("Запускайте через tsx: npx tsx tools/import-skills.mjs");

const pak = openPak(pakPath);
const ru = pak.strings("strings_ru.dat");
const table = (name) => {
  const b = pak.file(name);
  return records(b, b[0], name);
};
const round = (x) => Math.round(x * 1e5) / 1e5;
const clean = (s) => (s ?? "").replace(/\r/g, "").trim();

// Иконки: число — icons/db_icons/large/<n>.imgp, "st<n>" — подветки
const icons = new Set();
/** Непрозрачная область картинки RGBA */
function opaqueBox(w, h, px) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
function crop(w, px, b) {
  const out = Buffer.alloc(b.w * b.h * 4);
  for (let y = 0; y < b.h; y++) px.copy(out, y * b.w * 4, ((b.y + y) * w + b.x) * 4, ((b.y + y) * w + b.x + b.w) * 4);
  return out;
}

function writeIcons() {
  fs.mkdirSync(outIcons, { recursive: true });
  let written = 0;
  for (const icon of icons) {
    const st = typeof icon === "string";
    const src = st ? `icons/talents_subtrees/large/${icon.slice(2)}.imgp` : `icons/db_icons/large/${icon}.imgp`;
    const dst = path.join(outIcons, `${icon}.png`);
    if (!pak.has(src) || (!st && fs.existsSync(dst))) continue;
    const im = pak.file(src);
    const w = im.readUInt32LE(4), h = im.readUInt32LE(8), px = im.subarray(12);
    // Подветки: арт баннера занимает только часть картинки 128×128 — обрезается по непрозрачному
    const box = st ? opaqueBox(w, h, px) : null;
    if (box) fs.writeFileSync(dst, pngBytes(box.w, box.h, crop(w, px, box)));
    else fs.writeFileSync(dst, pngBytes(w, h, px));
    written++;
  }
  return written;
}

// ---------- Навыки ----------
const skills = new Map();
for (const r of table("skills.csd")) skills.set(r.readUInt32LE(0), r);
const skillName = (id) => ru.get(skills.get(id)?.readUInt32LE(4));
const skillIcon = (id) => skills.get(id)?.readUInt32LE(12);

// Числа по уровням: из архива, а где их нет (с 2026-12-24 — нигде) — последние известные (tools/data/skill-values.json)
const savedValues = readSkillValues();

/** Уровни навыка: описание эффекта и числа %1…%n по уровням */
function skillLevels(r) {
  const values = parseSkillValues(r) ?? savedValues.get(r.readUInt32LE(0));
  if (!values) return null;
  const levels = values.levels.map((level) => {
    const v = [...level];
    while (v.length && v[v.length - 1] === 0) v.pop();
    return v;
  });
  return { max: r[116], desc: clean(ru.get(r.readUInt32LE(117))), percent: values.percent, levels };
}

const usedSkills = new Set();

// ---------- Внеклассовые учебники ----------
const books = [];
const bookSeen = new Set();
for (const r of table("skill_book_items.csd")) {
  if (r.readUInt32LE(36) !== 0) continue;
  const id = r.readUInt32LE(32);
  const s = skills.get(id);
  const name = skillName(id);
  if (bookSeen.has(id) || !s || !name || /[0-9a-zA-Z]/.test(name)) continue;
  bookSeen.add(id);
  const lv = skillLevels(s);
  if (!lv) {
    console.warn(`  учебник «${name}»: не разобраны уровни — пропущен`);
    continue;
  }
  icons.add(skillIcon(id));
  books.push({ id, name, icon: skillIcon(id), max: Math.max(1, lv.levels.length), desc: lv.desc, percent: lv.percent.slice(0, 4), levels: lv.levels });
}
books.sort((a, b) => a.name.localeCompare(b.name, "ru"));

// ---------- Реликвии ----------
const relicItems = new Map(table("skill_amplifier_items.csd").map((r) => [r.readUInt32LE(0), r]));
const relics = [];
for (const b of table("skill_amplifier_bonuses.csd")) {
  const item = relicItems.get(b.readUInt32LE(4));
  const name = item && ru.get(item.readUInt32LE(10));
  if (!name || /[0-9a-zA-Z]/.test(name) || /^[а-яё]/.test(name)) continue; // «реликвия …» строчной — служебные копии
  const p = [];
  for (let i = 0; i < 8; i++) p.push(round(b.readFloatLE(9 + 4 * i)));
  p.push(round(b.readFloatLE(54)), round(b.readFloatLE(50))); // %9 шанс, %10 секунды
  const percent = [...b.subarray(42, 50)].map((x) => (x === 1 ? 1 : 0));
  const skillIds = Array.from({ length: b[62] }, (_, i) => b.readUInt16LE(63 + 2 * i));
  skillIds.forEach((s) => usedSkills.add(s));
  const icon = item.readUInt16LE(14);
  icons.add(icon);
  relics.push({ id: item.readUInt32LE(0), name, icon, skills: skillIds, p, percent, desc: clean(ru.get(b.readUInt32LE(58))) });
}
relics.sort((a, b) => a.name.localeCompare(b.name, "ru"));

// ---------- Деревья талантов ----------
const talents = new Map();
for (const r of records(pak.file("talents.csd"), 0x23, "talents.csd")) {
  const name = ru.get(r.readUInt32LE(8));
  // +4 — вид узла в окне игры: 1 обычный, 4 «звёздная» рамка (усиления навыков), 3 узорная (крупные таланты)
  if (name) talents.set(r.readUInt32LE(0), { name, desc: clean(ru.get(r.readUInt32LE(12))), icon: r.readUInt32LE(16), kind: r.readUInt32LE(4) });
}
const subtrees = new Map();
for (const r of records(pak.file("talents_subtrees.csd"), 0x55, "talents_subtrees.csd")) {
  subtrees.set(r.readUInt32LE(0), { name: ru.get(r.readUInt32LE(4)) ?? "", icon: `st${r.readUInt32LE(12)}` });
}
/** Дерево «Путь …» → класс калькулятора (по названию класса в родительном падеже) */
const CLASS_TREE_NAMES = {
  "Путь паладина": "paladin", "Путь жреца": "priest", "Путь мага": "mage", "Путь варвара": "barbarian",
  "Путь разбойника": "rogue", "Путь шамана": "shaman", "Путь разящего клинка": "blade_dancer", "Путь рейнджера": "ranger",
  "Путь друида": "druid", "Путь рыцаря смерти": "death_knight", "Путь некроманта": "necromancer",
  "Путь чернокнижника": "warlock", "Путь искателя": "seeker", "Путь охотника": "hunter", "Путь стража": "warden",
  "Путь заклинателя": "charmer", "Путь храмовника": "templar", "Путь вождя": "chieftain", "Путь ловчего": "beastmaster",
  "Путь жнеца": "reaper",
};
const KIND = { 1: "tritons", 41: "holiday", 42: "holiday", 45: "holiday", 49: "almahad_guild", 50: "almahad_guild", 52: "almahad_guild" };
// Максимальные ранги: в архиве их нет, сервер присылает их с талантами персонажа (191). Известные — из записи
// ddmeter (tools/data/talent-ranks.json): по id таланта, а в деревьях классов — по позиции (у всех классов
// дерево одной формы, 123–127 из 127 узлов на тех же местах, что у Мага). Не нашлось — 3.
const ranks = JSON.parse(fs.readFileSync(path.join(root, "tools/data/talent-ranks.json"), "utf8"));
// Числа описаний по рангам (пакет 255, tools/update-talent-ranks.mjs): { "<талант>": { percent, ranks } }
const valuesFile = path.join(root, "tools/data/talent-values.json");
const talentValues = fs.existsSync(valuesFile) ? JSON.parse(fs.readFileSync(valuesFile, "utf8")) : {};
// Числа, записанные до обновления игры, в котором описание таланта изменилось (tools/data/talent-values-stale.json):
// %1… могли поменять смысл, поэтому на сайт они не идут, пока update-talent-ranks не запишет их заново
const staleFile = path.join(root, "tools/data/talent-values-stale.json");
const stale = new Set(fs.existsSync(staleFile) ? JSON.parse(fs.readFileSync(staleFile, "utf8")).talents : []);
// (число рангов из них по-прежнему годится для максимального ранга ячеек)
// Числа с форума разработчиков (tools/data/talent-values-forum.json) — где записей персонажей нет: узел помечается forum
const forumValues = JSON.parse(fs.readFileSync(path.join(root, "tools/data/talent-values-forum.json"), "utf8")).talents;
const recorded = (id) => (talentValues[id] && !stale.has(id) ? talentValues[id] : null);
/** Известный максимальный ранг: ddmeter видит только изученные ранги, поэтому «1» форум может поднять (одно число — 1 ранг) */
const knownRank = (id) => {
  const forum = recorded(id) ? 0 : (forumValues[id]?.ranks.length ?? 0);
  return ranks.talents[id] > 1 ? ranks.talents[id] : Math.max(ranks.talents[id] ?? 0, forum) || undefined;
};
const maxRank = (talent, kind, x, y) => knownRank(talent) ?? (kind === "class" ? ranks.classTreePositions[`${x}:${y}`] : undefined) ?? 3;

/** Узел дерева по таланту игры (без положения) */
function talentNode(id, max) {
  const t = talents.get(id);
  icons.add(t.icon);
  return {
    id,
    name: t.name,
    // %1… остаются: сайт подставляет числа ранга из values, а где их нет — «X»
    description: t.desc.replace(/\s+/g, " "),
    icon: t.icon,
    max,
    ...(recorded(id)
      ? { values: recorded(id) }
      : forumValues[id]
        ? { values: { percent: forumValues[id].percent, ranks: forumValues[id].ranks }, forum: forumValues[id].source }
        : {}),
    ...(t.kind === 3 || t.kind === 4 ? { frame: t.kind === 3 ? "major" : "skill" } : {}),
  };
}

const trees = {};
const classTrees = {};
for (const r of records(pak.file("talents_tree.csd"), 0x24, "talents_tree.csd")) {
  const id = r.readUInt32LE(0), name = ru.get(r.readUInt32LE(4)) ?? "";
  const raw = [];
  let p = 13;
  for (let i = 0; i < r[12]; i++) {
    const node = r.readUInt32LE(p), x = r.readUInt16LE(p + 4), y = r.readUInt16LE(p + 6), k = r[p + 8];
    const links = [];
    for (let j = 0; j < k; j++) links.push(r.readUInt32LE(p + 9 + 4 * j));
    p += 9 + 4 * k;
    raw.push({ node, x, y, links, value: r.readUInt32LE(p), type: r[p + 4] });
    p += 9;
  }
  const classId = CLASS_TREE_NAMES[name];
  const kind = classId ? "class" : KIND[id];
  if (!kind) continue;
  if (classId) classTrees[classId] = id;
  const byNode = new Map(raw.map((n) => [n.node, n]));
  // Требование через узел подветки — это требование выбрать ветку: в окне калькулятора узел подветки — отдельный.
  // Требование через ячейку класса (тип 3) — минус номер ячейки: сайт подставляет талант класса (classSlots)
  const pre = (n) =>
    n.links.map((l) => byNode.get(l)).filter((x) => x?.type === 1 || x?.type === 3).map((x) => (x.type === 3 ? -x.value : x.value));
  const nodes = raw
    .filter((n) => n.type === 1 && talents.has(n.value))
    .map((n) => ({
      ...talentNode(n.value, maxRank(n.value, kind, n.x, n.y)),
      row: n.x,
      col: n.y,
      pre: pre(n),
      sub: n.links.map((l) => byNode.get(l)).filter((x) => x?.type === 2).map((x) => x.value),
    }));
  // Ячейки гильдий Альмахада со своим талантом у каждого класса (talents_by_class.csd)
  const slots = raw.filter((n) => n.type === 3).map((n) => ({ slot: n.value, row: n.x, col: n.y, pre: pre(n) }));
  const subs = raw
    .filter((n) => n.type === 2)
    .map((n) => {
      const s = subtrees.get(n.value) ?? { name: `Подветка ${n.value}`, icon: null };
      if (s.icon) icons.add(s.icon);
      return { id: n.value, row: n.x, col: n.y, pre: n.links.map((l) => byNode.get(l)?.value).filter(Boolean), name: s.name, icon: s.icon };
    });
  trees[id] = { id, name, kind, nodes, subtrees: subs, ...(slots.length ? { slots } : {}) };
}

// talents_by_class.csd: `ячейка:u32 | n:u8 | n × (класс игры:u32 | талант:u32)` — какой талант класс видит в ячейке
// (узел типа 3) деревьев гильдий Альмахада. Классы игры 1…20 — в порядке CLASS_TREE_NAMES.
const GAME_CLASSES = Object.values(CLASS_TREE_NAMES);
const classSlots = {};
{
  const b = pak.file("talents_by_class.csd");
  const slotRecords = records(b, b[0], "talents_by_class.csd").map((r) => ({
    slot: r.readUInt32LE(0),
    entries: Array.from({ length: r[4] }, (_, i) => ({ cls: GAME_CLASSES[r.readUInt32LE(5 + 8 * i) - 1], talent: r.readUInt32LE(9 + 8 * i) })),
  }));
  // Ранг ячейки — один на все классы: у Мага (191) ячейки 1–3 и 12 — 1 ранг, 4–11 — 2; так же «Энергетическое
  // гниение» Чернокнижника (ячейка 12) — 1/1. Берём известный ранг таланта любого класса в этой ячейке.
  const slotMax = {};
  for (const { slot, entries } of slotRecords) {
    const known = new Set(entries.map((e) => ranks.talents[e.talent]).filter(Boolean));
    if (known.size === 1) slotMax[slot] = [...known][0];
  }
  for (const { slot, entries } of slotRecords) {
    for (const { cls, talent } of entries) {
      if (!cls || !talents.has(talent)) continue;
      // Ранги: из записи персонажа (talent-ranks.json), иначе по числу рангов в пакете 255, иначе ранг ячейки, иначе 3
      const max = knownRank(talent) ?? talentValues[talent]?.ranks.length ?? slotMax[slot] ?? 3;
      (classSlots[cls] ??= {})[slot] = talentNode(talent, max);
    }
  }
}

// Иконки навыков и талантов калькулятора: навыки — по id игры, таланты без узла — по названию
const norm = (s) => s.toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9]+/g, " ").trim();
const byName = new Map();
for (const [id, t] of talents) if (!byName.has(norm(t.name))) byName.set(norm(t.name), t.icon);
for (const [id] of skills) {
  const n = skillName(id);
  if (n && !byName.has(norm(n))) byName.set(norm(n), skillIcon(id));
}
const classes = {};
for (const c of calc.WS_CLASSES) {
  const skillIcons = {};
  for (const s of c.skills) {
    const gameId = calc.SKILL_GAME_IDS[s.id];
    const talentId = calc.SKILL_GAME_TALENT_IDS[s.id];
    const icon = gameId != null ? skillIcon(gameId) : talentId != null ? talents.get(talentId)?.icon : undefined;
    if (icon != null) {
      skillIcons[s.id] = icon;
      icons.add(icon);
    }
  }
  const talentIcons = {};
  for (const t of calc.WS_TALENTS[c.id] ?? []) {
    // Навык игры по id (навыки серий доспехов и т.п.), иначе — по названию
    const gameSkill = calc.TALENT_GAME_SKILL_IDS[t.id] ?? calc.TALENT_SKILL_ICON_IDS[t.id];
    const icon =
      gameSkill != null && skills.has(gameSkill)
        ? skillIcon(gameSkill)
        : byName.get(norm(t.name.split(":").pop().replace(/\s+\d+$/, "")));
    if (icon != null) {
      talentIcons[t.id] = icon;
      icons.add(icon);
    }
  }
  classes[c.id] = { tree: classTrees[c.id] ?? null, skillIcons, talentIcons };
}

// Названия навыков, к которым подходят реликвии и которые есть в калькуляторе
for (const id of Object.values(calc.SKILL_GAME_IDS)) usedSkills.add(id);
const skillNames = {};
for (const id of [...usedSkills].sort((a, b) => a - b)) {
  const n = skillName(id);
  if (n) {
    skillNames[id] = [n, skillIcon(id)];
    icons.add(skillIcon(id));
  }
}

const header =
  "/* Сгенерировано tools/import-skills.mjs из архива игры " + pak.version + " — не править руками. */\n" +
  'import type { GameBook, GameRelic } from "../game-skills-types";\n\n';
fs.writeFileSync(
  outCalc,
  header +
    `/** Внеклассовые учебники: числа %1…%n по уровням (проценты — доли: 0.1 = 10%) */\nexport const GAME_BOOKS: GameBook[] = ${JSON.stringify(books)};\n\n` +
    `/** Реликвии: p — %1…%10 (%9 шанс, %10 секунды), skills — навыки игры, к которым подходят */\nexport const GAME_RELICS: GameRelic[] = ${JSON.stringify(relics)};\n\n` +
    `/** id навыка игры → [название, иконка] */\nexport const GAME_SKILL_NAMES: Record<number, [string, number]> = ${JSON.stringify(skillNames)};\n`,
);
fs.mkdirSync(path.dirname(outTrees), { recursive: true });
fs.writeFileSync(outTrees, JSON.stringify({ version: pak.version, trees, classSlots }) + "\n");
fs.writeFileSync(outClasses, JSON.stringify(classes, null, 1) + "\n");
const written = writeIcons();
console.log(
  `архив ${pak.version}: учебников ${books.length}, реликвий ${relics.length}, деревьев ${Object.keys(trees).length} ` +
    `(классов ${Object.keys(classTrees).length}), иконок ${icons.size} (новых ${written})`,
);
