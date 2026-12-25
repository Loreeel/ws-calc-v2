/*
 * Прибавки к лечению и щитам от отмеченных узлов деревьев (state.treePicks; деревья есть только у сайта):
 *   «<Навык> +» — «прирост силы навыка от … урона / силу навыка от … силы на %1» → пункты к % от силы,
 *                 «силу лечения / эффекта от навыка на %1» → % к лечению или щиту навыка;
 *   «Сила исцеления» и подобные — «силу лечения от навыков персонажа на %1» → сила лечения всех навыков,
 *   «Критическое исцеление» — «силу критического лечения от навыков персонажа на %1».
 * Узел без чисел ранга (не приходили в записях персонажей) не учитывается и попадает в unknown.
 */
import type { CalcState, SupportExtras, SupportSkill } from "@wscalc/calc";
import { getGameData, type GameNode } from "@/data/game";

const SCALING = /^Увеличивает (?:прирост силы навыка от (?:магического|физического) урона|силу навыка от (?:магической|физической) силы) персонажа на %1\.?$/;
const EFFECT = /^Увеличивает силу (?:(?:моментального |базового |дополнительного )?лечения(?: и восстановления энергии)?(?: персонажа)? от навыка|эффекта от навыка) на %1\.?$/;
const HEAL_POWER = /^Увеличивает силу лечения от навыков персонажа на %1\.?$/;
const CRIT_HEAL = /^Увеличивает силу критического лечения(?: от навыков)? персонажа на %1\.?$/;

/** Значение %1 узла на ранге (в процентах) или null, если чисел нет */
function firstValue(node: GameNode, rank: number): number | null {
  const ranks = node.values?.ranks;
  const raw = ranks?.[Math.min(Math.max(rank, 1), ranks.length) - 1]?.[0];
  if (raw == null || (node.forum && !raw)) return null;
  return node.values!.percent[0] ? raw / 100 : raw / 10000;
}

export function supportExtras(state: CalcState, skill: SupportSkill): SupportExtras {
  const out: Required<Pick<SupportExtras, "scaling" | "effect" | "critHeal" | "healPower" | "unknown">> = {
    scaling: 0,
    effect: 0,
    critHeal: 0,
    healPower: 0,
    unknown: [],
  };
  const data = getGameData(state.classId);
  if (!data) return out;
  for (const [key, rank] of Object.entries(state.treePicks ?? {})) {
    if (!(rank > 0)) continue;
    const [treeId, nodeId] = key.split(":").map(Number);
    const node = data.trees.find((t) => t.id === treeId)?.nodes.find((n) => n.id === nodeId);
    if (!node) continue;
    const desc = node.description.replace(/\s+/g, " ").trim();
    const own = node.name === `${skill.name} +`;
    const field = own && SCALING.test(desc) ? "scaling" : own && EFFECT.test(desc) ? "effect" : HEAL_POWER.test(desc) ? "healPower" : CRIT_HEAL.test(desc) ? "critHeal" : null;
    if (!field) continue;
    // Сила лечения и крит. лечения к щитам не относятся
    if ((field === "healPower" || field === "critHeal") && !skill.parts.some((p) => p.kind === "heal")) continue;
    const v = firstValue(node, rank);
    if (v == null) out.unknown.push(`${node.name} (${rank} ранг)`);
    else out[field] += v;
  }
  return out;
}
