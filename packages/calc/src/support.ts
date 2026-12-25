/*
 * Лечение и щиты навыков (не урон): сколько восстанавливает или поглощает навык при текущих силе и уровне.
 *
 * Числа — из архива игры (skills.csd, %1…%10 по уровням; разбор — tools/import-skills.mjs), формулы — по описаниям
 * навыков. Сверено с записями ddmeter (лечения, не обрезанные по недостающему здоровью — по модели HP цели):
 *   - «Тайная связь» 4 ур., маг. сила 935, «Сила исцеления» 3/3 (+3%): 935 × 1.03 = 963 — в записи 963;
 *   - крит / обычное у одного лекаря — ровно 2.000 без таланта, 2.01 / 2.02 / 2.03 с «Критическим исцелением»
 *     1 / 2 / 3 (+1 / 2 / 3%), у навыков разных классов. База крита — 2, а не %10 навыка (1.5).
 * Клиент формулу не содержит: пакет лечения (63) несёт готовое число, клиент лишь прибавляет его к HP.
 *
 *   лечение = (фикс. + сила × (% навыка + % «прироста силы» от «… +») / 100) × (1 + сила лечения / 100)
 *   крит    = лечение × (2 + сила крит. лечения / 100)
 *   щит     = (фикс. + сила × % / 100 + макс. здоровье × % / 100) × (1 + усиление эффекта / 100)
 *   периодическое — за тик и за всё время (тиков = длительность / период)
 *
 * «Сила навыков» увеличивает только урон («Увеличивает урон от навыков персонажа»), к лечению она не прибавляется —
 * так и в игре (подтверждено игроком). Уровень навыка хранится в state.skillsConfig[id].level, как у навыков урона.
 */
import type { CalcState, SkillConfig } from "./state";
import type { ByLevel, DamageType } from "./types";
import type { EffectiveStats, FormulaLine } from "./formulas";

export type SupportKind = "heal" | "shield";

/** База множителя критического лечения: по записям ровно ×2 (а не %10 навыка = 1.5). */
export const CRIT_HEAL = 2;

export interface SupportPart {
  kind: SupportKind;
  label: string;
  /** Фиксированная часть, ед. */
  base?: ByLevel;
  /** % от силы (power) */
  percent?: ByLevel;
  power: DamageType;
  /** % от максимального здоровья персонажа (вводится на карточке) */
  percentMaxHp?: ByLevel;
  /** % от недостающего здоровья персонажа (максимальное и недостающее вводятся на карточке) */
  percentMissingHp?: ByLevel;
  /** Периодическое: каждые every сек.; duration — сколько длится (нет — навык постоянного действия) */
  every?: ByLevel;
  duration?: ByLevel;
  /** База множителя критического лечения (CRIT_HEAL); нет — не критует */
  crit?: number;
  /** Щит прочнее на per % за каждые step % недостающего здоровья персонажа */
  missingHpBonus?: { per: ByLevel; step: number };
}

export interface SupportSkill {
  id: string;
  /** id навыка в игре (skills.csd) */
  gameId: number;
  classId: string;
  name: string;
  maxLevel: number;
  parts: SupportPart[];
  note?: string;
}

export interface SupportInputs {
  /** «Сила лечения от навыков», % (таланты «Сила исцеления» и т. п., бафы) */
  healPower?: number;
  /** «Сила критического лечения», % сверх базы навыка */
  critHealPower?: number;
  /** Максимальное здоровье персонажа (для щитов от здоровья) */
  maxHp?: number;
  /** Недостающее здоровье персонажа, % (для «Магического преобразования») */
  missingHp?: number;
}

/** Прибавки к навыку от узлов деревьев «Навык +» и прочего, что считает сайт (деревья есть только у него) */
export interface SupportExtras {
  /** Пункты к % от силы («Увеличивает прирост силы навыка от магического урона на %1») */
  scaling?: number;
  /** % к силе лечения или эффекта навыка («Увеличивает силу лечения/эффекта от навыка на %1») */
  effect?: number;
  /** % к силе критического лечения */
  critHeal?: number;
  /** % к силе лечения от навыков (узлы «Сила исцеления» и т. п.) — вместе с SupportInputs.healPower */
  healPower?: number;
  /** Узлы, значения которых неизвестны (в расчёт не вошли) */
  unknown?: string[];
}

const by = (values: number[]): ByLevel => Object.fromEntries(values.map((v, i) => [i + 1, v]));
const same = (n: number, v: number): ByLevel => by(Array(n).fill(v));

export const SUPPORT_SKILLS: SupportSkill[] = [
  {
    id: "paladin_heavenly_light", gameId: 44, classId: "paladin", name: "Небесный свет", maxLevel: 5,
    note: "Шанс критического лечения навыка выше на 3 / 4 / 6 / 8 / 10%.",
    parts: [{ kind: "heal", label: "Лечение", base: by([30, 55, 80, 105, 130]), percent: by([110, 115, 120, 130, 140]), power: "magic", crit: CRIT_HEAL }],
  },
  {
    id: "priest_holy_shield", gameId: 69, classId: "priest", name: "Священный щит", maxLevel: 5,
    note: "Щит на 6 / 8 / 10 / 12 / 14 сек.",
    parts: [{ kind: "shield", label: "Щит", base: by([30, 60, 90, 120, 150]), percent: by([90, 100, 115, 130, 150]), power: "magic" }],
  },
  {
    id: "priest_healing_touch", gameId: 70, classId: "priest", name: "Целительное прикосновение", maxLevel: 5,
    parts: [{ kind: "heal", label: "Лечение", base: by([30, 55, 80, 105, 130]), percent: by([115, 120, 130, 140, 155]), power: "magic", crit: CRIT_HEAL }],
  },
  {
    id: "priest_redemption", gameId: 131, classId: "priest", name: "Искупление", maxLevel: 4,
    note: "Всем союзникам в области (целей 4 / 5 / 6 / 7); снимает 2 / 2 / 3 / 4 отрицательных эффекта. С 13.7.2 оставляет зону лечения на 10 сек.",
    parts: [
      { kind: "heal", label: "Лечение каждому", percent: by([150, 165, 185, 210]), power: "magic", crit: CRIT_HEAL },
      { kind: "heal", label: "Зона: лечение за тик", percent: by([25, 29, 34, 40]), power: "magic", every: same(4, 2), duration: same(4, 10) },
    ],
  },
  {
    id: "bd_magic_transformation", gameId: 99, classId: "blade_dancer", name: "Магическое преобразование", maxLevel: 4,
    note: "Неснимаемый щит на 8 / 9 / 10 / 12 сек. (13.7.2: от максимального здоровья, а не от физической силы). Парирование восстанавливает 8 / 10 / 12 / 15% прочности, не чаще раза в 4 сек.",
    parts: [{ kind: "shield", label: "Щит", percentMaxHp: by([50, 60, 75, 90]), power: "physical" }],
  },
  {
    id: "druid_healing_dew", gameId: 33, classId: "druid", name: "Целебная роса", maxLevel: 5,
    parts: [
      {
        kind: "heal", label: "Лечение за тик", base: by([6, 11, 16, 21, 26]), percent: by([30, 35, 40, 45, 55]), power: "magic",
        every: same(5, 3), duration: same(5, 15), crit: CRIT_HEAL,
      },
    ],
  },
  {
    id: "druid_secret_bond", gameId: 111, classId: "druid", name: "Тайная связь", maxLevel: 4,
    note: "Эффект переходит по союзникам (до 2 / 3 / 4 / 5 целей), лечение слабеет на 10% с каждой следующей целью; пробивная способность +10 / 12 / 14 / 16%.",
    parts: [{ kind: "heal", label: "Лечение первой цели", percent: by([60, 70, 80, 100]), power: "magic", crit: CRIT_HEAL }],
  },
  {
    id: "druid_life_stream", gameId: 132, classId: "druid", name: "Живительный поток", maxLevel: 4,
    note: "Навык постоянного действия: персонажу и группе, каждые 5 сек.; ещё 8 / 10 / 12 / 15 энергии и перезарядка навыков +10 / 12 / 16 / 20%.",
    parts: [{ kind: "heal", label: "Лечение за тик", percent: by([20, 25, 30, 35]), power: "magic", every: same(4, 5), crit: CRIT_HEAL }],
  },
  {
    id: "druid_healing_barrier", gameId: 185, classId: "druid", name: "Лечебный барьер", maxLevel: 4,
    note: "Поглощённый урон барьер возвращает лечением (столько же). Действует 7 / 9 / 11 / 13 сек.",
    parts: [{ kind: "shield", label: "Барьер", percent: by([115, 130, 150, 180]), power: "magic" }],
  },
  {
    id: "seeker_harad_shield", gameId: 209, classId: "seeker", name: "Щит Харада", maxLevel: 5,
    note: "Щит на 4 / 6 / 8 / 10 / 12 сек.; каждые 20% поглощённого снижают входящий урон на 2 / 2.4 / 2.8 / 3.4 / 4% после щита.",
    parts: [{ kind: "shield", label: "Щит", base: by([50, 80, 120, 150, 200]), percentMaxHp: by([8, 10, 12, 16, 20]), power: "physical" }],
  },
  {
    id: "templar_harad_teachings", gameId: 604, classId: "templar", name: "Учения Харада", maxLevel: 4,
    note: "При каждом оглушении противника, не чаще раза в 1 / 1 / 0.7 / 0.5 сек.",
    parts: [
      { kind: "heal", label: "Лечение себе", percent: by([35, 40, 50, 60]), power: "magic" },
      { kind: "heal", label: "Союзнику с наименьшим здоровьем", percent: by([20, 26, 32, 40]), power: "magic" },
    ],
  },
  {
    id: "templar_solar_brand", gameId: 625, classId: "templar", name: "Солнечное клеймо", maxLevel: 4,
    note: "13.7.2: зона на 12 / 14 / 17 / 20 сек. взрывается при противнике в ней и накладывает «Стигмацию» на 6 сек. (урон взрыва — в навыках урона). Атаки по цели со «Стигмацией» лечат персонажа и союзников, не чаще раза в 1.5 сек.",
    parts: [{ kind: "heal", label: "Лечение за атаку", percent: by([15, 18, 21, 25]), power: "magic" }],
  },
  {
    id: "beastmaster_healing", gameId: 779, classId: "beastmaster", name: "Врачевание", maxLevel: 5,
    note: "Луне (если её нет — персонажу); ещё мгновенно 5 / 8 / 10 / 12 / 15% её максимального здоровья.",
    parts: [{ kind: "heal", label: "Лечение за тик", percent: by([15, 22, 30, 40, 50]), power: "magic", every: same(5, 3), duration: same(5, 12) }],
  },
  {
    id: "beastmaster_nature_affinity", gameId: 789, classId: "beastmaster", name: "Близость к природе", maxLevel: 4,
    note: "Персонажу и союзникам в радиусе 3 ярдов (с 13.7.2 без «Защиты леса»).",
    parts: [{ kind: "heal", label: "Лечение за тик", percent: by([25, 30, 35, 40]), power: "magic", every: same(4, 1), duration: by([3, 4, 5, 6]) }],
  },
  // Легион
  {
    id: "barbarian_battle_frenzy", gameId: 100, classId: "barbarian", name: "Боевое неистовство", maxLevel: 4,
    note: "Периодическое лечение — только с экипированным щитом.",
    parts: [
      { kind: "heal", label: "Мгновенно", percentMaxHp: by([5, 6, 8, 10]), power: "physical" },
      { kind: "heal", label: "Со щитом: за тик", percentMaxHp: by([1.5, 2, 3, 4]), power: "physical", every: same(4, 3), duration: by([12, 14, 16, 20]) },
    ],
  },
  {
    id: "shaman_healing_spirit", gameId: 28, classId: "shaman", name: "Дух лечения", maxLevel: 5,
    parts: [
      {
        kind: "heal", label: "Лечение за тик", base: by([6, 11, 16, 21, 26]), percent: by([30, 35, 40, 45, 55]), power: "magic",
        every: same(5, 3), duration: same(5, 15), crit: CRIT_HEAL,
      },
    ],
  },
  {
    id: "shaman_ancestors_hand", gameId: 115, classId: "shaman", name: "Рука предков", maxLevel: 4,
    note: "Щит на 8 / 10 / 12 / 14 сек. На союзника — «Защитное поле», на себя — «Защитный каскад» всей группе в радиусе 6 ярдов.",
    parts: [
      { kind: "shield", label: "На союзника", percent: by([130, 150, 170, 200]), power: "magic" },
      { kind: "shield", label: "На себя и группу", percent: by([90, 105, 120, 140]), power: "magic" },
    ],
  },
  {
    id: "shaman_healing_totem", gameId: 169, classId: "shaman", name: "Исцеляющий тотем", maxLevel: 4,
    note: "Всем союзникам в области (целей 3 / 4 / 5 / 6).",
    parts: [{ kind: "heal", label: "Лечение за тик", percent: by([25, 30, 35, 45]), power: "magic", every: same(4, 2), duration: by([8, 10, 12, 14]) }],
  },
  {
    id: "chieftain_bear_endurance", gameId: 601, classId: "chieftain", name: "Медвежья выносливость", maxLevel: 5,
    parts: [{ kind: "heal", label: "Лечение", percent: by([80, 85, 95, 105, 115]), percentMissingHp: by([7, 8, 10, 12, 15]), power: "magic" }],
  },
  {
    id: "death_knight_sharp_shadow", gameId: 128, classId: "death_knight", name: "Острая тень", maxLevel: 4,
    note: "Только с экипированным щитом.",
    parts: [{ kind: "heal", label: "Лечение", percentMaxHp: by([7, 9, 11, 14]), power: "physical" }],
  },
  {
    id: "necromancer_ancient_seal", gameId: 77, classId: "necromancer", name: "Древняя печать", maxLevel: 5,
    parts: [{ kind: "heal", label: "Лечение", base: by([30, 55, 80, 105, 130]), percent: by([115, 120, 130, 140, 155]), power: "magic", crit: CRIT_HEAL }],
  },
  {
    id: "necromancer_bone_shield", gameId: 74, classId: "necromancer", name: "Костяной щит", maxLevel: 5,
    note: "Щит на 6 / 8 / 10 / 12 / 14 сек.",
    parts: [{ kind: "shield", label: "Щит", base: by([30, 60, 90, 120, 150]), percent: by([90, 100, 115, 130, 150]), power: "magic" }],
  },
  {
    id: "necromancer_poison_shield", gameId: 96, classId: "necromancer", name: "Ядовитый щит", maxLevel: 4,
    note: "Лечение больше на 1.5 / 2 / 2.5 / 3% маг. силы за каждую поражённую цель, но не более чем на 9 / 12 / 15 / 18%. Показано без целей.",
    parts: [{ kind: "heal", label: "Лечение за тик", percent: by([12, 16, 20, 25]), power: "magic", every: same(4, 2), duration: same(4, 12) }],
  },
  {
    id: "warlock_stone_body", gameId: 138, classId: "warlock", name: "Каменное тело", maxLevel: 4,
    note: "Ещё 16 / 18 / 21 / 24% энергии за тик.",
    parts: [{ kind: "heal", label: "Лечение за тик", percentMaxHp: by([9, 11, 13, 18]), power: "magic", every: same(4, 2), duration: same(4, 6) }],
  },
  {
    id: "charmer_battle_healing", gameId: 194, classId: "charmer", name: "Боевое лечение", maxLevel: 5,
    parts: [
      { kind: "heal", label: "Мгновенно", percent: by([30, 40, 50, 65, 75]), power: "magic", crit: CRIT_HEAL },
      {
        kind: "heal", label: "Лечение за тик", base: by([8, 14, 20, 26, 32]), percent: by([15, 20, 25, 30, 35]), power: "magic",
        every: same(5, 3), duration: same(5, 12), crit: CRIT_HEAL,
      },
    ],
  },
  {
    id: "charmer_deadman_knowledge", gameId: 233, classId: "charmer", name: "Знания мертвеца", maxLevel: 4,
    note: "После 5 применений классовых навыков — союзникам в радиусе 4 ярдов (целей 3 / 3 / 4 / 5).",
    parts: [{ kind: "heal", label: "Лечение каждому", percent: by([21, 25, 30, 36]), percentMaxHp: by([3, 3.6, 4.3, 5]), power: "magic" }],
  },
];

export const supportSkillsFor = (classId: string | null) => SUPPORT_SKILLS.filter((s) => s.classId === classId);

export interface SupportPartResult {
  part: SupportPart;
  /** За применение (у периодического — за тик) */
  value: number;
  /** Критическое (нет, если часть не критует) */
  crit?: number;
  /** Периодическое: тиков и всего за время действия */
  ticks?: number;
  total?: number;
  lines: FormulaLine[];
}

const r2 = (x: number) => Math.round(x * 100) / 100;

export function getSupportBreakdown(
  skill: SupportSkill,
  eff: EffectiveStats,
  cfg: SkillConfig | undefined,
  inputs: SupportInputs,
  extras: SupportExtras = {},
): SupportPartResult[] {
  const level = Math.min(Math.max(cfg?.level || 1, 1), skill.maxLevel);
  return skill.parts.map((part) => {
    const power = part.power === "magic" ? eff.magicPower || 0 : eff.physPower || 0;
    const fix = part.base?.[level] ?? 0;
    const pct = (part.percent?.[level] ?? 0) + (extras.scaling ?? 0);
    const hpPct = part.percentMaxHp?.[level] ?? 0;
    const maxHp = inputs.maxHp || 0;
    const missingHpPct = part.percentMissingHp?.[level] ?? 0;
    const missingHp = (maxHp * Math.min(Math.max(inputs.missingHp || 0, 0), 100)) / 100;
    const missingPer = part.missingHpBonus?.per[level] ?? 0;
    const missingBonus = part.missingHpBonus ? Math.floor(Math.min(Math.max(inputs.missingHp || 0, 0), 100) / part.missingHpBonus.step) * missingPer : 0;
    const healPower = part.kind === "heal" ? (inputs.healPower || 0) + (extras.healPower ?? 0) : 0;
    const effect = extras.effect ?? 0;

    const raw = fix + (power * pct) / 100 + (maxHp * hpPct) / 100 + (missingHp * missingHpPct) / 100;
    const value = raw * (1 + healPower / 100) * (1 + effect / 100) * (1 + missingBonus / 100);

    const lines: FormulaLine[] = [];
    if (fix) lines.push({ label: `Фикс. (ур. ${level})`, value: fix });
    if (pct) {
      lines.push({
        label: `${part.power === "magic" ? "Маг." : "Физ."} сила × ${r2(pct)}%` + (extras.scaling ? ` (в т. ч. +${r2(extras.scaling)} от «${skill.name} +»)` : ""),
        value: `${r2(power)} × ${r2(pct)}% = ${r2((power * pct) / 100)}`,
      });
    }
    if (hpPct) lines.push({ label: `Макс. здоровье × ${hpPct}%`, value: `${r2(maxHp)} × ${hpPct}% = ${r2((maxHp * hpPct) / 100)}` });
    if (missingHpPct) lines.push({ label: `Недостающее здоровье × ${missingHpPct}%`, value: `${r2(missingHp)} × ${missingHpPct}% = ${r2((missingHp * missingHpPct) / 100)}` });
    lines.push({ label: "База", value: r2(raw) });
    if (part.kind === "heal") lines.push({ label: "Сила лечения от навыков", value: `+${r2(healPower)}%` });
    if (effect) lines.push({ label: `Усиление навыка («${skill.name} +»)`, value: `+${r2(effect)}%` });
    if (part.missingHpBonus) lines.push({ label: `Недостающее здоровье ${r2(inputs.missingHp || 0)}% (+${missingPer}% за каждые ${part.missingHpBonus.step}%)`, value: `+${r2(missingBonus)}%` });

    const out: SupportPartResult = { part, value, lines };
    if (part.crit) out.crit = value * (part.crit + ((inputs.critHealPower || 0) + (extras.critHeal ?? 0)) / 100);
    const every = part.every?.[level];
    const duration = part.duration?.[level];
    if (every && duration) {
      out.ticks = Math.floor(duration / every + 1e-9);
      out.total = value * out.ticks;
    }
    return out;
  });
}
