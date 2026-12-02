/**
 * Навыки гильдии (вкладка «Гильдия»): уровни 0–3 в state.guildSkills по id навыка игры.
 *
 * В расчёт идут:
 *  - «Сила гильдии» (3/5/10%) и «Страж гильдии», пока он на локации (10/15/20%) — % к физ. и маг. силе;
 *  - «Могущество гильдии» — сила крит. урона, «Мощь гильдии» — пробивная способность (и шанс крита — его в расчёте нет),
 *    «Превосходство гильдии» — скорость атаки (и перезарядка), «Меткость гильдии» — точность.
 * Остальные пассивные (защита, здоровье, энергия, регенерация, надёжность/сопротивление) показаны с описанием.
 *
 * Окно характеристик игры пассивные навыки гильдии уже содержит (../ws-dd-counter, docs/character.md: Точность 7,
 * Сила крит. урона 20 и т.д. — «база» параметров). Поэтому характеристики, перенесённые из ddmeter, хранятся без
 * них (как и без учебников): deriveGameStats вычитает прибавку гильдии, а при смене уровня пересчитывает.
 */
import { GUILD_SKILLS } from "./data/guild-skills";
import type { GuildSkill } from "./guild-skills-types";
import type { CalcState } from "./state";
import { deriveGameStats } from "./transfer";

export { GUILD_SKILLS };

export const guildSkillById = (id: number): GuildSkill | undefined => GUILD_SKILLS.find((s) => s.id === id);

export const guildSkillLevel = (state: CalcState, id: number): number => state.guildSkills?.[String(id)] ?? 0;

/** Значение навыка на его уровне у персонажа (0 — не взят) */
export function guildSkillValue(state: CalcState, skill: GuildSkill): number {
  const level = guildSkillLevel(state, skill.id);
  return level > 0 ? skill.values[Math.min(level, skill.values.length) - 1] ?? 0 : 0;
}

/** Строки «% к физ. и маг. силе» от навыков гильдии */
export function guildPowerEntries(state: CalcState): { label: string; value: number }[] {
  return GUILD_SKILLS.filter((s) => s.target === "power")
    .map((s) => ({ label: s.name, value: guildSkillValue(state, s) }))
    .filter((e) => e.value);
}

/** Прибавка навыков гильдии к характеристике (в процентах окна) */
export function guildStatBonus(state: CalcState, stat: string): number {
  return GUILD_SKILLS.filter((s) => s.target === stat).reduce((sum, s) => sum + guildSkillValue(state, s), 0);
}

/** Уровень навыка гильдии (0 — снять). Характеристики из ddmeter пересчитываются без новой прибавки гильдии. */
export function setGuildSkill(state: CalcState, id: number, level: number): void {
  const skills = { ...state.guildSkills };
  if (level > 0) skills[String(id)] = Math.min(level, 3);
  else delete skills[String(id)];
  if (Object.keys(skills).length) state.guildSkills = skills;
  else delete state.guildSkills;
  deriveGameStats(state);
}
