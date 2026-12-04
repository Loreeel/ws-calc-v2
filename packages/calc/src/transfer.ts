/**
 * Перенос персонажа из ddmeter (../ws-dd-counter, «Мой персонаж» → «Перенести в калькулятор»).
 * Формат кода общий с ddmeter (prod/src/lib/character/transfer.ts), менять вместе:
 *
 *   код  = "wsc1." + base64url(deflate-raw(JSON))   ("wsc0." + base64url(JSON) — без сжатия)
 *   ссылка = <сайт>#char=<код>
 *   JSON = {
 *     v: 1, n: имя, c: id класса в игре (1 Паладин … 20 Жнец) | null,
 *     e: [[ячейка, предмет, +N, [[бонус, значение×100, великие 0|1], …], [[бонус, значение×100], …]], …]
 *        чары — как их присылает сервер; последний список — прибавки талантов «Закалённое …»
 *     s: [[навык, уровень], …], r: [[навык, реликвия], …] реликвии в билде, b: [навык, …] активные учебники,
 *     t: [[дерево, талант, ранг], …] взятые таланты,
 *     p: [[параметр, значение], …] окно персонажа с этим комплектом (пакет 40, проценты × 100) — необязательно,
 *     l: уровень — необязательно
 *   }  — все id игровые.
 *
 * Здесь — разбор кода и то, что не зависит от сайта: класс, экипировка, навыки, реликвии, учебники, «Чарующие» таланты.
 * Узлы деревьев талантов переносит сайт (apps/web/src/features/transfer.ts): деревья есть только у него.
 */
import { WS_CLASSES } from "./data/classes";
import { SKILL_GAME_IDS, SKILL_GAME_TALENT_IDS, TALENT_GAME_SKILL_IDS, TALENT_GAME_SKILL_WEAPON, type WeaponSpec } from "./data/game-ids";
import { bookStatBonus, gameBook, setBook } from "./books";
import { guildStatBonus } from "./guild";
import { relicById } from "./relics";
import { WS_TALENTS } from "./data/talents";
import {
  charmLevels,
  enchantFits,
  enchantValue,
  GAME_CLASS_ID,
  GEAR_SLOTS,
  hasGreat,
  isTwoHanded,
  isWeapon,
  itemSub,
  setGearPick,
  type EnchantDef,
  type EquipmentIndex,
  type GearPick,
  type ItemRow,
} from "./equipment";
import { addSkillRelic, getSkillConfig, selectClass, setSkillLevel, setTalentLevel, type CalcState } from "./state";

export interface CharacterTransfer {
  v: 1;
  n: string;
  c: number | null;
  e: [slot: number, item: number, upgrade: number, enchants: [number, number, number][], extra: [number, number][]][];
  s: [skill: number, level: number][];
  r: [skill: number, relic: number][];
  b: number[];
  t: [tree: number, talent: number, rank: number][];
  p?: [param: number, value: number][];
  l?: number;
}

/**
 * Параметры окна персонажа (пакет 40; ../ws-dd-counter, core/src/character.rs). Номера определены по записи
 * №105 (сравнением четырёх комплектов с суммой их бонусов) и сверены с записью №107 и снимком окна «Характеристики»,
 * сделанными одновременно.
 * percent — значение × 100. 20, 21 — защита в процентах («7201/52.5%» в окне).
 */
export const GAME_PARAMS: Record<number, { name: string; percent?: true; stat?: string }> = {
  0: { name: "Физическая сила" },
  1: { name: "Магическая сила" },
  5: { name: "Физическая защита" },
  6: { name: "Магическая защита" },
  12: { name: "Критический удар", percent: true },
  13: { name: "Уклонение", percent: true, stat: "dodge" },
  14: { name: "Точность", percent: true, stat: "accuracy" },
  15: { name: "Устойчивость", percent: true, stat: "resilience" },
  16: { name: "Скорость атаки", percent: true, stat: "attackSpeed" },
  17: { name: "Пробивная способность", percent: true, stat: "penetrationPower" },
  20: { name: "Физическая защита, %", percent: true },
  21: { name: "Магическая защита, %", percent: true },
  25: { name: "Здоровье", stat: "hp" },
  31: { name: "Надёжность", percent: true },
  27: { name: "Кража здоровья", percent: true, stat: "lifeSteal" },
  28: { name: "Оглушение", percent: true },
  29: { name: "Ярость", percent: true, stat: "rage" },
  30: { name: "Отражение урона", percent: true },
  32: { name: "Свирепость", percent: true, stat: "ferocity" },
  33: { name: "Сопротивление", percent: true },
  42: { name: "Пронзающая атака", percent: true },
  45: { name: "Сила критического урона", percent: true, stat: "critDamagePower" },
  46: { name: "Истощающий зной", percent: true },
  50: { name: "Сила навыков", percent: true, stat: "skillPower" },
};

/** Значение параметра в единицах окна игры (проценты — 27.79, а не 2779) */
export const gameParamValue = (param: number, raw: number) => (GAME_PARAMS[param]?.percent ? raw / 100 : raw);

const CODE = /wsc([01])\.([A-Za-z0-9_-]+)/;

/** Есть ли в тексте код персонажа (сам код или ссылка с ним) */
export const hasCharacterCode = (text: string) => CODE.test(text);

function fromBase64url(s: string): Uint8Array {
  const b = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

const isList = (x: unknown): x is unknown[] => Array.isArray(x);

/** Разбирает код (или ссылку с кодом). Бросает ошибку с понятным текстом */
export async function decodeCharacterCode(text: string): Promise<CharacterTransfer> {
  const m = CODE.exec(text);
  if (!m) throw new Error("Не найден код персонажа — он начинается с «wsc1.»");
  let bytes: Uint8Array;
  try {
    bytes = fromBase64url(m[2]!);
    if (m[1] === "1") {
      const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      bytes = new Uint8Array(await new Response(stream).arrayBuffer());
    }
  } catch {
    throw new Error("Код повреждён — скопируйте его заново");
  }
  let data: CharacterTransfer;
  try {
    data = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new Error("Код повреждён — скопируйте его заново");
  }
  if (data?.v !== 1) throw new Error("Код от другой версии ddmeter — обновите калькулятор или ddmeter");
  if (![data.e, data.s, data.r, data.b, data.t].every(isList)) throw new Error("Код повреждён — скопируйте его заново");
  return data;
}

export interface TransferReport {
  name: string;
  /** Класс калькулятора; null — класс не известен или его нет в калькуляторе */
  classId: string | null;
  items: number;
  /** Предметов, которых нет в справочнике или нет такой ячейки */
  itemsSkipped: number;
  enchants: number;
  /** Чары, у которых значение калькулятора не совпало с игрой (или не нашлись) */
  enchantsDiffer: string[];
  skills: number;
  relics: number;
  charms: number;
  /** Учебников перенесено (активных в билде) */
  books: number;
  /** Характеристик, записанных в поля калькулятора */
  stats: number;
  /** Строки для отчёта о том, что не перенесено */
  notes: string[];
}

/**
 * Какие чары игры это: бонус, место и значение. Сначала — с точно совпавшим значением, иначе — от уровня
 * (формула), иначе — с ближайшим постоянным значением.
 */
function findEnchant(idx: EquipmentIndex, row: ItemRow, bonus: number, value: number, great: boolean, charms: number[]) {
  const options = idx.data.enchants.filter((e) => e.bonus === bonus && enchantFits(e, row));
  const valueOf = (e: EnchantDef) =>
    Math.round(enchantValue(e, row, great && hasGreat(e), charmLevels(idx.data, e, row, charms)).value * 100);
  const exact = options.find((e) => valueOf(e) === value);
  if (exact) return { enchant: exact, exact: true };
  const variable = options.find((e) => e.formula || e.weaponDamage);
  if (variable) return { enchant: variable, exact: false };
  const closest = [...options].sort((a, b) => Math.abs(valueOf(a) - value) - Math.abs(valueOf(b) - value))[0];
  return closest ? { enchant: closest, exact: false } : null;
}

/**
 * Применяет перенесённого персонажа: класс (сбрасывает таланты, как смена класса), экипировка (прежняя снимается),
 * «Чарующие» таланты, уровни навыков и их реликвии, пассивные навыки-таланты.
 */
export function applyCharacter(state: CalcState, t: CharacterTransfer, idx: EquipmentIndex): TransferReport {
  const report: TransferReport = {
    name: t.n,
    classId: null,
    items: 0,
    itemsSkipped: 0,
    enchants: 0,
    enchantsDiffer: [],
    skills: 0,
    relics: 0,
    charms: 0,
    books: 0,
    stats: 0,
    notes: [],
  };

  const classId = Object.entries(GAME_CLASS_ID).find(([, id]) => id === t.c)?.[0] ?? null;
  if (classId && WS_CLASSES.some((c) => c.id === classId)) {
    selectClass(state, classId);
    report.classId = classId;
  } else report.notes.push("Класс не известен или его нет в калькуляторе — выберите его сами.");

  // «Чарующие» таланты — до экипировки: от них зависят значения чар
  const taken = new Set(t.t.filter(([, , rank]) => rank > 0).map(([, talent]) => talent));
  const charms = (idx.data.charms ?? []).map((c) => c.talent).filter((id) => taken.has(id));
  if (charms.length) state.charms = [...new Set(charms)].sort((a, b) => a - b);
  else delete state.charms;
  report.charms = state.charms?.length ?? 0;

  // Экипировка: прежняя снимается (с её уроном в сетке); оружие — раньше левой руки
  for (const slot of Object.keys(state.gear ?? {})) setGearPick(state, Number(slot), null, idx);
  const entries = [...t.e].sort((a, b) => (a[0] === 2 ? -1 : b[0] === 2 ? 1 : 0));
  for (const [slot, item, upgrade, enchants, extra] of entries) {
    // Ячейки без бонусов в калькуляторе (7 — костюм) пропускаются
    if (!GEAR_SLOTS.some((s) => s?.id === slot)) continue;
    const row = idx.item(item);
    if (!row) {
      report.itemsSkipped++;
      continue;
    }
    const picks: GearPick["enchants"] = [];
    for (const [bonus, value, great] of enchants) {
      const found = findEnchant(idx, row, bonus, value, !!great, charms);
      const name = idx.data.bonuses[bonus]?.[0] ?? `бонус ${bonus}`;
      if (!found) {
        report.enchantsDiffer.push(`${row[1]}: ${name} ${value / 100} — у этих чар нет формулы, не перенесены`);
        continue;
      }
      picks.push({ id: found.enchant.id, ...(great && hasGreat(found.enchant) ? { great: true } : {}) });
      report.enchants++;
      if (!found.exact) report.enchantsDiffer.push(`${row[1]}: ${name} — в игре ${value / 100}`);
    }
    const pick: GearPick = { item, upgrade: Math.min(Math.max(upgrade, 0), 10), enchants: picks };
    if (extra.length) pick.extra = extra.map(([bonus, value]) => ({ bonus, value }));
    setGearPick(state, slot, pick, idx);
    report.items++;
  }

  // Навыки и реликвии
  const levels = new Map(t.s);
  const skills = WS_CLASSES.find((c) => c.id === report.classId)?.skills ?? [];
  for (const skill of skills) {
    const gameId = SKILL_GAME_IDS[skill.id];
    const talentId = SKILL_GAME_TALENT_IDS[skill.id];
    const level = gameId != null ? levels.get(gameId) : talentId != null && taken.has(talentId) ? 1 : undefined;
    if (!level) continue;
    setSkillLevel(state, skill.id, Math.min(level, skill.maxLevel));
    report.skills++;
    if (gameId == null) continue;
    getSkillConfig(state, skill.id).relics = [];
    for (const [s, relic] of t.r) {
      if (s !== gameId) continue;
      const def = relicById(`relic_${relic}`);
      if (!def || (def.allowedSkills && !def.allowedSkills.includes(skill.id))) continue;
      addSkillRelic(state, skill.id, def.id);
      report.relics++;
    }
  }
  // Пассивные навыки — таланты калькулятора; разделённые по оружию — по оружию в руках (ячейки 2 и 4)
  const wielded = wieldedWeapons(t, idx);
  for (const talent of (report.classId && WS_TALENTS[report.classId]) || []) {
    const gameId = TALENT_GAME_SKILL_IDS[talent.id];
    const level = gameId != null ? levels.get(gameId) : undefined;
    const needs = TALENT_GAME_SKILL_WEAPON[talent.id];
    if (needs && !wielded.has(needs)) continue;
    if (level) setTalentLevel(state, talent.id, Math.min(level, talent.maxLevel || 1));
  }
  // Внеклассовые учебники: активные в билде, уровень — из списка навыков
  for (const id of Object.keys(state.books ?? {})) setBook(state, Number(id), 0);
  for (const id of t.b) {
    if (!gameBook(id)) continue;
    setBook(state, id, levels.get(id) || 1);
    report.books++;
  }

  // Уровень и характеристики окна персонажа
  if (t.l) state.stats.level = Math.min(Math.max(t.l, 1), 34);
  if (t.p?.length) {
    state.gameStats = Object.fromEntries(t.p.map(([k, v]) => [String(k), v]));
    report.stats = deriveGameStats(state);
    report.notes.push("В характеристиках окна игры уже учтены навыки гильдии — отметьте их уровни на вкладке «Гильдия», калькулятор вычтет их прибавку.");
  } else {
    delete state.gameStats;
    report.notes.push("Характеристик в коде нет — их даёт ddmeter с выгрузками комплектов после 2 декабря 2026.");
  }
  return report;
}

/** Какие варианты оружия (WeaponSpec) подходят к оружию в правой (2) и левой (4) руке */
function wieldedWeapons(t: CharacterTransfer, idx: EquipmentIndex): Set<WeaponSpec> {
  const sub = (slot: number) => {
    const id = t.e.find(([s]) => s === slot)?.[1];
    const row = id != null ? idx.item(id) : undefined;
    return row && isWeapon(row) ? itemSub(row) : null;
  };
  const main = sub(2), off = sub(4);
  const out = new Set<WeaponSpec>();
  if (main == null) return out;
  if (main === 0) out.add("dagger");
  if (isTwoHanded(main)) out.add("twoHanded");
  // одноручные: 1 — меч, 3 — топор
  if (main === 1 && off === 1) out.add("swords");
  if (main === 3 && off === 3) out.add("axes");
  if ((main === 1 && off === 3) || (main === 3 && off === 1)) out.add("swordAxe");
  return out;
}

/**
 * Характеристики калькулятора из параметров окна игры (state.gameStats). В окне учебники и навыки гильдии уже
 * учтены, а калькулятор прибавляет их сам — поэтому их прибавка вычитается (иначе посчиталась бы дважды).
 * Вызывается при переносе и при смене уровня навыка гильдии. Возвращает число заполненных характеристик.
 */
export function deriveGameStats(state: CalcState): number {
  let n = 0;
  for (const [key, raw] of Object.entries(state.gameStats ?? {})) {
    const param = Number(key);
    const def = GAME_PARAMS[param];
    if (!def?.stat) continue;
    const value = gameParamValue(param, raw) - bookStatBonus(state, def.stat) - guildStatBonus(state, def.stat);
    state.stats[def.stat] = Math.round(value * 100) / 100;
    n++;
  }
  return n;
}
