/**
 * Питомец: что его навыки прибавляют хозяину и группе. Числа — из архива игры (data/pets.ts, make import-pets), здесь
 * руками заведено только то, какой параметр меняет число. Проверено по записям ddmeter: «Боевая поддержка» (20%) и
 * «Групповое усиление» (10%) прибавляются к общим процентам физ. и маг. силы, как зелье и навыки гильдии.
 *
 * Что действует, «пока прислужник жив», входит в обычный расчёт (petParamLines → state.derivedStats). Навыки на время
 * считает только оптимизатор (petTimedEffects): прибавка × доля времени, которую баф висит.
 * Не учтены навыки питомцев, которые меняют цель («Ослабление» и подобные): как часто они проходят по боссам, неизвестно.
 */
import { PET_SKILLS, PETS, type Pet } from "./data/pets";
import type { ParamLine } from "./params";
import type { CalcState } from "./state";

export { PET_SKILLS, PETS, type Pet, type PetSkill } from "./data/pets";

/**
 * Что меняет усиление: power — физ. и маг. сила, %; rageTime — доля времени под эффектом «Ярости»; damage — весь урон;
 * damageByCrit — урон с шансом, равным «Критическому удару»; critHits — урон критических ударов;
 * cooldownByCrit — перезарядка короче с шансом крита; остальное — параметры персонажа
 */
export type GainTarget =
  | "power" | "physPower" | "magicPower" | "rageTime" | "crit" | "critDamagePower" | "skillPower" | "penetrationPower" | "accuracy" | "attackSpeed"
  | "cooldown" | "autoAttackPower" | "rage" | "piercing" | "assistance" | "damage" | "damageByCrit" | "critHits" | "cooldownByCrit";

/** Прибавка в пунктах процента: 20 — это +20% (у rageTime — доля времени, %) */
export interface Gain {
  target: GainTarget;
  value: number;
}

interface PetEffect {
  /** [параметр, номер числа в описании навыка] */
  gives: [GainTarget, number][];
  /** Висит на время (%1), а не пока питомец жив */
  timed?: true;
  /** Действует на всю группу хозяина */
  group?: true;
  /** Раз во сколько секунд питомец его повторяет: по записям ddmeter. Нет — не измерено */
  every?: number;
}

/** Навыки питомцев, которые прибавляют урон хозяину или группе; остальные — лечение, щиты, урон самого питомца */
export const PET_EFFECTS: Record<number, PetEffect> = {
  29: { gives: [["power", 2]], timed: true, group: true, every: 47 },
  30: { gives: [["accuracy", 2], ["attackSpeed", 4]], timed: true },
  37: { gives: [["cooldown", 2]], timed: true },
  43: { gives: [["crit", 2], ["penetrationPower", 4]] },
  48: { gives: [["cooldown", 2]] },
  55: { gives: [["physPower", 2], ["magicPower", 4]], timed: true },
  57: { gives: [["attackSpeed", 2], ["cooldown", 4]] },
  59: { gives: [["physPower", 2], ["magicPower", 4]], timed: true },
  61: { gives: [["critDamagePower", 2]] },
  66: { gives: [["critDamagePower", 2]], timed: true, every: 20 },
  78: { gives: [["physPower", 2], ["magicPower", 4]] },
  82: { gives: [["attackSpeed", 2]] },
  84: { gives: [["rageTime", 0]], timed: true },
  85: { gives: [["accuracy", 2], ["penetrationPower", 4]] },
  88: { gives: [["penetrationPower", 2]] },
  90: { gives: [["physPower", 2], ["magicPower", 4]], timed: true, every: 16 },
  91: { gives: [["autoAttackPower", 2]], timed: true },
  92: { gives: [["rage", 2]] },
  93: { gives: [["rageTime", 0]], timed: true, group: true },
  94: { gives: [["assistance", 2]], timed: true, every: 40 },
  95: { gives: [["autoAttackPower", 2]] },
  100: { gives: [["assistance", 2]] },
  101: { gives: [["cooldown", 2]], timed: true, group: true, every: 40 },
  103: { gives: [["skillPower", 2]] },
  108: { gives: [["power", 2]], timed: true, group: true, every: 30 },
};
/** Период измерен только у этого уровня навыка */
const MEASURED_LEVEL: Record<number, number> = { 66: 2 };
/** Доля времени под бафом, если период не измерен: средняя по измеренным */
export const DEFAULT_PET_UPTIME = 0.7;

export const petById = (id: number | undefined): Pet | undefined => PETS.find((p) => p.id === id);
const round = (v: number) => Math.round(v * 100) / 100;
const valuesOf = (skill: number, level: number): number[] => {
  const l = PET_SKILLS[skill]?.levels ?? [];
  return l[Math.min(level, l.length) - 1] ?? [];
};

/** Есть навык, который прибавляет урон хозяину (group — группе) */
export const petHelps = (p: Pet, group = false) => p.skills.some(([id]) => PET_EFFECTS[id] && (!group || PET_EFFECTS[id].group));

/** Описание навыка питомца с числами */
export function petSkillText(id: number, level: number): string {
  const v = valuesOf(id, level);
  // Длительности и количества — числа, остальное — доли. Длительность в описаниях всегда «%N сек.»
  return (PET_SKILLS[id]?.desc ?? "").replace(/%(\d+)( сек| шт| ярд)?/g, (_, n: string, unit?: string) => {
    const x = v[Number(n) - 1] ?? 0;
    return unit ? `${round(x)}${unit}` : `${round(x * 100)}%`;
  });
}

/** Постоянные прибавки своего питомца */
export function petParamLines(state: CalcState): ParamLine[] {
  const out: ParamLine[] = [];
  for (const [id, level] of petById(state.pet)?.skills ?? []) {
    const e = PET_EFFECTS[id];
    if (!e || e.timed) continue;
    for (const [target, n] of e.gives) {
      const value = round((valuesOf(id, level)[n - 1] ?? 0) * 100);
      const multiplier = target === "physPower" || target === "magicPower";
      if (value) out.push({ param: target, value, label: `Питомец: ${PET_SKILLS[id]!.name}`, source: "pet", ...(multiplier ? { multiplier: true } : {}) });
    }
  }
  return out;
}

export interface PetTimedEffect {
  skill: number;
  name: string;
  /** Доля времени под бафом, 0–1 */
  uptime: number;
  /** Период взят из записей, а не предположен */
  measured: boolean;
  gives: Gain[];
}

/**
 * Бафы питомцев на время: своего — все, питомцев группы — групповые. Одинаковые не складываются, а закрывают больше
 * времени. assistance — «Содействие» персонажа, %: удлиняет бафы на нём.
 */
export function petTimedEffects(own: number | undefined, group: number[] = [], assistance = 0): PetTimedEffect[] {
  const found = new Map<number, PetTimedEffect>();
  const use = (pet: Pet | undefined, mine: boolean) => {
    for (const [id, level] of pet?.skills ?? []) {
      const e = PET_EFFECTS[id];
      if (!e?.timed || (!mine && !e.group)) continue;
      const v = valuesOf(id, level), dur = v[0] ?? 0;
      const measured = !!e.every && (MEASURED_LEVEL[id] ?? level) === level;
      const uptime = Math.min(1, (dur * (1 + assistance / 100)) / (measured ? e.every! : dur / DEFAULT_PET_UPTIME));
      const was = found.get(id);
      if (was) was.uptime = 1 - (1 - was.uptime) * (1 - uptime);
      else found.set(id, { skill: id, name: PET_SKILLS[id]!.name, uptime, measured, gives: e.gives.map(([target, n]) => ({ target, value: n ? round((v[n - 1] ?? 0) * 100) : 100 })) });
    }
  };
  use(petById(own), true);
  for (const id of group) use(petById(id), false);
  return [...found.values()];
}

export function setPet(state: CalcState, id: number | null): void {
  if (petById(id ?? undefined)) state.pet = id!;
  else delete state.pet;
}
