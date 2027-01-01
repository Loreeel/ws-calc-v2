/**
 * Защита цели, пробивная способность и урон по игрокам.
 *
 * Что откуда:
 *  - защита в процентах = D / (D + 6500): так сервер показывает её в окне персонажа, совпало на ~150 парах «число —
 *    процент» из записей ddmeter (персонажи 34 уровня; для других уровней не проверено);
 *  - урон × (1 − max(0, защита% − пробивание%)): пробивание вычитается в пунктах — видно в записях, где пробивная
 *    способность росла с 41.25 до 45.25%. Что лишнее
 *    пробивание не даёт урона сверх «без защиты» — предположение;
 *  - «Пронзающая атака» игнорирует защиту целиком (обновление 13.7 и записи);
 *  - урон по игрокам: устойчивость цели и свирепость атакующего — отдельные множители, база крита 1.5 вместо 2 (руководства
 *    форума игры; записями не проверено). Проценты навыков по игрокам — data/pvp.ts.
 * Спорное собрано в чек-листе проверок (README, «Что ещё не проверено»).
 */
import { WS_CLASSES } from "./data/classes";
import { WS_TARGET_DEBUFFS, type TargetDebuff } from "./data/target-debuffs";
import type { CalcState } from "./state";
import type { DamageType } from "./types";

/** Цель-игрок (WS_TARGETS) */
export const PLAYER_TARGET = "player";
export const DEFENCE_CONSTANT = 6500;
/** Потолок защиты в процентах */
export const DEFENCE_CAP = 80;
export const RESILIENCE_CAP = 60;
export const FEROCITY_CAP = 50;
/** База множителя крита: по монстрам ×2, по игрокам ×1.5 */
export const CRIT_BASE = { pve: 2, pvp: 1.5 };

/**
 * Защита рейдовых боссов в % по записям ddmeter, 29 декабря 2026 — 1 января 2027. Измерена через «Пронзающую атаку»:
 * она защиту не учитывает, поэтому отношение пронзившего удара к обычному (тот же игрок, навык, крит и те же секунды
 * боя, 41 тыс. прямых ударов) показывает, сколько защиты остаётся после пробивания. Среднее: ×1.06 в рейде 34 уровня, ×1.30 в
 * рейде 33. Остаток сложен с 46% — средним пробиванием бьющих: оно оценено по двум персонажам, чьё окно известно,
 * и даёт защиту боссов рейда 33 уровня 69% — столько же, сколько выходит у одного из них напрямую.
 * Число на каждого босса: у разных она разная, поэтому лишнее пробивание теряет пользу постепенно.
 */
export const RAID_BOSSES: Record<string, { name: string; pierce: number; magic: number[]; physical: number[] }> = {
  raid34: {
    name: "Рейд 34 ур.",
    pierce: 1.06,
    magic: [46, 47, 49, 50, 51, 52, 54, 54, 55, 55, 56, 62],
    physical: [46, 48, 48, 48, 49, 50, 50, 51, 53, 55, 56, 56, 56],
  },
  raid33: { name: "Рейд 33 ур.", pierce: 1.3, magic: [63, 70, 74], physical: [57, 68, 68, 71, 71, 72, 73] },
};

export const isPlayerTarget = (targetId: string | undefined) => targetId === PLAYER_TARGET;

const clamp = (x: number, lo: number, hi: number) => Math.min(Math.max(x, lo), hi);

/** Защита (число из окна персонажа) → проценты */
export const defencePercent = (defence: number): number => (defence > 0 ? Math.min(DEFENCE_CAP, (defence / (defence + DEFENCE_CONSTANT)) * 100) : 0);
/** Проценты защиты → число */
export const defenceFromPercent = (percent: number): number => {
  const p = clamp(percent, 0, DEFENCE_CAP) / 100;
  return Math.round((DEFENCE_CONSTANT * p) / (1 - p));
};

/** Свой дебафф класса, который включается на панели «Цель» как дебафф навыка (state.targetDebuffs) */
const isOwnSkillDebuff = (state: CalcState, d: TargetDebuff) =>
  d.classId === state.classId &&
  !!WS_CLASSES.find((c) => c.id === state.classId)?.skills.some((s) => s.id === d.id && s.debuffDamageTakenByLevel);

/** Дебаффы списка группы, доступные классу: своего союза, кроме тех, что уже есть среди навыков класса */
export function groupDebuffsFor(state: CalcState): TargetDebuff[] {
  const union = WS_CLASSES.find((c) => c.id === state.classId)?.union;
  return WS_TARGET_DEBUFFS.filter((d) => d.union === union && !isOwnSkillDebuff(state, d));
}

export interface ActiveDebuff {
  debuff: TargetDebuff;
  level: number;
  /** Урон по цели у этого дебаффа уже посчитан по навыку класса (getTargetDebuffDamageBonusPercent) */
  own: boolean;
}

/** Включённые дебаффы цели: свои (targetDebuffs) и группы (groupDebuffs) */
export function activeDebuffs(state: CalcState): ActiveDebuff[] {
  const pvp = isPlayerTarget(state.targetId);
  const out: ActiveDebuff[] = [];
  for (const d of WS_TARGET_DEBUFFS) {
    if (d.pveOnly && pvp) continue;
    if (isOwnSkillDebuff(state, d)) {
      const cfg = state.targetDebuffs?.[d.id];
      if (cfg?.active) out.push({ debuff: d, level: cfg.level, own: true });
    } else {
      const level = state.groupDebuffs?.[d.id];
      if (level) out.push({ debuff: d, level, own: false });
    }
  }
  return out;
}

/** Пункты к эффекту навыка от узлов «Навык +» (CalcState.derivedSkills): effect — точный, "*" подходит всегда */
export function derivedEffect(state: CalcState, id: string, effects: string[]): number {
  return (state.derivedSkills?.[id]?.effects ?? []).filter((e) => e.effect === "*" || effects.includes(e.effect)).reduce((sum, e) => sum + e.value, 0);
}

/** % к входящему урону от дебаффов группы (свои — в getTargetDebuffDamageBonusPercent) */
export function groupDamageTakenPercent(state: CalcState): number {
  return activeDebuffs(state)
    .filter((a) => !a.own && a.debuff.damageTaken)
    .reduce((sum, a) => sum + (a.debuff.damageTaken![a.level] ?? 0) + derivedEffect(state, a.debuff.id, ["damageTaken"]), 0);
}

/** % к получаемому критическому урону от дебаффов */
export function critTakenPercent(state: CalcState): number {
  return activeDebuffs(state).reduce((sum, a) => sum + (a.debuff.critTaken?.[a.level] ?? 0), 0);
}

export interface DefenceInfo {
  type: DamageType;
  /** Защита цели после дебаффов */
  defence: number;
  /** Дебаффы, снижающие её, % */
  reduction: number;
  percent: number;
  penetration: number;
  /** Множитель урона */
  multiplier: number;
}

/** Множитель защиты цели для урона этого типа; penetration — вся пробивная способность атаки, пункты */
export function getDefenceInfo(state: CalcState, type: DamageType, penetration: number): DefenceInfo {
  const raw = Math.max(0, (type === "magic" ? state.targetStats?.magicDef : state.targetStats?.physDef) || 0);
  const reduction = Math.min(
    100,
    activeDebuffs(state)
      .filter((a) => a.debuff.defence && (!a.debuff.defenceType || a.debuff.defenceType === type))
      .reduce((sum, a) => sum + (a.debuff.defence![a.level] ?? 0) + derivedEffect(state, a.debuff.id, ["defence"]), 0),
  );
  const bosses = state.raidBosses && !isPlayerTarget(state.targetId) ? RAID_BOSSES[state.raidBosses]?.[type] : undefined;
  if (bosses) {
    const list = bosses.map((p) => defencePercent(defenceFromPercent(p) * (1 - reduction / 100)));
    const mean = (f: (p: number) => number) => list.reduce((s, p) => s + f(p), 0) / list.length;
    const percent = mean((p) => p);
    return { type, defence: defenceFromPercent(percent), reduction, percent, penetration, multiplier: 1 - mean((p) => Math.max(0, p - penetration)) / 100 };
  }
  const defence = raw * (1 - reduction / 100);
  const percent = defencePercent(defence);
  return { type, defence, reduction, percent, penetration, multiplier: percent > 0 ? 1 - Math.max(0, percent - penetration) / 100 : 1 };
}

/** Множители урона по игроку: свирепость атакующего и устойчивость цели */
export function getPvpMultipliers(state: CalcState, ferocity: number): { ferocity: number; resilience: number; multiplier: number } {
  if (!isPlayerTarget(state.targetId)) return { ferocity: 0, resilience: 0, multiplier: 1 };
  const f = clamp(ferocity || 0, 0, FEROCITY_CAP);
  const r = clamp(state.targetStats?.resilience || 0, 0, RESILIENCE_CAP);
  return { ferocity: f, resilience: r, multiplier: (1 + f / 100) * (1 - r / 100) };
}

/** Прочее снижение урона у цели, % */
export const targetDamageReduction = (state: CalcState) => clamp(state.targetStats?.damageReduction || 0, 0, 100);

/** Включить дебафф группы на уровне; 0 — выключить */
export function setGroupDebuff(state: CalcState, id: string, level: number): void {
  const next = { ...state.groupDebuffs };
  if (level > 0) next[id] = level;
  else delete next[id];
  if (Object.keys(next).length) state.groupDebuffs = next;
  else delete state.groupDebuffs;
}
