import type { ByLevel, DamageType } from "../types";
import { by } from "./classes/_by";

/**
 * Дебаффы на цели, которые меняют входящий по ней урон, — всех классов: числа из архива игры (skills.csd, %N по
 * уровням; сверка — archive.test.ts). Свои дебаффы класса с повышением урона, у которых есть навык калькулятора
 * (Skill.debuffDamageTakenByLevel), включаются в «Дебаффы на цели» (state.targetDebuffs), остальные и чужие —
 * в «Дебаффы группы» (state.groupDebuffs).
 *
 * Как складываются несколько дебаффов, записями не проверено: проценты складываются (как у старого сайта).
 */
export interface TargetDebuff {
  /** id навыка калькулятора, если он есть, иначе "debuff_<id игры>" */
  id: string;
  gameId: number;
  classId: string;
  union: "sentinels" | "legion";
  name: string;
  /** Входящий урон по цели, +% */
  damageTaken?: ByLevel;
  /** Защита цели (число, а не проценты) меньше на % */
  defence?: ByLevel;
  /** Только эта защита (нет — физическая и магическая) */
  defenceType?: DamageType;
  /** Только по монстрам */
  pveOnly?: true;
  /** Получаемый целью критический урон, +% */
  critTaken?: ByLevel;
}

export const WS_TARGET_DEBUFFS: TargetDebuff[] = [
  { id: "paladin_harad_banner", gameId: 103, classId: "paladin", union: "sentinels", name: "Знамя Харада", damageTaken: by([10, 15, 20, 25]) },
  { id: "debuff_85", gameId: 85, classId: "paladin", union: "sentinels", name: "Иллюминация", critTaken: by([8, 12, 16, 20]), pveOnly: true },
  { id: "priest_mystical_mark", gameId: 163, classId: "priest", union: "sentinels", name: "Мистическая метка", damageTaken: by([12, 14, 17, 20]) },
  { id: "priest_word_of_power", gameId: 66, classId: "priest", union: "sentinels", name: "Слово силы", defence: by([25, 28, 31, 35, 40]), pveOnly: true },
  { id: "mage_raging_flame", gameId: 165, classId: "mage", union: "sentinels", name: "Яростное пламя", damageTaken: by([15, 20, 25, 30]) },
  { id: "debuff_225", gameId: 225, classId: "seeker", union: "sentinels", name: "Притяжение", damageTaken: by([8, 10, 12, 15]) },
  { id: "debuff_243", gameId: 243, classId: "warden", union: "sentinels", name: "Подмена", damageTaken: by([8, 10, 13, 16]) },

  { id: "chieftain_plague_curse", gameId: 611, classId: "chieftain", union: "legion", name: "Чумное проклятье", damageTaken: by([10, 15, 20, 25]) },
  { id: "debuff_50", gameId: 50, classId: "death_knight", union: "legion", name: "Нити тьмы", damageTaken: by([7, 9, 11, 13, 16]) },
  { id: "death_knight_knight_curse", gameId: 580, classId: "death_knight", union: "legion", name: "Проклятие рыцаря", damageTaken: by([10, 15, 20, 25]) },
  { id: "necromancer_infection", gameId: 108, classId: "necromancer", union: "legion", name: "Заражение", damageTaken: by([12, 14, 16, 20]) },
  { id: "debuff_130", gameId: 130, classId: "warlock", union: "legion", name: "Гримуар", damageTaken: by([7, 9, 12, 15]), defence: by([10, 20, 30, 40]) },
  { id: "debuff_576", gameId: 576, classId: "warlock", union: "legion", name: "Зона слабости", defence: by([20, 30, 40, 50]), defenceType: "magic" },
  { id: "debuff_195", gameId: 195, classId: "charmer", union: "legion", name: "Слабость", defence: by([15, 25, 35, 45, 55]) },
];
