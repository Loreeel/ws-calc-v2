import type { Talent } from "../types";
import { WS_SHARED_MINOR_TALENTS } from "./classes/_shared-minor-talents";
import { WS_PALADIN_TALENTS } from "./classes/paladin/talents";
import { WS_MAGE_TALENTS } from "./classes/mage/talents";
import { WS_PRIEST_TALENTS } from "./classes/priest/talents";
import { WS_SEEKER_TALENTS } from "./classes/seeker/talents";
import { WS_TEMPLAR_TALENTS } from "./classes/templar/talents";
import { WS_BLADE_DANCER_TALENTS } from "./classes/blade_dancer/talents";
import { WS_RANGER_TALENTS } from "./classes/ranger/talents";
import { WS_DRUID_TALENTS } from "./classes/druid/talents";
import { WS_WARDEN_TALENTS } from "./classes/warden/talents";
import { WS_BEASTMASTER_TALENTS } from "./classes/beastmaster/talents";
import { WS_BARBARIAN_TALENTS } from "./classes/barbarian/talents";
import { WS_ROGUE_TALENTS } from "./classes/rogue/talents";
import { WS_SHAMAN_TALENTS } from "./classes/shaman/talents";
import { WS_HUNTER_TALENTS } from "./classes/hunter/talents";
import { WS_CHIEFTAIN_TALENTS } from "./classes/chieftain/talents";
import { WS_NECROMANCER_TALENTS } from "./classes/necromancer/talents";
import { WS_WARLOCK_TALENTS } from "./classes/warlock/talents";
import { WS_DEATH_KNIGHT_TALENTS } from "./classes/death_knight/talents";
import { WS_CHARMER_TALENTS } from "./classes/charmer/talents";
import { WS_REAPER_TALENTS } from "./classes/reaper/talents";

/*
 * Таланты в Warspear Online НЕ являются единым деревом на класс — каждая ветка
 * привязана к конкретному скиллу (напр. ветка "Pyromancy" у Мага модифицирует Frostbolt).
 * Открываются за отдельный ресурс Knowledge + золото, а не за обычные очки скиллов.
 *
 * Сами массивы талантов вынесены в data/classes/<id>/talents.js (см. index.html —
 * они должны подключаться раньше этого файла). Здесь только сборка WS_TALENTS.
 * Классы без отдельного файла получают пустой массив по умолчанию.
 *
 * К каждому классу дополнительно подмешиваются WS_SHARED_MINOR_TALENTS (малые таланты,
 * общие для всех классов, category "minor" — вкладка "Дополнительные").
 *
 * Схема effect.type:
 *  - "statPercent"             — множитель к стату персонажа: statValue *= 1 + (valuePerLevel*level)/100
 *  - "bothPowerPercent"        — % бонус ОДНОВРЕМЕННО к Physical Power и Magic Power
 *                                (в отличие от statPercent, который бьёт по одному стату)
 *  - "skillDamagePercent"      — бонус % к урону конкретных навыков (effect.skills — список id навыков)
 *  - "skillCritDamagePercent"  — бонус % к КРИТ. УРОНУ (не шансу крита) конкретных навыков,
 *                                напр. "Пироманьяк". Участвует в getCritDamageMultiplier(state, skillId)
 *                                — множитель крита теперь считается ОТДЕЛЬНО для каждого
 *                                навыка (см. js/ui-results.js).
 *  - "allSkillsDamagePercent"  — бонус % к урону ВСЕХ навыков персонажа
 *  - "missingHpStackStatPercent" — бонус % к стату персонажа за каждый "стак" недостающего
 *                                HP (effect.stackHpStep — % HP на 1 стак). Значение "% потерянного
 *                                HP" вводится отдельно на вкладке "Таланты" (state.talentInputs).
 *  - "debuffEffectPercent"     — бонус % к эффекту дебафа НА ЦЕЛИ, накладываемого навыком
 *                                (НЕ к урону/множителю самого навыка). Участвует в
 *                                getTargetDebuffDamageBonusPercent, если дебафф ЭТОГО
 *                                навыка выбран/активен в панели "Цель" (state.targetDebuffs,
 *                                см. skill.debuffDamageTakenByLevel в data/classes/<id>/skills.js).
 *  - "healBasedDamagePercent"  — наносит урон, равный effect.percentOfHeal % от вылеченного
 *                                HP, не больше effect.capPercentMaxHp % от макс. HP персонажа
 *                                за срабатывание (напр. Страж, 3 ветка). Модель лечения/HP
 *                                ещё не реализована — эффект хранится, но пока не участвует
 *                                в расчёте.
 *
 * level — сколько раз применён талант (1 для обычных, до maxLevel для стакающихся).
 * category — "main" (по умолчанию) или "minor" (под-вкладка "Дополнительные").
 *
 * exclusiveGroup + branch: таланты с одинаковым exclusiveGroup, но РАЗНЫМ branch,
 * взаимоисключающие — выбор таланта одной ветки автоматически снимает выбранные
 * таланты другой ветки той же группы (напр. Пиромантия / Тайная магия / Геомантия у Мага,
 * Двуручное оружие / Кинжалы у Ожесточения Искателя). Таланты одной ветки друг друга не исключают.
 *
 * forcesMissingHpFor + forcedMissingHpValue: талант без своего эффекта, который вместо
 * этого принудительно фиксирует missingHp-ввод ДРУГОГО таланта (напр. "Одурманивающая боль"
 * у Искателя фиксирует ввод "Внутренней ярости" на 70%).
 */

/**
 * Доспехи класса: 0 ткань, 1 кожа, 2 латы — из архива игры (classes.csd, public/game-data/equipment.json «classes»).
 * Навыки серий доспехов (Talent.armor) достаются только классам, которые носят этот доспех.
 */
export const CLASS_ARMOR: Record<string, number[]> = {
  paladin: [1, 2], priest: [0], mage: [0], barbarian: [1, 2], rogue: [1], shaman: [0], blade_dancer: [1, 2],
  ranger: [1], druid: [0], death_knight: [1, 2], necromancer: [0], warlock: [0], seeker: [1], hunter: [1],
  warden: [1, 2], charmer: [0, 2], templar: [0, 2], chieftain: [0, 1], beastmaster: [0, 1], reaper: [1, 2],
};

export function WS_CLASS_TALENTS(classId: string, specific?: Talent[]): Talent[] {
  const armor = CLASS_ARMOR[classId] ?? [0, 1, 2];
  return (specific || []).concat(WS_SHARED_MINOR_TALENTS.filter(
    (t) => (t.armor == null || armor.includes(t.armor)) && (!t.classes || t.classes.includes(classId)),
  ));
}

export const WS_TALENTS: Record<string, Talent[]> = {
  paladin: WS_CLASS_TALENTS("paladin", WS_PALADIN_TALENTS),
  mage: WS_CLASS_TALENTS("mage", WS_MAGE_TALENTS),
  priest: WS_CLASS_TALENTS("priest", WS_PRIEST_TALENTS),
  seeker: WS_CLASS_TALENTS("seeker", WS_SEEKER_TALENTS),
  templar: WS_CLASS_TALENTS("templar", WS_TEMPLAR_TALENTS),
  blade_dancer: WS_CLASS_TALENTS("blade_dancer", WS_BLADE_DANCER_TALENTS),
  ranger: WS_CLASS_TALENTS("ranger", WS_RANGER_TALENTS),
  druid: WS_CLASS_TALENTS("druid", WS_DRUID_TALENTS),
  warden: WS_CLASS_TALENTS("warden", WS_WARDEN_TALENTS),
  beastmaster: WS_CLASS_TALENTS("beastmaster", WS_BEASTMASTER_TALENTS),
  barbarian: WS_CLASS_TALENTS("barbarian", WS_BARBARIAN_TALENTS),
  rogue: WS_CLASS_TALENTS("rogue", WS_ROGUE_TALENTS),
  shaman: WS_CLASS_TALENTS("shaman", WS_SHAMAN_TALENTS),
  hunter: WS_CLASS_TALENTS("hunter", WS_HUNTER_TALENTS),
  chieftain: WS_CLASS_TALENTS("chieftain", WS_CHIEFTAIN_TALENTS),
  necromancer: WS_CLASS_TALENTS("necromancer", WS_NECROMANCER_TALENTS),
  warlock: WS_CLASS_TALENTS("warlock", WS_WARLOCK_TALENTS),
  death_knight: WS_CLASS_TALENTS("death_knight", WS_DEATH_KNIGHT_TALENTS),
  charmer: WS_CLASS_TALENTS("charmer", WS_CHARMER_TALENTS),
  reaper: WS_CLASS_TALENTS("reaper", WS_REAPER_TALENTS)
};
