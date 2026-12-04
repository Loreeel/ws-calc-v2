/**
 * Импорт экипировки из архива игры: все предметы (оружие, броня, бижутерия) с бонусами на +0,
 * что может носить каждый класс, руны и кристаллы (чары) с их значениями.
 *
 *   node tools/import-equipment.mjs [путь к warspear.pak]
 *   make import-equipment
 *
 * Архив по умолчанию: WARSPEAR_PAK или ../ws-dd-counter/game-files/warspear.pak.
 * Результат (коммитится):
 *   apps/web/public/game-data/equipment.json — справочник, сайт загружает его при открытии вкладки (формат — EquipmentData в packages/calc/src/equipment.ts)
 *   apps/web/public/game-icons/<icon>.png  — иконки предметов и чар
 *
 * Форматы (разобраны в ../ws-dd-counter, docs/character.md; архив 2026-10-22):
 *   weapons/armors/jewelry.csd: +0 u32 id, +4 u8 тип, +5 u8 подтип, +10 u32 строка названия, +14 u16 иконка,
 *     +22 u8 требуемый уровень, +32 u8 n, n × u16 бонус, u8 n, n × u32 значение ×100.
 *     Тип: 0 оружие ближнего боя, 1 дальнего боя и посохи, 2 тело, 3 щит, 4 плащ, 5 голова, 6 пояс, 7 руки,
 *     8 ноги, 9 амулет, 10 кольцо, 37 браслет. Подтип брони: 0 ткань, 1 кожа, 2 латы; оружия — вид оружия.
 *   skill_matrix.csd: `07 | len | класс:u8 | n:u8 | n × навык:u32` — базовые навыки класса, среди них навыки
 *     владения: 22 ткань, 3 кожа, 51 латы, 40 щиты, оружие — WEAPON_SKILL.
 *   classes.csd: по 30 байт, +2 u32 id класса, +10 u16 строка названия.
 *   rune_items.csd / crystal_items.csd: как предметы; +4 тип (16 руна, 17 кристалл — постоянное значение;
 *     23 / 24 — значение от уровня предмета), +5 подтип оружия (кристаллы урона) или 255, +32 u16 бонус,
 *     +34 u16 маска мест (бит — тип предмета, см. MASK_BITS), +36 u32 значение ×100 (0 — по формуле).
 *   formula_flexible_bonus.csd: `bonus:u16 | категория:u8 (23 руны, 24 кристаллы) | ff | ?:u8 |
 *     5 × f64 коэффициенты многочлена от уровня | десятичных знаков:u16`.
 *   talents.csd: `23 | len | id:u32 | категория:u32 | название:u32 | описание:u32 | …` — таланты «Чарующий …»
 *     распознаются по описанию (CHARM_PLACES).
 *   bonuses.dat: по 16 байт `id:u16 | ?:u16 | строка:u32 | описание:u32 | флаги:u32`, флаги ≠ 0 — проценты.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openPak, pngBytes, records } from "./pak.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pakPath = path.resolve(process.argv[2] ?? process.env.WARSPEAR_PAK ?? path.join(root, "../ws-dd-counter/game-files/warspear.pak"));
const outData = path.join(root, "apps/web/public/game-data/equipment.json");
const outIcons = path.join(root, "apps/web/public/game-icons");

const pak = openPak(pakPath);
const ru = pak.strings("strings_ru.dat");
const table = (name) => {
  const b = pak.file(name);
  return records(b, b[0], name);
};

/** Навык владения → подтип оружия */
const WEAPON_SKILL = { 10: 0, 2: 1, 78: 2, 1: 3, 76: 4, 222: 5, 81: 6, 223: 7, 21: 8, 34: 10, 97: 11 };
const ARMOR_SKILL = { 22: 0, 3: 1, 51: 2 };
const SHIELD_SKILL = 40;
/** Бит маски мест чар → тип предмета (оружие: 0 одноручное, 1 двуручное ближнего боя, 2 дальнего боя и посохи) */
const MASK_BITS = { 3: 2, 4: 3, 5: 4, 6: 5, 7: 6, 8: 7, 9: 8, 10: 10, 11: 9, 12: 37 };
const SLOT_TYPES = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 37]);

/** Тестовые и служебные шаблоны: «Рубашка21», «Щит раре», «накидка механика 1» */
const isTestName = (name) => /[0-9a-zA-Z]/.test(name) || /^[а-яё]/.test(name) || /\b(раре|Уник|Хероик)\b/.test(name);

const icons = new Set();

// Бонусы
const bonusNames = new Map();
const bonusesDat = pak.file("bonuses.dat");
for (let o = 0; o < bonusesDat.length; o += 16) {
  const name = ru.get(bonusesDat.readUInt32LE(o + 4));
  if (name) bonusNames.set(bonusesDat.readUInt16LE(o), [name, bonusesDat.readUInt32LE(o + 12) ? 1 : 0]);
}
const usedBonuses = new Set();

// Предметы
const items = [];
const seen = new Map();
for (const file of ["weapons.csd", "armors.csd", "jewelry.csd"]) {
  for (const r of table(file)) {
    const name = ru.get(r.readUInt32LE(10));
    const type = r[4];
    if (!name || isTestName(name) || !SLOT_TYPES.has(type)) continue;
    const n = r[32];
    if (!n || n > 8 || r[33 + 2 * n] !== n) continue; // предметы без бонусов (костюмы и т.п.)
    const bonuses = [], values = [];
    for (let i = 0; i < n; i++) {
      bonuses.push(r.readUInt16LE(33 + 2 * i));
      values.push(r.readUInt32LE(34 + 2 * n + 4 * i));
    }
    const level = r[22], sub = r[5], icon = r.readUInt16LE(14);
    // Серия (item_sets.csd) — последний u16 записи оружия и брони; у бижутерии запись другая, серий нет
    const set = file === "jewelry.csd" ? 0 : r.readUInt16LE(r.length - 2);
    // Одинаковые шаблоны (разные id одного предмета) — один раз
    const key = [name, type, sub, level, bonuses, values, set].join("|");
    if (seen.has(key)) continue;
    seen.set(key, true);
    bonuses.forEach((b) => usedBonuses.add(b));
    icons.add(icon);
    items.push(set ? [r.readUInt32LE(0), name, type, sub, level, icon, bonuses, values, set] : [r.readUInt32LE(0), name, type, sub, level, icon, bonuses, values]);
  }
}

// Серии предметов: item_sets.csd `3c | len | id:u32 | бонус₁:u16 | бонус₂:u16 | значение₁×100:u32 | значение₂×100:u32`.
// Первый бонус действует с двух надетых предметов серии (проверено: «чаровников Великого Совета» — балахон и башмаки
// дают Перезарядку навыков 8.8%, ../ws-dd-counter, docs/character.md); второй — предположительно при полной серии
// (full — сколько разных мест у предметов серии).
const itemSets = {};
{
  const places = new Map();
  for (const it of items) if (it[8]) (places.get(it[8]) ?? places.set(it[8], new Set()).get(it[8])).add(it[2] === 0 || it[2] === 1 ? "weapon" : it[2]);
  for (const r of table("item_sets.csd")) {
    const id = r.readUInt32LE(0);
    if (!places.has(id)) continue;
    const pairs = [[r.readUInt16LE(4), r.readUInt32LE(8)], [r.readUInt16LE(6), r.readUInt32LE(12)]].filter(([b, v]) => b && v && b !== 79); // 79 «Базовый навык» — значение похоже на id навыка, не число
    if (!pairs.length) continue;
    pairs.forEach(([b]) => usedBonuses.add(b));
    itemSets[id] = { bonuses: pairs, full: Math.max(2, places.get(id).size) };
  }
}
items.sort((a, b) => a[2] - b[2] || b[4] - a[4] || a[1].localeCompare(b[1], "ru"));

// Классы: что носят
const classNames = new Map();
const classesCsd = pak.file("classes.csd");
for (let i = 0; i < classesCsd.length; i += 30) {
  const name = ru.get(classesCsd.readUInt16LE(i + 10));
  if (name) classNames.set(classesCsd.readUInt32LE(i + 2), name);
}
const classes = {};
for (const r of records(pak.file("skill_matrix.csd"), 0x07, "skill_matrix.csd")) {
  const name = classNames.get(r[0]);
  if (!name) continue;
  const skills = Array.from({ length: r[1] }, (_, i) => r.readUInt32LE(2 + 4 * i));
  const entry = (classes[name] ??= { id: r[0], armor: [], weapons: [], shield: false });
  for (const s of skills) {
    if (s in ARMOR_SKILL && !entry.armor.includes(ARMOR_SKILL[s])) entry.armor.push(ARMOR_SKILL[s]);
    if (s in WEAPON_SKILL && !entry.weapons.includes(WEAPON_SKILL[s])) entry.weapons.push(WEAPON_SKILL[s]);
    if (s === SHIELD_SKILL) entry.shield = true;
  }
}
for (const c of Object.values(classes)) {
  c.armor.sort((a, b) => a - b);
  c.weapons.sort((a, b) => a - b);
}

// Формулы чар от уровня
const flexible = {};
for (const r of table("formula_flexible_bonus.csd")) {
  const cat = r[2];
  if (cat !== 23 && cat !== 24) continue;
  const k = Array.from({ length: 5 }, (_, i) => r.readDoubleLE(6 + 8 * i));
  flexible[`${cat}:${r.readUInt16LE(0)}`] = { k, decimals: r.readUInt16LE(46) };
}

// Чары, у которых формулы в архиве нет: подобрано по значениям из пакетов сервера (219) всех записей ddmeter
// (../ws-dd-counter, docs/character.md), с учётом великих (+4 уровня) и «Чарующих» талантов (+1):
// Пронзающая атака — 27 точек (плащ, пояс, браслет), Сила атаки — 14 (ботинки, амулет), Истощающий зной — 2 (посох).
const FITTED = {
  89: { k: [0.7, 0.1, 0, 0, 0], decimals: 1, fitted: true },
  68: { k: [0, 0.1, 0, 0, 0], decimals: 1, fitted: true },
  102: { k: [0, 0.4, 0, 0, 0], decimals: 1, fitted: true },
};

// Руны и кристаллы
const enchants = [];
const enchantSeen = new Map();
for (const file of ["rune_items.csd", "crystal_items.csd"]) {
  for (const r of table(file)) {
    const name = ru.get(r.readUInt32LE(10));
    const kind = r[4];
    if (!name || isTestName(name) || ![16, 17, 23, 24].includes(kind)) continue;
    const bonus = r.readUInt16LE(32), maskBits = r.readUInt16LE(34), value = r.readUInt32LE(36);
    const weaponSub = r[5] === 255 ? null : r[5];
    const types = new Set();
    let weapon = maskBits & 7;
    if (!maskBits && weaponSub != null) weapon = 7;
    for (const [bit, type] of Object.entries(MASK_BITS)) if (maskBits & (1 << Number(bit))) types.add(type);
    const formula = kind >= 23 ? (flexible[`${kind}:${bonus}`] ?? FITTED[bonus]) : undefined;
    // Урон оружия (кристаллы под вид оружия): формулы в архиве нет, считает сервер — модель в калькуляторе
    const weaponDamage = kind === 24 && !formula && weaponSub != null && (bonus === 8 || bonus === 9);
    if (kind >= 23 && !formula && !weaponDamage) {
      console.warn(`  нет формулы для «${name}» (бонус ${bonus}) — пропущен`);
      continue;
    }
    // Варианты одного кристалла («Ледяной …», «Сумрачный …») — один раз, под простым названием («Кристалл …»)
    const key = [bonus, maskBits, weaponSub, value, kind, weaponDamage].join("|");
    const twin = enchantSeen.get(key);
    if (twin) {
      const rank = (n) => (/^(Кристалл|Руна) /.test(n) ? 0 : 1000) + n.length;
      // и иконку простого: у «Сумрачного …» и т. п. она своя (красная у «Сумрачного кристалла смертоносности»)
      if (rank(name) < rank(twin.name)) Object.assign(twin, { name, icon: r.readUInt16LE(14) }), icons.add(twin.icon);
      continue;
    }
    usedBonuses.add(bonus);
    const icon = r.readUInt16LE(14);
    icons.add(icon);
    const enchant = {
      id: r.readUInt32LE(0),
      name,
      kind: kind === 16 || kind === 23 ? "rune" : "crystal",
      bonus,
      /** Битовая маска: 1 одноручное, 2 двуручное, 4 дальнего боя и посохи */
      weapon,
      types: [...types].sort((a, b) => a - b),
      weaponSub,
      level: r[22],
      icon,
      ...(formula ? { formula } : weaponDamage ? { weaponDamage: true } : { value }),
    };
    enchantSeen.set(key, enchant);
    enchants.push(enchant);
  }
}
const variable = (e) => Number(!!(e.formula || e.weaponDamage));
// Остаются только универсальные чары (значение от уровня предмета, есть великие); фиксированные варианты
// («Тусклый …», «Ясный …» и т. п.) убраны, их id ведут на универсальные того же вида и бонуса (retiredEnchants)
const retiredEnchants = retireFixed(enchants);
enchants.sort((a, b) => variable(b) - variable(a) || a.bonus - b.bonus || b.level - a.level);

function retireFixed(list) {
  const kept = list.filter(variable);
  const retired = {};
  for (const e of list.filter((x) => !variable(x))) {
    const same = kept.filter((k) => k.kind === e.kind && k.bonus === e.bonus);
    const to = same.find((k) => k.weaponSub === e.weaponSub && k.weapon === e.weapon) ??
      same.find((k) => k.weapon & e.weapon || k.types.some((t) => e.types.includes(t))) ?? same[0];
    if (to) retired[e.id] = to.id;
  }
  list.splice(0, list.length, ...kept);
  return retired;
}

// Таланты «Чарующий …» праздничных деревьев: «Увеличивает бонус от зачарования колец руной вампиризма на %2
// уровень» — чары в этом месте считаются на уровень выше. Чисел в архиве нет; по пакетам сервера — 1 уровень
// (все такие таланты 1/1; ../ws-dd-counter, docs/character.md).
const CHARM_PLACES = { колец: [10], браслетов: [37], амулетов: [9], плащей: [4], ботинок: [8], оружия: [0, 1], доспехов: [2], поясов: [6], шлемов: [5], перчаток: [7] };
const charms = [];
for (const r of records(pak.file("talents.csd"), 0x23, "talents.csd")) {
  const name = ru.get(r.readUInt32LE(8)), desc = ru.get(r.readUInt32LE(12)) ?? "";
  const m = /^Увеличивает бонус от зачарования (\S+) (руной|кристаллом) (\S+) на %2 уровень\.?$/.exec(desc);
  if (!name || !m) continue;
  const types = CHARM_PLACES[m[1]];
  const enchantName = `${m[2] === "руной" ? "Руна" : "Кристалл"} ${m[3]}`;
  const enchant = enchants.find((e) => e.name === enchantName && e.formula);
  if (!types || !enchant) {
    // «пронзания», «убойности» — чар без формулы нет в справочнике
    console.warn(`  талант «${name}»: нет места «${m[1]}» или чар «${enchantName}» с формулой — пропущен`);
    continue;
  }
  charms.push({ talent: r.readUInt32LE(0), name, bonus: enchant.bonus, types, levels: 1 });
}
charms.sort((a, b) => a.bonus - b.bonus || a.types[0] - b.types[0]);

// Иконки
fs.mkdirSync(outIcons, { recursive: true });
let written = 0;
for (const icon of icons) {
  const src = `icons/db_icons/large/${icon}.imgp`;
  const dst = path.join(outIcons, `${icon}.png`);
  if (!pak.has(src) || fs.existsSync(dst)) continue;
  const im = pak.file(src);
  const w = im.readUInt32LE(4), h = im.readUInt32LE(8);
  fs.writeFileSync(dst, pngBytes(w, h, im.subarray(12)));
  written++;
}

const out = {
  version: pak.version,
  bonuses: Object.fromEntries([...usedBonuses].sort((a, b) => a - b).filter((b) => bonusNames.has(b)).map((b) => [b, bonusNames.get(b)])),
  classes,
  enchants,
  retiredEnchants,
  charms,
  sets: itemSets,
  items,
};
fs.mkdirSync(path.dirname(outData), { recursive: true });
fs.writeFileSync(outData, JSON.stringify(out) + "\n");
console.log(
  `архив ${pak.version}: предметов ${items.length}, чар ${enchants.length} (от уровня ${enchants.filter(variable).length}), ` +
    `талантов на чары ${charms.length}, классов ${Object.keys(classes).length}, иконок ${icons.size} (новых ${written})`,
);
console.log(`→ ${path.relative(root, outData)} (${Math.round(fs.statSync(outData).size / 1024)} КБ)`);
