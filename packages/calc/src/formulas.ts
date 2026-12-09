/*
 * Формулы урона Warspear Online. Перенесено из ws-calc/js/formulas.js без изменения
 * логики — совпадение со старым сайтом проверяет test/parity.test.ts.
 *
 * Официальных формул разработчик не публиковал. Подтверждённые по расчётам игроков
 * части помечены в комментариях; physicalDamage/magicDamage — по-прежнему ЗАГЛУШКА.
 *
 * Правило: расчёты ведутся в дробных числах, округление — только при отображении.
 */
import { WS_GROUP_BUFFS, WS_POTION_OPTIONS } from "./data/buffs";
import { WS_CLASSES } from "./data/classes";
import { WS_DAMAGE_GRID } from "./data/damage-grid";
import { WS_TALENTS } from "./data/talents";
import { WS_TARGETS } from "./data/targets";
import { activeBookEffects, bookStatBonus } from "./books";
import { guildPowerEntries, guildStatBonus } from "./guild";
import { relicById } from "./relics";
import type { CalcState, SkillConfig } from "./state";
import type { DamageFormula, DamageType, Skill, Talent, TalentEffect, Target } from "./types";

export type EffectiveStats = Record<string, number>;

export interface BreakdownEntry {
  label: string;
  value: number;
}

export interface PowerBreakdown {
  levelBonus: number;
  fixEntries: BreakdownEntry[];
  fixTotal: number;
  percentEntries: BreakdownEntry[];
  percentTotal: number;
  finalValue: number;
}

export interface FormulaLine {
  label: string;
  value: string | number;
}

export interface SkillDamageBreakdown {
  lines: FormulaLine[];
  final: number;
  secondary?: { label: string; lines: FormulaLine[]; final: number };
  mirrors?: { skillId: string; name: string; final: number }[];
}

const POWER_RELATED_STATS = ["physPower", "magicPower", "physPowerPercent", "magicPowerPercent"];

/** Округление ТОЛЬКО для текста в тултипах (2 знака) — сами расчёты дробные. */
function round2(x: number): number {
  return Math.round(x * 100) / 100;
}

/** Поле «Основной» (ручная прибавка) + то, что калькулятор посчитал сам из экипировки и деревьев (derivedStats) */
function ownStat(state: CalcState, stat: string): number {
  return (state.stats[stat] || 0) + (state.derivedStats?.[stat] || 0);
}

function classTalentsOf(state: CalcState): Talent[] {
  return (state.classId != null && WS_TALENTS[state.classId]) || [];
}

/** Выбранные таланты текущего класса с их уровнем и эффектом (в порядке state.talents). */
function activeTalentEffects(state: CalcState): { t: Talent; eff: TalentEffect; level: number }[] {
  const classTalents = classTalentsOf(state);
  const out: { t: Talent; eff: TalentEffect; level: number }[] = [];
  Object.keys(state.talents).forEach((talentId) => {
    const level = state.talents[talentId];
    if (!level) return;
    const t = classTalents.find((x) => x.id === talentId);
    if (!t || !t.effect) return;
    // Бафф с переключателем: выключен — не действует ни одна его часть
    if (t.effect.toggle && !isTalentToggleOn(t, state)) return;
    for (const part of [t.effect, ...(t.extraEffects ?? [])]) {
      let eff = part;
      // Стакающийся талант: значение уровня — за один стак, × выбранное число стаков (stackValues — по числу стаков)
      if (t.effect.maxStacks) {
        const value = getTalentEffectValue(t, part, level, state);
        eff = { ...part, valueByLevel: { [level]: Math.round(value * 1e4) / 1e4 } };
      }
      out.push({ t, eff, level });
    }
  });
  // «… +»: усиление эффекта другого таланта (Ожесточение + → Ожесточение) — его значение на текущем уровне × (1 + X/100)
  for (const boost of out) {
    if (boost.eff.type !== "talentEffectPercent") continue;
    const target = out.find((x) => x.t.id === boost.eff.talent);
    if (!target) continue;
    const value = getTalentPercentValue(target.eff, target.level) * (1 + getTalentPercentValue(boost.eff, boost.level) / 100);
    target.eff = { ...target.eff, valueByLevel: { [target.level]: Math.round(value * 1e4) / 1e4 } };
  }
  return out;
}

/**
 * «% потерянного HP» для talentId: либо принудительно зафиксирован другим талантом
 * (forcesMissingHpFor), либо взят из ручного ввода на вкладке «Таланты».
 */
export function getMissingHpForTalent(talentId: string, classTalents: Talent[], state: CalcState): number {
  const forcer = classTalents.find((t) => t.forcesMissingHpFor === talentId && (state.talents[t.id] || 0) > 0);
  if (forcer) return forcer.forcedMissingHpValue ?? 0;
  return (state.talentInputs && state.talentInputs[talentId]) || 0;
}

/**
 * Стак засчитывается только за ПОЛНЫЙ пройденный порог (строго больше stackHpStep*n):
 *   3.49/3.5 -> 0 стаков,  70/3.5 -> 19,  73.5/3.5 -> 20 (эмпирика: на границе стак ещё не засчитан).
 */
export function getMissingHpStacks(missingHp: number, stackHpStep: number): number {
  if (missingHp <= 0) return 0;
  return Math.max(0, Math.ceil(missingHp / stackHpStep) - 1);
}

/** % от стакающегося по HP таланта (Внутренняя ярость и т.п.) с учётом саб-талантов вроде «+». */
export function getMissingHpStackPercent(talent: Talent, level: number, classTalents: Talent[], state: CalcState): number {
  const effect = talent.effect!;
  const missingHp = getMissingHpForTalent(talent.id, classTalents, state);
  const stackHpStep = (effect.stackHpStepByLevel && effect.stackHpStepByLevel[level]) || effect.stackHpStep || 1;
  const stacks = getMissingHpStacks(missingHp, stackHpStep);

  let percentPerStack = effect.percentPerStack || 0;
  const bonusTalent = classTalents.find(
    (t) => t.subTalentOf === talent.id && t.effect && t.effect.type === "missingHpStackBonusPercent",
  );
  if (bonusTalent && (state.talents[bonusTalent.id] || 0) > 0) {
    percentPerStack += bonusTalent.effect!.bonusPerStack!;
  }

  return percentPerStack * stacks;
}

/** Стаков у таланта с effect.maxStacks: ввод на вкладке талантов (talentInputs), по умолчанию — максимум. */
export function getTalentStacks(talent: Talent, state: CalcState): number {
  const max = talent.effect?.maxStacks ?? 0;
  const raw = state.talentInputs?.[talent.id] ?? talent.effect?.defaultStacks ?? max;
  return Math.min(Math.max(Math.floor(raw), 0), max);
}

/** Действует ли бафф с переключателем (effect.toggle): ввод на вкладке талантов, по умолчанию — да */
export function isTalentToggleOn(talent: Talent, state: CalcState): boolean {
  return (state.talentInputs?.[talent.id] ?? 1) > 0;
}

/**
 * Значение части эффекта таланта (effect или одна из extraEffects) на уровне с учётом переключателя и стаков:
 * «значение уровня × стаки» или, со stackValues, значение по числу стаков.
 */
export function getTalentEffectValue(talent: Talent, effect: TalentEffect, level: number, state: CalcState): number {
  if (talent.effect?.toggle && !isTalentToggleOn(talent, state)) return 0;
  if (!talent.effect?.maxStacks) return getTalentPercentValue(effect, level);
  const stacks = getTalentStacks(talent, state);
  if (effect.stackValues) return stacks ? effect.stackValues[stacks] ?? 0 : 0;
  return getTalentPercentValue(effect, level) * stacks;
}

/** % от таланта, зависящего от ручного ввода «игроков на локации», с потолком effect.cap (по рангам — capByLevel). */
export function getPlayerCountPercent(talent: Talent, state: CalcState): number {
  const effect = talent.effect!;
  const level = state.talents[talent.id] || 1;
  const playerCount = (state.talentInputs && state.talentInputs[talent.id]) || 0;
  const percent = playerCount * (effect.perPlayerByLevel?.[level] ?? effect.perPlayer ?? 0);
  return Math.min(effect.capByLevel?.[level] ?? effect.cap ?? 0, percent);
}

/** Стаки навыка (DamageFormula.stacks): число, максимум на уровне и множитель урона. */
export function getSkillStacks(
  formula: DamageFormula | undefined,
  level: number,
  skillConfig?: SkillConfig | null,
): { stacks: number; max: number; multiplier: number; percent: number } | null {
  const st = formula?.stacks;
  if (!st) return null;
  const max = st.maxByLevel[level] ?? 0;
  const stacks = Math.min(Math.max(Math.floor(skillConfig?.stacks ?? st.defaultStacks ?? max), 0), max);
  if (st.percentPerStackByLevel) {
    const percent = Math.min(stacks * (st.percentPerStackByLevel[level] ?? 0), st.capPercent ?? Infinity);
    return { stacks, max, multiplier: 1 + percent / 100, percent };
  }
  return { stacks, max, multiplier: stacks, percent: 0 };
}

/**
 * Фракционные навыки: «Духовность» (Избранные, 45) и «Сила гор» (Горные кланы, 5) — сила +2%, здоровье +4%;
 * «Сосредоточенность» (Перворождённые, 11) и «Преданность» (Проклятые, 47) — сила +4%, здоровье +2%.
 */
export const FACTION_PASSIVES: Record<string, { label: string; power: number }> = {
  chosen: { label: "Духовность (фракция Chosen)", power: 2 },
  firstborn: { label: "Сосредоточенность (фракция Firstborn)", power: 4 },
  mountain_clans: { label: "Сила гор (фракция Mountain Clans)", power: 2 },
  forsaken: { label: "Преданность (фракция Forsaken)", power: 4 },
};

/**
 * Значение %-эффекта таланта на уровне. По умолчанию линейно (valuePerLevel*level).
 * Если задан baseValue — это значение на 1 уровне, valuePerLevel добавляется за каждый
 * уровень сверх первого (напр. Манипуляция пространством: 6/8/10/.../18 на ур. 1–7).
 */
export function getTalentPercentValue(effect: TalentEffect, level: number): number {
  if (effect.valueByLevel) return effect.valueByLevel[level] ?? 0;
  if (effect.baseValue != null) {
    return effect.baseValue + effect.valuePerLevel! * (level - 1);
  }
  return effect.valuePerLevel! * level;
}

/**
 * Сборка Physical/Magic Power: «фиксированный ДД» (экипировка + уровень + плоские баффы)
 * и «% ДД» (фракция, таланты, баффы — игра считает это одним аддитивным процентом,
 * а не отдельными перемножаемыми слоями). Один источник правды и для расчёта, и для тултипа.
 */
export function getPowerBreakdown(state: CalcState, type: DamageType): PowerBreakdown {
  const powerField = type === "magic" ? "magicPower" : "physPower";
  const percentField = type === "magic" ? "magicPowerPercent" : "physPowerPercent";
  const classTalents = classTalentsOf(state);

  const levelBonus = state.stats.level || 0;
  const fixEntries: BreakdownEntry[] = [];
  const percentEntries: BreakdownEntry[] = [];

  // Экипировка: в "advanced" — 15 полей сетки, каждое привязано к своему типу урона;
  // в "basic" — один агрегированный фикс.+% на тип.
  if (state.equipmentMode === "basic") {
    const agg = (state.equipmentAggregate && state.equipmentAggregate[type]) || { fixed: 0, percent: 0 };
    if (agg.fixed) fixEntries.push({ label: "Экипировка (фикс.)", value: agg.fixed });
    if (agg.percent) percentEntries.push({ label: "Экипировка (%)", value: agg.percent });
  } else {
    WS_DAMAGE_GRID.forEach((cell) => {
      if (cell.locked) return;
      const cfg = state.damageGrid[cell.id];
      if (!cfg || cfg.type !== type) return;
      const label = cell.name || "ДД " + cell.row + "-" + cell.col;

      if (cell.mode === "dual") {
        // "dual"-ячейки (напр. Плащ): фиксированный ДД и % ДД активны ОДНОВРЕМЕННО.
        if (cfg.value) fixEntries.push({ label, value: cfg.value });
        if (cfg.percentValue) percentEntries.push({ label, value: cfg.percentValue });
        return;
      }

      if (!cfg.value) return;
      if (cfg.mode === "percent") percentEntries.push({ label, value: cfg.value });
      else fixEntries.push({ label, value: cfg.value });
    });
  }

  // Бонусы серий предметов (вкладка «Экипировка»): в сетке ДД для них ячейки нет
  const setDamage = state.equipmentMode === "advanced" ? state.gearSetDamage?.[type] : undefined;
  if (setDamage?.fixed) fixEntries.push({ label: "Бонус серии предметов", value: setDamage.fixed });
  if (setDamage?.percent) percentEntries.push({ label: "Бонус серии предметов (%)", value: setDamage.percent });

  let fixTotal = levelBonus + fixEntries.reduce((sum, e) => sum + e.value, 0);

  for (const { t, eff, level } of activeTalentEffects(state)) {
    if (eff.type === "statPercent" && (eff.stat === powerField || eff.stat === percentField)) {
      percentEntries.push({ label: t.name, value: getTalentPercentValue(eff, level) });
    } else if (eff.type === "bothPowerPercent") {
      // Бьёт и по физ., и по маг. ДД одновременно — попадает в оба вызова.
      percentEntries.push({ label: t.name, value: getTalentPercentValue(eff, level) });
    } else if (eff.type === "missingHpStackStatPercent" && eff.stat === powerField) {
      const value = getMissingHpStackPercent(t, level, classTalents, state);
      if (value) percentEntries.push({ label: t.name, value });
    } else if (eff.type === "playerCountBothPowerPercent") {
      // Как bothPowerPercent, но значение от ручного ввода «игроков на локации».
      const playerPercent = getPlayerCountPercent(t, state);
      if (playerPercent) percentEntries.push({ label: t.name, value: playerPercent });
    }
  }

  // Реликвии со срабатыванием («мощи», «силы»): % к силе персонажа, если отмечено срабатывание
  for (const cfg of Object.values(state.skillsConfig || {})) {
    for (const ref of cfg.relics || []) {
      const relic = ref.active ? relicById(ref.id) : undefined;
      if (relic?.powerBuff && relic.powerBuff.type === type) percentEntries.push({ label: relic.name, value: relic.powerBuff.percent });
    }
  }

  // Внеклассовые учебники: % к физической и магической силе (Тактическая сила, Триумф силы — при условии)
  for (const { book, effect } of activeBookEffects(state)) {
    if (effect.target === "power") percentEntries.push({ label: book.name, value: effect.value });
  }

  // Зелье — один эффект; здесь только вариант "power" нужного типа урона.
  const potionCfg = state.buffInputs && state.buffInputs.potion;
  if (potionCfg && potionCfg.optionId) {
    const potionOpt = WS_POTION_OPTIONS.find((o) => o.id === potionCfg.optionId);
    if (potionOpt && potionOpt.kind === "power" && potionOpt.damageType === type) {
      percentEntries.push({ label: "Зелье (" + potionOpt.name + ")", value: potionOpt.percent! });
    }
  }

  const scrollCfg = state.buffInputs && state.buffInputs.scroll;
  if (scrollCfg && scrollCfg.value && scrollCfg.type === type) {
    if (scrollCfg.mode === "percent") {
      percentEntries.push({ label: "Свиток", value: scrollCfg.value });
    } else {
      fixEntries.push({ label: "Свиток", value: scrollCfg.value });
      fixTotal += scrollCfg.value;
    }
  }

  // Гильдия/Замок/Битва — на физ. И маг. ДД одновременно.
  const guildCfg = state.buffInputs && state.buffInputs.guild;
  if (guildCfg && guildCfg.percent) percentEntries.push({ label: "Гильдия", value: guildCfg.percent });
  // Навыки гильдии: «Сила гильдии», «Страж гильдии»
  percentEntries.push(...guildPowerEntries(state));

  const castleCfg = state.buffInputs && state.buffInputs.castle;
  if (castleCfg && castleCfg.stacks) percentEntries.push({ label: "Замок", value: castleCfg.stacks * 1.5 });

  const battleCfg = state.buffInputs && state.buffInputs.battle;
  if (battleCfg && battleCfg.active) percentEntries.push({ label: "Битва", value: 10 });

  // Группа — только "bothPower"; "critDamage" учитывается в getBuffCritDamageBonusPercent.
  const groupBuffsCfg = (state.buffInputs && state.buffInputs.groupBuffs) || {};
  WS_GROUP_BUFFS.forEach((buff) => {
    if (buff.kind === "bothPower" && groupBuffsCfg[buff.id]) {
      percentEntries.push({ label: buff.name, value: buff.percent! });
    }
  });

  // Фракционный навык (skills.csd, есть в skill_matrix каждого класса фракции): физ. и маг. сила
  const cls = WS_CLASSES.find((c) => c.id === state.classId);
  const faction = cls && FACTION_PASSIVES[cls.faction];
  if (faction) percentEntries.push({ label: faction.label, value: faction.power });

  // Узлы деревьев без привязки к талантам калькулятора («физическая и магическая сила +X%», params.ts)
  const derivedPercent = state.derivedStats?.[percentField];
  if (derivedPercent) percentEntries.push({ label: "Таланты деревьев (без привязки)", value: derivedPercent });

  const percentTotal = percentEntries.reduce((sum, e) => sum + e.value, 0);
  const finalValue = fixTotal * (1 + percentTotal / 100);

  return { levelBonus, fixEntries, fixTotal, percentEntries, percentTotal, finalValue };
}

/**
 * Применяет статовые эффекты талантов/баффов к копии state.stats — кроме Physical/Magic
 * Power и их «%»-полей (те считаются в getPowerBreakdown).
 */
export function getEffectiveStats(state: CalcState): EffectiveStats {
  const s: EffectiveStats = { ...state.stats };
  // Прибавки, которые калькулятор посчитал сам: экипировка (кроме урона — он в сетке ДД) и узлы деревьев (params.ts)
  for (const [stat, value] of Object.entries(state.derivedStats ?? {})) {
    if (POWER_RELATED_STATS.indexOf(stat) === -1) s[stat] = (s[stat] || 0) + value;
  }

  for (const { eff, level } of activeTalentEffects(state)) {
    if (eff.type === "missingHpStackStatPercent") continue;
    if (eff.type === "bothPowerPercent") continue;
    if (eff.type === "playerCountBothPowerPercent") continue;
    if (eff.type === "statPercent" && POWER_RELATED_STATS.indexOf(eff.stat!) !== -1) continue;
    applyTalentStatEffect(s, eff, level);
  }

  // Внеклассовые учебники: прибавка к «(%)»-статам; «за каждые N пунктов другого параметра» — после остальных
  const books = activeBookEffects(state);
  for (const { effect } of books) {
    if (effect.target !== "power" && !effect.per) s[effect.target] = (s[effect.target] || 0) + effect.value;
  }
  for (const { effect } of books) {
    if (effect.per) s[effect.target] = (s[effect.target] || 0) + Math.floor((s[effect.per.stat] || 0) / effect.per.step) * effect.value;
  }

  // Навыки гильдии: сила крит. урона, скорость атаки, пробивная способность, точность (как в окне игры)
  for (const stat of ["critDamagePower", "attackSpeed", "penetrationPower", "accuracy"]) {
    const bonus = guildStatBonus(state, stat);
    if (bonus) s[stat] = (s[stat] || 0) + bonus;
  }

  // Бафы, бьющие по «(%)»-статам, прибавляются к проценту напрямую.
  ["skillPower", "penetrationPower", "autoAttackPower"].forEach((stat) => {
    s[stat] = (s[stat] || 0) + getBuffStatBonusPercent(state, stat);
  });

  s.physPower = getPowerBreakdown(state, "physical").finalValue;
  s.magicPower = getPowerBreakdown(state, "magic").finalValue;
  return s;
}

/**
 * Сумма %-бонусов от Зелья и бафов группы с kind === stat. Бафы с kind "unmodeled"
 * сюда не попадают — эффект пока не реализован.
 */
export function getBuffStatBonusPercent(state: CalcState, stat: string): number {
  let bonus = 0;

  const potionCfg = state.buffInputs && state.buffInputs.potion;
  if (potionCfg && potionCfg.optionId) {
    const opt = WS_POTION_OPTIONS.find((o) => o.id === potionCfg.optionId);
    if (opt && opt.kind === stat) bonus += opt.percent!;
  }

  const groupBuffsCfg = (state.buffInputs && state.buffInputs.groupBuffs) || {};
  WS_GROUP_BUFFS.forEach((buff) => {
    if (buff.kind === stat && groupBuffsCfg[buff.id]) bonus += buff.percent!;
  });

  return bonus;
}

export function getBuffSkillPowerBonusPercent(state: CalcState): number {
  return getBuffStatBonusPercent(state, "skillPower");
}

export function getBuffCritDamageBonusPercent(state: CalcState): number {
  return getBuffStatBonusPercent(state, "critDamage");
}

/**
 * Только "statPercent" для статов, которые САМИ являются процентом: таланты ПРИБАВЛЯЮТ
 * проценты (Глаз дракона: 0% -> 14%), а не умножают текущее значение.
 */
function applyTalentStatEffect(statsObj: EffectiveStats, effect: TalentEffect, level: number): void {
  if (effect.type !== "statPercent") return;
  for (const stat of [effect.stat!, ...(effect.alsoStats ?? [])]) {
    if (stat in statsObj) statsObj[stat]! += getTalentPercentValue(effect, level);
  }
}

/**
 * Прибавки талантов к параметрам персонажа (для окна «Параметры», params.ts): statPercent (кроме силы — она
 * считается в getPowerBreakdown) и сила крит. урона на все навыки — в окне игры она входит в параметр.
 */
export function getTalentStatEntries(state: CalcState): { stat: string; value: number; label: string }[] {
  const out: { stat: string; value: number; label: string }[] = [];
  for (const { t, eff, level } of activeTalentEffects(state)) {
    const value = getTalentPercentValue(eff, level);
    if (eff.type === "allSkillsCritDamagePercent") out.push({ stat: "critDamagePower", value, label: t.name });
    if (eff.type !== "statPercent" || POWER_RELATED_STATS.indexOf(eff.stat!) !== -1) continue;
    for (const stat of [eff.stat!, ...(eff.alsoStats ?? [])]) out.push({ stat, value, label: t.name });
  }
  return out;
}

/** Адресные skillDamagePercent + общие allSkillsDamagePercent для навыка. */
export function getSkillTalentDamageBonusPercent(skillId: string, state: CalcState): number {
  let bonus = 0;
  for (const { eff, level } of activeTalentEffects(state)) {
    // Как у старого сайта — valuePerLevel × уровень; у стакающихся и нелинейных — valueByLevel
    const value = eff.valueByLevel ? getTalentPercentValue(eff, level) : eff.valuePerLevel! * level;
    if (eff.type === "skillDamagePercent" && eff.skills && eff.skills.indexOf(skillId) !== -1) {
      bonus += value;
    }
    if (eff.type === "allSkillsDamagePercent") {
      bonus += value;
    }
  }
  return bonus;
}

/** Бонус по КЛАССУ цели (Звериная ярость, Исступление хищника). */
export function getTargetTypeDamageBonusPercent(state: CalcState, targetId: string): number {
  let bonus = 0;
  for (const { eff, level } of activeTalentEffects(state)) {
    if (eff.type === "targetTypeDamagePercent" && eff.targetTypes!.indexOf(targetId) !== -1) {
      bonus += getTalentPercentValue(eff, level);
    }
  }
  return bonus;
}

/**
 * Бонус по HP цели ниже порога (или выше при direction === "above", напр. «Проверка на
 * прочность»). HP цели вводится вручную. Отдельный множитель от бонуса по классу цели.
 */
export function getTargetHpBonusPercent(state: CalcState, talentInputsState: Record<string, number>): number {
  let bonus = 0;
  for (const { t, eff, level } of activeTalentEffects(state)) {
    if (eff.type === "targetHpBelowDamagePercent") {
      const targetHp = (talentInputsState && talentInputsState[t.id]) || 0;
      const thresholdMet =
        eff.direction === "above" ? targetHp > eff.threshold! : targetHp > 0 && targetHp < eff.threshold!;
      if (thresholdMet) bonus += getTalentPercentValue(eff, level);
    }
  }
  return bonus;
}

/** Бонус по типу нанесения урона (Момент силы — мгновенный, Долгая смерть — периодический). */
export function getSkillDeliveryTypeDamageBonusPercent(skill: Skill, state: CalcState, delivery?: "instant" | "periodic"): number {
  const deliveryType = delivery || skill.damageDelivery || "instant";
  let bonus = 0;
  for (const { eff, level } of activeTalentEffects(state)) {
    if (eff.type === "damageDeliveryTypePercent" && eff.deliveryType === deliveryType) {
      bonus += getTalentPercentValue(eff, level);
    }
  }
  return bonus;
}

/** Финальный множитель поверх готового урона (Гильдия Альмахада: Сила стихий, +8%). */
export function getFinalSkillDamageMultiplierBonusPercent(state: CalcState): number {
  let bonus = 0;
  for (const { eff, level } of activeTalentEffects(state)) {
    if (eff.type === "finalSkillDamagePercent") bonus += getTalentPercentValue(eff, level);
  }
  return bonus;
}

/**
 * Дебаффы на цели (напр. Яростное пламя): база из skill.debuffDamageTakenByLevel[уровень
 * дебаффа из панели «Цель»] + бонусы талантов "debuffEffectPercent". Самый последний множитель.
 */
export function getTargetDebuffDamageBonusPercent(state: CalcState): number {
  const targetDebuffs = state.targetDebuffs || {};
  const classDef = WS_CLASSES.find((c) => c.id === state.classId);
  const classSkillsList = (classDef && classDef.skills) || [];
  let bonus = 0;

  Object.keys(targetDebuffs).forEach((skillId) => {
    const cfg = targetDebuffs[skillId];
    if (!cfg || !cfg.active) return;

    const skill = classSkillsList.find((s) => s.id === skillId);
    if (!skill || !skill.debuffDamageTakenByLevel) return;

    const base = skill.debuffDamageTakenByLevel[cfg.level] || 0;

    let talentBonus = 0;
    for (const { eff, level } of activeTalentEffects(state)) {
      if (eff.type === "debuffEffectPercent" && eff.skills && eff.skills.indexOf(skillId) !== -1) {
        talentBonus += getTalentPercentValue(eff, level);
      }
    }

    bonus += base + talentBonus;
  });

  return bonus;
}

/**
 * Бонусы крит. урона от талантов: на все навыки, по классу цели и (если передан
 * skillId) адресные по навыку (напр. Пироманьяк).
 */
export function getTalentCritDamageBonusPercent(state: CalcState, targetId?: string, skillId?: string): number {
  let bonus = 0;
  for (const { eff, level } of activeTalentEffects(state)) {
    if (eff.type === "allSkillsCritDamagePercent") {
      bonus += getTalentPercentValue(eff, level);
    }
    if (eff.type === "targetTypeCritDamagePercent" && targetId && eff.targetTypes!.indexOf(targetId) !== -1) {
      bonus += getTalentPercentValue(eff, level);
    }
    if (eff.type === "skillCritDamagePercent" && skillId && eff.skills && eff.skills.indexOf(skillId) !== -1) {
      bonus += getTalentPercentValue(eff, level);
    }
  }
  return bonus;
}

/**
 * Множитель крита: 2 + (стат «Критический урон» + бонусы талантов + бонусы баффов) / 100.
 * Бонусы талантов НЕ прибавляются к самому стату critDamagePower; учебники — прибавляются (как в окне персонажа).
 */
export function getCritDamageMultiplier(state: CalcState, skillId?: string): number {
  const statPercent =
    ownStat(state, "critDamagePower") + bookStatBonus(state, "critDamagePower") + guildStatBonus(state, "critDamagePower");
  const talentPercent = getTalentCritDamageBonusPercent(state, state.targetId, skillId);
  const buffPercent = getBuffCritDamageBonusPercent(state);
  const relicPercent = skillId ? getSkillRelicCritDamagePercent(state.skillsConfig[skillId]) : 0;
  return 2 + (statPercent + talentPercent + buffPercent + relicPercent) / 100;
}

/** Множитель «Гнева глубин»: 1 + X/100. */
export function getDepthsWrathMultiplier(state: CalcState): number {
  const percent = state && state.stats ? ownStat(state, "depthsWrath") : 0;
  return 1 + percent / 100;
}

export function getTarget(targetId: string): Target {
  return WS_TARGETS.find((t) => t.id === targetId) || WS_TARGETS[0]!;
}

// ЗАГЛУШКА: реальной модели защиты цели пока нет — урон грубо ослабляется по defMod/resMod.
export function physicalDamage(attackerStats: EffectiveStats, target: Target): number {
  return Math.max(1, (attackerStats.physPower || 0) / (target.defMod || 1));
}

export function magicDamage(attackerStats: EffectiveStats, target: Target): number {
  return Math.max(1, (attackerStats.magicPower || 0) / (target.resMod || 1));
}

export function calcSkillDamage(skill: Skill, attackerStats: EffectiveStats, target: Target): number {
  if (skill.type === "magic") return magicDamage(attackerStats, target);
  return physicalDamage(attackerStats, target);
}

/**
 * Бонус реликвий навыка: damageBonusPercent * stacks; для variableByGroupSize (напр.
 * «Объединённая атака») — по числу членов группы, стаки не участвуют.
 */
export function getSkillRelicBonusPercent(skillConfig: SkillConfig | undefined | null): number {
  const relics = (skillConfig && skillConfig.relics) || [];
  return relics.reduce((sum, relicRef) => {
    const relic = relicById(relicRef.id);
    if (!relic) return sum;
    if (relic.variableByGroupSize) {
      return sum + (relic.variableByGroupSize[relicRef.groupSize || 1] || 0);
    }
    return sum + (relic.damageBonusPercent || 0) * relicRef.stacks;
  }, 0);
}

/** % к силе критического урона от реликвий навыка («Неукротимый удар») */
export function getSkillRelicCritDamagePercent(skillConfig: SkillConfig | undefined | null): number {
  return ((skillConfig && skillConfig.relics) || []).reduce((sum, ref) => sum + (relicById(ref.id)?.critDamagePercent || 0), 0);
}

/**
 * Бонусы к коэффициенту «% от ДД» конкретного навыка (напр. «Огненный шар +»: 170% -> 175%).
 * part фильтрует таланты для навыков с двумя источниками урона; таланты без effect.part
 * применяются к любой части.
 */
export function getSkillPowerScalingBonus(
  skillId: string,
  state: CalcState,
  part?: "primary" | "secondary",
  power?: DamageType,
): number {
  let bonus = 0;
  for (const { eff, level } of activeTalentEffects(state)) {
    if (eff.type !== "skillPowerScalingBonus" || !eff.skills || eff.skills.indexOf(skillId) === -1) continue;
    if (eff.part && eff.part !== part) continue;
    // У гибридной формулы талант «… +» может усиливать только физ. или только маг. часть (effect.power)
    if (eff.power && power && eff.power !== power) continue;
    bonus += getTalentPercentValue(eff, level);
  }
  return bonus;
}

/**
 * Урон одного источника формулы (основного или secondary).
 *
 * phantomCopy — копия навыка от «Магического фантома»: по тестам игрока наследует силу,
 * Силу навыков, бонус по классу цели и по типу урона, но НЕ реликвии, НЕ скилл-специфичные
 * бонусы (% от ДД, урон, крит) и НЕ бонус по HP цели.
 */
function computeSkillFormulaDamage(
  formula: DamageFormula,
  skill: Skill,
  attackerStats: EffectiveStats,
  target: Target,
  skillConfig: SkillConfig | undefined,
  state: CalcState | undefined,
  level: number,
  part: "primary" | "secondary",
  phantomCopy: boolean | undefined,
): { lines: FormulaLine[]; final: number } {
  const relicBonusPercent = phantomCopy ? 0 : getSkillRelicBonusPercent(skillConfig);
  const baseFix = formula.baseByLevel[level] || 0;
  const powerScalingBonus = state && !phantomCopy ? getSkillPowerScalingBonus(skill.id, state, part) : 0;
  let power: number;
  let basePowerPercent: number;
  let powerPercent: number;
  let powerContribution: number;

  let physBonusLine = 0;
  let magicBonusLine = 0;
  if (formula.hybridPercentByLevel) {
    // Два независимых коэффициента: physPower*D% + magicPower*E% (или большее из двух
    // при combine: "max"). Бонус талантов добавляется к обеим частям, кроме талантов с effect.power — только к своей.
    const physPct = formula.hybridPercentByLevel.physical[level] || 0;
    const magicPct = formula.hybridPercentByLevel.magic[level] || 0;
    const physBonus = state && !phantomCopy ? getSkillPowerScalingBonus(skill.id, state, part, "physical") : 0;
    const magicBonus = state && !phantomCopy ? getSkillPowerScalingBonus(skill.id, state, part, "magic") : 0;
    physBonusLine = physBonus;
    magicBonusLine = magicBonus;
    const physContribution = ((attackerStats.physPower || 0) * (physPct + physBonus)) / 100;
    const magicContribution = ((attackerStats.magicPower || 0) * (magicPct + magicBonus)) / 100;
    powerContribution =
      formula.hybridPercentByLevel.combine === "max"
        ? Math.max(physContribution, magicContribution)
        : physContribution + magicContribution;
    basePowerPercent = physPct;
    powerPercent = physPct + powerScalingBonus;
    power = (attackerStats.physPower || 0) + (attackerStats.magicPower || 0);
  } else {
    // formula.type переопределяет skill.type только для выбора источника силы.
    const effectiveType = formula.type || skill.type;
    if (skill.powerSource === "max") {
      power = Math.max(attackerStats.physPower || 0, attackerStats.magicPower || 0);
    } else if (skill.powerSource === "hybrid_sum") {
      power = (attackerStats.physPower || 0) + (attackerStats.magicPower || 0);
    } else if (skill.powerSource === "hybrid_avg") {
      power = ((attackerStats.physPower || 0) + (attackerStats.magicPower || 0)) / 2;
    } else {
      power = effectiveType === "magic" ? attackerStats.magicPower || 0 : attackerStats.physPower || 0;
    }
    basePowerPercent = (formula.percentByLevel && formula.percentByLevel[level]) || 0;
    powerPercent = basePowerPercent + powerScalingBonus;
    powerContribution = (power * powerPercent) / 100;
  }

  const base = baseFix + powerContribution;

  const targetTypeBonusPercent = state ? getTargetTypeDamageBonusPercent(state, target.id) : 0;
  const targetHpBonusPercent = state && !phantomCopy ? getTargetHpBonusPercent(state, state.talentInputs) : 0;
  const delivery = formula.delivery || skill.damageDelivery || "instant";
  const deliveryBonusPercent = state ? getSkillDeliveryTypeDamageBonusPercent(skill, state, delivery) : 0;
  const conditionalPercent = formula.conditional && skillConfig?.conditionOn ? formula.conditional.percentByLevel[level] || 0 : 0;
  const missingHpPercent = formula.perTargetMissingHp ? Math.min(Math.max(skillConfig?.targetMissingHp || 0, 0), 100) : 0;
  const stackInfo = getSkillStacks(formula, level, skillConfig);
  const skillPowerPercent = attackerStats.skillPower || 0;
  const finalMultiplierBonus = state ? getFinalSkillDamageMultiplierBonusPercent(state) : 0;
  // Адресные бонусы урона навыку — ПОСЛЕ Силы стихий; фантому не передаются.
  const skillTalentDamageBonusPercent =
    state && !phantomCopy ? getSkillTalentDamageBonusPercent(skill.id, state) : 0;
  const targetDebuffBonusPercent = state ? getTargetDebuffDamageBonusPercent(state) : 0;
  // «Гнев глубин» — финальный множитель (для крита применяется автоматически, т.к. крит = final × критМножитель).
  const depthsWrathPercent = state && state.stats ? ownStat(state, "depthsWrath") : 0;

  let final =
    base * (1 + targetTypeBonusPercent / 100) * (1 + relicBonusPercent / 100) * (1 + skillPowerPercent / 100);
  const finalBeforeTargetHp = final;
  final = final * (1 + targetHpBonusPercent / 100);
  const finalBeforeDelivery = final;
  final = final * (1 + deliveryBonusPercent / 100);
  const finalBeforeMultiplier = final;
  final = final * (1 + finalMultiplierBonus / 100);
  final = final * (1 + skillTalentDamageBonusPercent / 100);
  final = final * (1 + conditionalPercent / 100);
  final = final * (1 + missingHpPercent / 100);
  if (stackInfo) final = final * stackInfo.multiplier;
  final = final * (1 + targetDebuffBonusPercent / 100);
  final = final * (1 + depthsWrathPercent / 100);

  const sign = (v: number) => (v >= 0 ? "+" : "") + v + "%";
  const lines: FormulaLine[] = [];
  lines.push({ label: "Фикс. урон навыка (ур. " + level + ")", value: String(baseFix) });
  if (formula.hybridPercentByLevel) {
    const combineMode = formula.hybridPercentByLevel.combine === "max" ? "max" : "sum";
    const magicPctLine = formula.hybridPercentByLevel.magic[level] || 0;
    lines.push({
      label: "Гибридная формула (физ.+маг. сила независимо, " + (combineMode === "max" ? "берётся большее" : "суммируется") + ")",
      value: "Physical Power × " + powerPercent + "% " + (combineMode === "max" ? "vs" : "+") + " Magic Power × " + magicPctLine + "%",
    });
    const physLine = (formula.hybridPercentByLevel.physical[level] || 0) + physBonusLine;
    const magicLineTotal = magicPctLine + magicBonusLine;
    lines.push({ label: "Physical Power × " + physLine + "%", value: round2(attackerStats.physPower || 0) + " × " + physLine + "%" });
    lines.push({ label: "Magic Power × " + magicLineTotal + "%", value: round2(attackerStats.magicPower || 0) + " × " + magicLineTotal + "%" });
    lines.push({ label: (combineMode === "max" ? "Большее из двух" : "Сумма") + " (итог засчитывается как физ. урон)", value: round2(powerContribution) });
  } else {
    lines.push({
      label: "Множитель от ДД (" + basePowerPercent + "%" + (powerScalingBonus ? " + " + powerScalingBonus + "% от талантов" : "") + ")",
      value: powerPercent + "%",
    });
    lines.push({
      label: ((formula.type || skill.type) === "magic" ? "Magic Power" : "Physical Power") + " × " + powerPercent + "%",
      value: round2(power) + " × " + powerPercent + "% = " + round2(powerContribution),
    });
  }
  lines.push({ label: "База (фикс. + от ДД)", value: String(round2(base)) });
  lines.push({ label: "Бонус по классу цели (" + target.name + ")", value: sign(targetTypeBonusPercent) });
  lines.push({ label: "Реликвии", value: sign(relicBonusPercent) });
  lines.push({ label: "Сила навыков", value: sign(skillPowerPercent) });
  if (targetHpBonusPercent) {
    lines.push({ label: "Итог до множителя по HP цели", value: String(round2(finalBeforeTargetHp)) });
    lines.push({ label: "Множитель по HP цели (напр. Проверка на прочность)", value: "× " + (1 + targetHpBonusPercent / 100) });
  }
  lines.push({ label: "Итог до множителя типа урона", value: String(round2(finalBeforeDelivery)) });
  lines.push({
    label: "Множитель по типу урона (" + delivery + ", напр. Момент силы)",
    value: "× " + (1 + deliveryBonusPercent / 100),
  });
  if (finalMultiplierBonus) {
    lines.push({ label: "Итог до финального множителя", value: String(round2(finalBeforeMultiplier)) });
    lines.push({ label: "Финальный множитель (Гильдия Альмахада: Сила стихий)", value: "× " + (1 + finalMultiplierBonus / 100) });
  }
  if (skillTalentDamageBonusPercent) {
    lines.push({
      label: "Адресный бонус урона навыку (напр. Магмовая глыба) — ПОСЛЕ Силы стихий",
      value: "× " + (1 + skillTalentDamageBonusPercent / 100),
    });
  }
  if (conditionalPercent) {
    lines.push({ label: formula.conditional!.label, value: "× " + (1 + conditionalPercent / 100) });
  }
  if (missingHpPercent) {
    lines.push({ label: "Недостающее здоровье цели " + missingHpPercent + "% (+1% урона за 1%)", value: "× " + (1 + missingHpPercent / 100) });
  }
  if (stackInfo) {
    lines.push({
      label: formula.stacks!.label + ": " + stackInfo.stacks + " из " + stackInfo.max + (stackInfo.percent ? " (+" + round2(stackInfo.percent) + "%)" : ""),
      value: "× " + round2(stackInfo.multiplier),
    });
  }
  if (targetDebuffBonusPercent) {
    lines.push({
      label: "Дебафф на цели (напр. Яростное пламя) — САМЫЙ последний множитель",
      value: "× " + (1 + targetDebuffBonusPercent / 100),
    });
  }
  if (depthsWrathPercent) {
    lines.push({ label: "Гнев глубин (стат) — финальный множитель", value: "× " + (1 + depthsWrathPercent / 100) });
  }

  return { lines, final };
}

/**
 * Разбивка урона навыка — источник и для расчёта, и для тултипа «Итог».
 *  - healBasedDamage: урон от вылеченного HP — модели лечения нет, явно 0 с пояснением;
 *  - mirrorsSkills: «фантом» повторяет навыки-источники, результат в mirrors;
 *  - damageFormula: подтверждённая формула (+ secondary для второго источника урона);
 *  - иначе — старая ЗАГЛУШКА через physicalDamage/magicDamage.
 */
export function getSkillDamageBreakdown(
  skill: Skill,
  attackerStats: EffectiveStats,
  target: Target,
  skillConfig: SkillConfig | undefined,
  state: CalcState,
  phantomCopy?: boolean,
): SkillDamageBreakdown {
  const level = (skillConfig && skillConfig.level) || 1;
  const relicBonusPercent = phantomCopy ? 0 : getSkillRelicBonusPercent(skillConfig);
  const lines: FormulaLine[] = [];

  if (skill.healBasedDamage) {
    return {
      lines: [
        {
          label: "Урон = % от вылеченного HP",
          value: skill.healBasedDamage.percentOfHeal + "% (не более " + skill.healBasedDamage.capPercentMaxHp + "% от макс. HP)",
        },
        { label: "Не рассчитывается", value: "нет модели лечения/HP в калькуляторе" },
      ],
      final: 0,
    };
  }

  if (skill.mirrorsSkills) {
    const classDef = WS_CLASSES.find((c) => c.id === state.classId);
    const classSkillsList = (classDef && classDef.skills) || [];
    const mirrors = skill.mirrorsSkills
      .map((mirroredId) => {
        const mirroredSkill = classSkillsList.find((s) => s.id === mirroredId);
        if (!mirroredSkill) return null;
        const mirroredCfg = (state.skillsConfig && state.skillsConfig[mirroredId]) || { level: 1, relics: [] };
        const mirroredBreakdown = getSkillDamageBreakdown(mirroredSkill, attackerStats, target, mirroredCfg, state, true);
        return { skillId: mirroredId, name: mirroredSkill.name, final: mirroredBreakdown.final };
      })
      .filter((m): m is { skillId: string; name: string; final: number } => m !== null);

    return {
      lines: [{ label: "Механика", value: "По шансу повторяет 100% урона одного из навыков-источников (см. строки ниже)" }],
      final: 0,
      mirrors,
    };
  }

  if (skill.damageFormula) {
    const primary = computeSkillFormulaDamage(skill.damageFormula, skill, attackerStats, target, skillConfig, state, level, "primary", phantomCopy);
    const result: SkillDamageBreakdown = { lines: primary.lines, final: primary.final };

    if (skill.damageFormula.secondary) {
      const secondary = computeSkillFormulaDamage(skill.damageFormula.secondary, skill, attackerStats, target, skillConfig, state, level, "secondary", phantomCopy);
      result.secondary = {
        label: skill.damageFormula.secondary.label || "Доп. источник урона",
        lines: secondary.lines,
        final: secondary.final,
      };
    }
    return result;
  }

  const base2 = calcSkillDamage(skill, attackerStats, target);
  const talentBonusPercent = state && !phantomCopy ? getSkillTalentDamageBonusPercent(skill.id, state) : 0;
  const targetTypeBonusPercent2 = state ? getTargetTypeDamageBonusPercent(state, target.id) : 0;
  const targetHpBonusPercent2 = state && !phantomCopy ? getTargetHpBonusPercent(state, state.talentInputs) : 0;
  const deliveryBonusPercent2 = state ? getSkillDeliveryTypeDamageBonusPercent(skill, state) : 0;
  const finalMultiplierBonus2 = state ? getFinalSkillDamageMultiplierBonusPercent(state) : 0;
  const targetDebuffBonusPercent2 = state ? getTargetDebuffDamageBonusPercent(state) : 0;
  const depthsWrathPercent2 = state && state.stats ? ownStat(state, "depthsWrath") : 0;

  let final2 =
    base2 *
    level *
    (1 + deliveryBonusPercent2 / 100) *
    (1 + relicBonusPercent / 100) *
    (1 + talentBonusPercent / 100) *
    (1 + targetTypeBonusPercent2 / 100) *
    (1 + targetHpBonusPercent2 / 100);
  const final2BeforeMultiplier = final2;
  final2 = final2 * (1 + finalMultiplierBonus2 / 100);
  final2 = final2 * (1 + targetDebuffBonusPercent2 / 100);
  final2 = final2 * (1 + depthsWrathPercent2 / 100);

  const sign = (v: number) => (v >= 0 ? "+" : "") + v + "%";
  lines.push({ label: "База (ЗАГЛУШКА, без реальной формулы)", value: String(round2(base2)) });
  lines.push({ label: "Уровень навыка", value: "× " + level });
  lines.push({ label: "Реликвии", value: sign(relicBonusPercent) });
  lines.push({ label: "Таланты на урон навыка", value: sign(talentBonusPercent) });
  lines.push({ label: "Бонус по классу цели (" + target.name + ")", value: sign(targetTypeBonusPercent2) });
  if (targetHpBonusPercent2) {
    lines.push({ label: "Множитель по HP цели (напр. Проверка на прочность)", value: "× " + (1 + targetHpBonusPercent2 / 100) });
  }
  lines.push({ label: "Бонус по типу урона (" + (skill.damageDelivery || "instant") + ")", value: sign(deliveryBonusPercent2) });
  if (finalMultiplierBonus2) {
    lines.push({ label: "Итог до финального множителя", value: String(round2(final2BeforeMultiplier)) });
    lines.push({ label: "Финальный множитель (Гильдия Альмахада: Сила стихий)", value: "× " + (1 + finalMultiplierBonus2 / 100) });
  }
  if (targetDebuffBonusPercent2) {
    lines.push({ label: "Дебафф на цели (напр. Яростное пламя) — САМЫЙ последний множитель", value: "× " + (1 + targetDebuffBonusPercent2 / 100) });
  }
  if (depthsWrathPercent2) {
    lines.push({ label: "Гнев глубин (стат) — финальный множитель", value: "× " + (1 + depthsWrathPercent2 / 100) });
  }

  return { lines, final: final2 };
}

export function calcSkillTotalDamage(
  skill: Skill,
  attackerStats: EffectiveStats,
  target: Target,
  skillConfig: SkillConfig | undefined,
  state: CalcState,
): number {
  return getSkillDamageBreakdown(skill, attackerStats, target, skillConfig, state).final;
}
