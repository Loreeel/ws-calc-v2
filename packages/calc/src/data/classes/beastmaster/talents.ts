import type { Talent } from "../../../types";

/*
 * Таланты Ловчего. Схема effect.type — см. комментарий в data/talents.js.
 */

export const WS_BEASTMASTER_TALENTS: Talent[] = [
  {
    id: "beastmaster_moonlight_plus_forest_inspiration",
    name: "Воодушевление леса: Лунный свет +",
    category: "talents_minor",
    maxLevel: 3,
    description: "Увеличивает множитель от % ДД у «Лунного света» на 3% / 6% / 9% (по уровням 1-3).",
    effect: { type: "skillPowerScalingBonus", skills: ["beastmaster_moonlight"], baseValue: 3, valuePerLevel: 3 }
  },
  {
    id: "beastmaster_lotus_majesty",
    name: "Воодушевление леса: Величие лотоса",
    category: "talents_main",
    maxLevel: 1,
    description: "Пока активно «Пробуждение зверя», эффект «Лесная аура» действует ОДНОВРЕМЕННО на персонажа и на питомца Луну. Версия на питомце наносит урон навыка, уменьшенный на 20% относительно версии персонажа.",
    note: "Вторая «Аура леса» (на персонаже) не считается отдельно — урон навыка см. «Аура леса».",
    effect: null
  },
  {
    id: "beastmaster_double_concentration",
    name: "Двойная концентрация",
    category: "skills",
    maxLevel: 4,
    description: "Эффект на 25 сек. (784): каждая автоатака Луны — «Чувство зверя», сила крит. урона +2 / 3 / 4 / 6% за эффект, до 4 эффектов (8 / 12 / 16 / 24%).",
    effect: { type: "allSkillsCritDamagePercent", valueByLevel: { 1: 2, 2: 3, 3: 4, 4: 6 }, maxStacks: 4, stackLabel: "Эффектов «Чувство зверя»" }
  }
];
