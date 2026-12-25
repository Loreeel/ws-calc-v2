/*
 * Прибавки к навыкам урона от отмеченных узлов «Навык +» без привязки к талантам калькулятора (state.treePicks):
 * итог пишется в state.derivedSkills (@wscalc/calc), его читают формулы. Смысл узла берётся из описания игры:
 *   «силу навыка от физической силы персонажа на %1» — пункты к % от силы (у навыка с двумя силами — к своей);
 *   «периодического урона», «мгновенного урона», «эффекта "Горение"», «по дополнительным целям» — к части урона;
 *   «силу эффекта от навыка, увеличивающего …» — пункты к эффекту пассивного навыка или дебаффа на цели.
 * Лечение и щиты — features/support/extras.ts. Узел без чисел ранга в расчёт не идёт и попадает в unknown.
 */
import {
  TALENT_GAME_SKILL_IDS,
  treeNodeParamLines,
  WS_CLASSES,
  WS_TALENTS,
  WS_TARGET_DEBUFFS,
  type CalcState,
  type DamageType,
  type DerivedSkillBonus,
} from "@wscalc/calc";
import { getGameData, type GameNode } from "@/data/game";

type Scaling = Omit<NonNullable<DerivedSkillBonus["scaling"]>[number], "value"> & { n: number };
interface NodeMeaning {
  scaling: Scaling[];
  /** perWeapon — за каждое из двух одноручных оружий: прибавка удваивается */
  effects: { effect: string; n: number; perWeapon?: true }[];
}

const POWER = (word: string): DamageType => (word.startsWith("маг") ? "magic" : "physical");

/** Параметры, к которым «Навык +» прибавляет пункты: текст описания → имя эффекта (DerivedSkillBonus.effects) */
const EFFECTS: [RegExp, string[]][] = [
  [/параметр "Пробивная способность"/, ["penetrationPower"]],
  [/параметр "Скорость атаки"/, ["attackSpeed"]],
  [/параметр "Точность"/, ["accuracy"]],
  [/"Сила критического урона"|критический урон персонажа/, ["critDamagePower"]],
  [/физическую и магическую силу (?:персонажа|у персонажа)/, ["physPower", "magicPower"]],
  [/физическую силу(?: персонажа| у персонажа)/, ["physPower"]],
  [/магическую силу(?: персонажа| у персонажа)/, ["magicPower"]],
  [/входящий урон по противнику|отрицательного эффекта от навыка/, ["damageTaken"]],
  [/уменьшающего физическую и магическую защиту противника/, ["defence"]],
  [/урон от атак монстров|бонус к урону от навыка/, ["damage"]],
];

/** Что даёт узел «Навык +» навыку урона или его эффекту; null — на урон не влияет */
export function skillPlusMeaning(description: string): NodeMeaning | null {
  const d = description.replace(/\s+/g, " ").trim();
  const out: NodeMeaning = { scaling: [], effects: [] };

  const part: Pick<Scaling, "part" | "delivery"> = /по дополнительным целям|эффекта "Горение"/.test(d)
    ? { part: "secondary" }
    : /по основной цели/.test(d)
      ? { part: "primary" }
      : {};
  // «… от физической силы персонажа на %1 и магической силы персонажа на %2», у каждого слагаемого может быть свой тип урона
  if (/(?:прирост силы|силу) (?:(?:мгновенного|периодического) урона |урона )?навыка от|эффекта "Горение"(?: от навыка)? от|силу призванных навыком монстров/.test(d) && !/здоровья/.test(d)) {
    const both = /от физической и магической силы персонажа на %(\d)/.exec(d);
    if (both) return { scaling: [{ n: +both[1]!, ...part }], effects: [] };
    let delivery: Scaling["delivery"];
    for (const m of d.matchAll(/(мгновенного урона|периодического урона)|(физического|физической|магического|магической) (?:урона|силы) персонажа,? на (цель с отрицательным эффектом "Кровотечение" на )?%(\d)/g)) {
      if (m[1]) {
        delivery = m[1].startsWith("мгн") ? "instant" : "periodic";
        continue;
      }
      out.scaling.push({
        n: +m[4]!,
        power: POWER(m[2]!),
        ...(m[3] ? { part: "conditional" as const } : { ...part, ...(delivery ? { delivery } : {}) }),
      });
    }
    return out.scaling.length ? out : null;
  }

  if (/^Увеличивает (?:силу|бонус)/.test(d) && !/силу лечени|лечебных|время действия|монстра Луна|входящий урон по персонажу|" у противник/.test(d)) {
    if (/^Увеличивает силу (?:положительного )?эффекта от навыка на %1\.?$/.test(d)) return { scaling: [], effects: [{ effect: "*", n: 1 }] };
    // «силу эффекта от навыка, увеличивающего A, на %1 и силу эффекта…, увеличивающего B, на %2»
    let from = 0;
    for (const m of d.matchAll(/на %(\d)/g)) {
      const text = d.slice(from, m.index);
      from = m.index + m[0].length;
      for (const [re, names] of EFFECTS) {
        if (re.test(text)) {
          const perWeapon = /за каждый экипированный одноручный меч и/.test(text) ? { perWeapon: true as const } : {};
          for (const effect of names) out.effects.push({ effect, n: +m[1]!, ...perWeapon });
          break;
        }
      }
    }
  }
  return out.effects.length ? out : null;
}

/** %n узла на ранге в процентах; null — чисел нет */
function valueAt(node: GameNode, rank: number, n: number): number | null {
  const ranks = node.values?.ranks;
  const raw = ranks?.[Math.min(Math.max(rank, 1), ranks.length) - 1]?.[n - 1];
  if (raw == null || (node.forum && !raw)) return null;
  return node.values!.percent[n - 1] ? raw / 100 : raw / 10000;
}

const norm = (s: string) => s.toLowerCase().replace(/ё/g, "е").trim();

/** Навыки, пассивные навыки и дебаффы калькулятора, к которым относится «Навык +» */
export function skillPlusTargets(classId: string, nodeName: string): { skills: string[]; effects: string[] } {
  const base = norm(nodeName.replace(/ \+$/, ""));
  const skills = (WS_CLASSES.find((c) => c.id === classId)?.skills ?? []).filter((s) => norm(s.name) === base).map((s) => s.id);
  const talents = (WS_TALENTS[classId] ?? []).filter((t) => TALENT_GAME_SKILL_IDS[t.id] != null && norm(t.name).split(":")[0] === base).map((t) => t.id);
  const debuffs = WS_TARGET_DEBUFFS.filter((d) => d.classId === classId && norm(d.name) === base).map((d) => d.id);
  return { skills, effects: [...new Set([...skills, ...talents, ...debuffs])] };
}

/** Узел без привязки, который калькулятор прибавляет сам: к параметрам персонажа или к навыку урона */
export function isAutoNode(classId: string, node: GameNode): boolean {
  if (treeNodeParamLines(node.description, node.values, 1, node.name).lines.length) return true;
  const meaning = / \+$/.test(node.name) ? skillPlusMeaning(node.description) : null;
  if (!meaning || !node.values) return false;
  const to = skillPlusTargets(classId, node.name);
  return (meaning.scaling.length ? to.skills : to.effects).length > 0;
}

export interface SkillPlusResult {
  skills: Record<string, DerivedSkillBonus>;
  /** Узлы, которые относятся к навыкам калькулятора, но без чисел ранга */
  unknown: string[];
  /** Узлы, которые вошли в расчёт: "<treeId>:<talentId>" */
  used: string[];
}

export function skillPlusBonuses(state: CalcState): SkillPlusResult {
  const out: SkillPlusResult = { skills: {}, unknown: [], used: [] };
  const data = getGameData(state.classId);
  if (!data) return out;
  for (const [key, rank] of Object.entries(state.treePicks ?? {})) {
    if (!(rank > 0) || data.binding.talents[key]) continue;
    const [treeId, nodeId] = key.split(":").map(Number);
    const node = data.trees.find((t) => t.id === treeId)?.nodes.find((n) => n.id === nodeId);
    if (!node || !/ \+$/.test(node.name)) continue;
    const meaning = skillPlusMeaning(node.description);
    if (!meaning) continue;
    const to = skillPlusTargets(state.classId!, node.name);
    const ids = meaning.scaling.length ? to.skills : to.effects;
    if (!ids.length) continue;
    const values = [...meaning.scaling, ...meaning.effects].map((x) => valueAt(node, rank, x.n));
    if (values.some((v) => v == null)) {
      out.unknown.push(`${node.name} (${rank} ранг)`);
      continue;
    }
    out.used.push(key);
    for (const id of ids) {
      const bonus = (out.skills[id] ??= {});
      for (const { n, ...rest } of meaning.scaling) (bonus.scaling ??= []).push({ value: valueAt(node, rank, n)!, ...rest });
      for (const { n, effect, perWeapon } of meaning.effects) (bonus.effects ??= []).push({ value: valueAt(node, rank, n)! * (perWeapon ? 2 : 1), effect });
    }
  }
  return out;
}

/** Записать прибавки в состояние; true — изменились */
export function setDerivedSkills(state: CalcState, skills: Record<string, DerivedSkillBonus>): boolean {
  if (JSON.stringify(state.derivedSkills ?? {}) === JSON.stringify(skills)) return false;
  if (Object.keys(skills).length) state.derivedSkills = skills;
  else delete state.derivedSkills;
  return true;
}
