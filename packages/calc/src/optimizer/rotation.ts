/** Подбор порядка навыков и прокачки: какой порядок и какие уровни дают больше урона в минуту в модели боя (fight.ts) */
import { SKILL_ARGS } from "../data/skill-args";
import type { EquipmentIndex } from "../equipment";
import type { ParamLine } from "../params";
import type { CalcState } from "../state";
import { applyLevels, Fight, rotationSkills, type FightOptions, type FightResult, type Policy, type SkillLevels } from "./fight";

export interface RotationPlan {
  policy: Policy;
  result: FightResult;
}

const HOLDS = [0, 0.3, 0.6];

/** Начальный порядок: навыки по урону за одно применение (по одному навыку в бою) */
function seedPolicy(fight: Fight): Policy {
  const score = fight.skills.map((s) => {
    const r = fight.run({ order: [s.game], hold: 0 });
    const auto = r.bySource.auto ?? 0, pet = r.bySource.pet ?? 0;
    return { game: s.game, value: (r.total - auto - pet) / Math.max(1, r.casts[s.game] ?? 1) };
  });
  return { order: score.sort((a, b) => b.value - a.value).map((s) => s.game), hold: 0.3 };
}

/**
 * Лучший порядок навыков: перестановки, выключение навыков и ожидание — пока урон растёт.
 * start — с чего начать (порядок похожей сборки), fast — только соседние перестановки.
 */
export function bestRotation(fight: Fight, start?: Policy, fast = false): RotationPlan {
  const all = fight.skills.map((s) => s.game);
  let policy = start ? { ...start, order: start.order.filter((g) => all.includes(g)) } : seedPolicy(fight);
  let result = fight.run(policy);
  const attempt = (next: Policy) => {
    const r = fight.run(next);
    if (r.total <= result.total * 1.00001) return false;
    policy = next;
    result = r;
    return true;
  };
  for (let round = 0; round < (fast ? 2 : 6); round++) {
    let better = false;
    for (const hold of HOLDS) if (hold !== policy.hold) better = attempt({ ...policy, hold }) || better;
    for (const game of all) {
      const rest = policy.order.filter((g) => g !== game);
      const at = policy.order.indexOf(game);
      if (at >= 0) better = attempt({ ...policy, order: rest }) || better;
      for (let i = 0; i <= rest.length; i++) {
        if (i === at || (fast && at >= 0 && Math.abs(i - at) > 2)) continue;
        better = attempt({ ...policy, order: [...rest.slice(0, i), game, ...rest.slice(i)] }) || better;
      }
    }
    if (!better) break;
  }
  return { policy, result };
}

// ---------- Прокачка ----------

/** Очки навыков на уровне персонажа сверх первых уровней навыков (на 34 уровне — 23) */
export const skillPointsAt = (level: number) => Math.floor(level / 2) + Math.floor(level / 10) + 3;
/** Сколько очков сборка уже потратила на навыки модели */
export const spentPoints = (levels: SkillLevels) => Object.values(levels).reduce((s, l) => s + l - 1, 0);
/** Пока в базовые навыки не вложено столько, экспертные недоступны */
const BASE_POINTS = 10;

export interface PointsOptions {
  points: number;
  /** Навыки, уровень которых не трогать (id навыков игры) */
  locked: number[];
}

/** Можно ли так распределить очки */
function legal(levels: SkillLevels, points: number): boolean {
  let expert = 0;
  for (const [g, l] of Object.entries(levels)) if (SKILL_ARGS[Number(g)]?.expert) expert += l - 1;
  return spentPoints(levels) <= points && expert <= Math.max(0, points - BASE_POINTS);
}

export interface PointsPlan extends RotationPlan {
  levels: SkillLevels;
}

/**
 * Лучшая прокачка при данной экипировке: очки переходят от навыка к навыку по одному или по несколько, пока урон
 * растёт. Если сборка сама нарушает правила очков, её уровни — только отправная точка.
 */
export function bestPoints(
  state: CalcState, levels: SkillLevels, lines: ParamLine[], idx: EquipmentIndex | null, options: FightOptions, points: PointsOptions, start?: Policy,
): PointsPlan {
  const skills = rotationSkills(state.classId);
  const free = skills.map((s) => s.game).filter((g) => !points.locked.includes(g));
  const memo = new Map<string, PointsPlan>();
  const evaluate = (l: SkillLevels, policy?: Policy): PointsPlan => {
    const key = skills.map((s) => l[s.game]).join("");
    let r = memo.get(key);
    if (!r) {
      const next: CalcState = { ...state };
      applyLevels(next, l);
      r = { levels: l, ...bestRotation(new Fight(next, l, lines, idx, options), policy, !!policy) };
      memo.set(key, r);
    }
    return r;
  };
  const climb = (from: SkillLevels, policy?: Policy): PointsPlan => {
    let best = evaluate(from, policy);
    for (let round = 0; round < 12; round++) {
      const current = best;
      for (const up of free) {
        const max = SKILL_ARGS[up]!.levels;
        for (let gain = 1; current.levels[up]! + gain <= max; gain++) {
          const raised = { ...current.levels, [up]: current.levels[up]! + gain };
          if (legal(raised, points.points)) {
            const r = evaluate(raised, current.policy);
            if (r.result.total > best.result.total) best = r;
            continue;
          }
          for (const down of free) {
            if (down === up) continue;
            const cut = Math.min(current.levels[down]! - 1, gain);
            if (cut <= 0) continue;
            const moved = { ...raised, [down]: current.levels[down]! - cut };
            if (!legal(moved, points.points)) continue;
            const r = evaluate(moved, current.policy);
            if (r.result.total > best.result.total) best = r;
          }
        }
      }
      if (best.result.total <= current.result.total * 1.0002) break;
    }
    return best;
  };
  const source = evaluate(levels, start);
  let best = legal(levels, points.points) ? climb(levels, source.policy) : null;
  // Второй старт — с нуля: из прокачки, где очки уже разложены, одиночные переносы не всегда выводят
  const empty = Object.fromEntries(skills.map((s) => [s.game, points.locked.includes(s.game) ? levels[s.game]! : 1]));
  if (legal(empty, points.points)) {
    const fresh = climb(empty, source.policy);
    if (!best || fresh.result.total > best.result.total) best = fresh;
  }
  if (!best) return source;
  const nextState: CalcState = { ...state };
  applyLevels(nextState, best.levels);
  return { levels: best.levels, ...bestRotation(new Fight(nextState, best.levels, lines, idx, options), best.policy) };
}
