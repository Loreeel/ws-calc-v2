import type { Talent } from "../../../types";
import { by } from "../_by";

/* Эффекты и ключевые таланты Заклинателя: числа — навыки skills.csd и ранги узлов дерева (trees.json). */
export const WS_CHARMER_TALENTS: Talent[] = [
  {
    id: "charmer_otherworld_blessing", name: "Потустороннее благословение", category: "skills", maxLevel: 4,
    description: "Эффект на 15 / 20 / 25 / 30 сек. (232): сила критического урона и критического лечения +13 / 16 / 20 / 25%.",
    effect: { type: "allSkillsCritDamagePercent", valueByLevel: by([13, 16, 20, 25]), toggle: "Эффект на персонаже" },
  },
  {
    id: "charmer_dark_eye", name: "Око тьмы", category: "skills", maxLevel: 4,
    description: "Эффект на 24 / 26 / 28 / 30 сек. (235): точность +7 / 10 / 13 / 18%.",
    effect: { type: "statPercent", stat: "accuracy", valueByLevel: by([7, 10, 13, 18]), toggle: "Эффект на персонаже" },
  },
  {
    id: "charmer_summoner_mastery", name: "Мастерство призывателя", category: "skills", maxLevel: 4,
    description: "Следующие 2 / 2 / 3 / 3 автоатаки монстров «Вызова» сильнее на 20 / 30 / 40 / 50% (568).",
    effect: { type: "skillDamagePercent", skills: ["charmer_call"], valueByLevel: by([20, 30, 40, 50]), toggle: "Эффект на монстрах" },
  },
  {
    id: "charmer_face_of_death", name: "Лик смерти", category: "talents_main", maxLevel: 1,
    description: "«Слабость» дополнительно увеличивает получаемый целью критический урон на 12%.",
    effect: { type: "allSkillsCritDamagePercent", valueByLevel: by([12]), toggle: "«Слабость» на цели" },
  },
  {
    id: "charmer_dark_embrace", name: "Объятия тьмы", category: "talents_main", maxLevel: 1,
    description: "«Потусторонний огонь» бьёт один раз, но на 100% сильнее.",
    effect: { type: "skillDamagePercent", skills: ["charmer_otherworld_fire"], valueByLevel: by([100]) },
  },
  {
    id: "charmer_pack_power", name: "Сила стаи", category: "talents_main", maxLevel: 1,
    description: "Каждый монстр «Вызова» увеличивает физическую силу остальных на 3%.",
    effect: { type: "skillDamagePercent", skills: ["charmer_call"], valueByLevel: by([3]), maxStacks: 2, stackLabel: "Других монстров" },
  },
];
