/*
 * Тексты тултипов с разбивкой расчёта. Перенесено из ws-calc/js/ui-results.js —
 * формулировки те же, округление только для отображения.
 */
import {
  CRIT_BASE,
  critTakenPercent,
  getBuffCritDamageBonusPercent,
  getCritDamageMultiplier,
  getDepthsWrathMultiplier,
  getPowerBreakdown,
  getSkillRelicCritDamagePercent,
  getTalentCritDamageBonusPercent,
  isPlayerTarget,
  type CalcState,
  type DamageType,
  type FormulaLine,
} from "@wscalc/calc";

export const round2 = (x: number) => Math.round(x * 100) / 100;
export const formatPercent = (v: number) => (v >= 0 ? "+" : "") + round2(v) + "%";

/** Фиксированный ДД и % ДД с источниками — см. getPowerBreakdown */
export function powerTooltip(state: CalcState, type: DamageType): string {
  const b = getPowerBreakdown(state, type);
  const lines = ["Фиксированный ДД:", "  Уровень: " + b.levelBonus];
  b.fixEntries.forEach((e) => lines.push(`  ${e.label}: ${e.value}`));
  lines.push("  Итого: " + b.fixTotal, "");
  if (b.percentEntries.length === 0) {
    lines.push("% ДД: 0%");
  } else {
    lines.push("% ДД:");
    b.percentEntries.forEach((e) => lines.push(`  ${e.label}: ${formatPercent(e.value)}`));
    lines.push("  Итого: " + formatPercent(b.percentTotal));
  }
  lines.push("", "Точное значение (дробное): " + round2(b.finalValue));
  return lines.join("\n");
}

/** Множитель крит. урона: 2 (по игроку 1.5) + (стат + бонусы талантов + бонусы бафов) / 100 */
export function critMultiplierTooltip(state: CalcState, skillId?: string): string {
  const statPercent = state.stats.critDamagePower || 0;
  const talentPercent = getTalentCritDamageBonusPercent(state, state.targetId, skillId);
  const buffPercent = getBuffCritDamageBonusPercent(state);
  const relicPercent = skillId ? getSkillRelicCritDamagePercent(state.skillsConfig[skillId]) : 0;
  const takenPercent = critTakenPercent(state);
  const total = statPercent + talentPercent + buffPercent + relicPercent + takenPercent;
  const pvp = isPlayerTarget(state.targetId);
  const multiplier = getCritDamageMultiplier(state, skillId);
  return [
    "Критический урон (стат): " + formatPercent(statPercent),
    "Бонусы малых талантов" + (skillId ? " (в т.ч. адресные — напр. Пироманьяк)" : "") + ": " + formatPercent(talentPercent),
    "Бонусы бафов (Зелье/Группа): " + formatPercent(buffPercent),
    ...(relicPercent ? ["Реликвии навыка: " + formatPercent(relicPercent)] : []),
    ...(takenPercent ? ["Дебаффы цели (получаемый крит. урон): " + formatPercent(takenPercent)] : []),
    "Итого %: " + formatPercent(total),
    "",
    `${pvp ? CRIT_BASE.pvp : CRIT_BASE.pve} + ${round2(total)}/100 = ${round2(multiplier)}`,
    ...(pvp ? ["По игроку база крита 1.5 вместо 2 (руководство форума, не проверено)"] : []),
  ].join("\n");
}

/**
 * Крит навыка: обычный урон × множитель крита × ЕЩЁ ОДИН множитель «Гнева глубин»
 * (обычный урон уже включает его один раз — подтверждено формулой игрока).
 */
export function critDamage(dmg: number, state: CalcState, skillId?: string): number {
  return dmg * getCritDamageMultiplier(state, skillId) * getDepthsWrathMultiplier(state);
}

export function critSkillDamageTooltip(dmg: number, state: CalcState, skillId: string): string {
  const multiplier = getCritDamageMultiplier(state, skillId);
  const wrath = getDepthsWrathMultiplier(state);
  const crit = dmg * multiplier * wrath;
  const lines = ["Обычный урон: " + round2(dmg), "Множитель крит. урона: × " + round2(multiplier)];
  if (wrath !== 1) lines.push("Доп. множитель «Гнев глубин» (только для крита): × " + round2(wrath));
  lines.push(
    `Крит. урон: ${round2(dmg)} × ${round2(multiplier)}${wrath !== 1 ? " × " + round2(wrath) : ""} = ${round2(crit)}`,
    "",
    "Из чего состоит множитель:",
    critMultiplierTooltip(state, skillId),
  );
  return lines.join("\n");
}

/** Строки разбивки формулы навыка + итог */
export function formulaTooltip(lines: FormulaLine[], final: number): string {
  return [
    ...lines.map((l) => `${l.label}: ${l.value}`),
    "",
    "Итого (неокруглённо): " + round2(final),
    "Итого (округлённо): " + Math.round(final),
  ].join("\n");
}

export const PHANTOM_NOTE =
  "Наследует Power, Силу навыков, бонус по цели/типу урона — БЕЗ скилл-специфичных талантов на % от ДД, реликвий, скилл-специфичного крита и бонуса по HP цели (подтверждено 3 тестами, разброс ~1.9%).";

/** Сводка характеристик в блоке «Итог» и в сравнении */
export const SUMMARY_ROWS: { id: string; label: string; type: DamageType | null }[] = [
  { id: "physPower", label: "Physical Power", type: "physical" },
  { id: "magicPower", label: "Magic Power", type: "magic" },
  { id: "penetrationPower", label: "Пробивная способность", type: null },
  { id: "critDamagePower", label: "Критический урон", type: null },
  { id: "skillPower", label: "Сила навыков", type: null },
  { id: "autoAttackPower", label: "Сила автоатаки", type: null },
];

/** Сила — до целого, «(%)»-статы — до сотых со знаком % */
export function formatSummaryValue(value: number, type: DamageType | null): string {
  return type ? String(Math.round(value)) : round2(value) + "%";
}
