import type { Talent } from "../../../types";
import { by } from "../_by";

/* Эффекты и ключевые таланты Шамана: числа — навыки skills.csd и ранги узлов дерева (trees.json). */
export const WS_SHAMAN_TALENTS: Talent[] = [
  {
    id: "shaman_tribe_ritual", name: "Ритуал племени", category: "skills", maxLevel: 4,
    description: "Эффект на 14 / 18 / 22 / 26 сек. (140): сила критического урона +10 / 15 / 20 / 30%, скорость атаки +5 / 8 / 12 / 14%.",
    effect: { type: "allSkillsCritDamagePercent", valueByLevel: by([10, 15, 20, 30]), toggle: "Эффект на персонаже" },
    extraEffects: [{ type: "statPercent", stat: "attackSpeed", valueByLevel: by([5, 8, 12, 14]) }],
  },
  {
    id: "shaman_static_discharge", name: "Статический разряд", category: "talents_main", maxLevel: 1,
    description: "Урон «Щита молний» +20%, шанс его срабатывания +15%.",
    effect: { type: "skillDamagePercent", skills: ["shaman_lightning_shield"], valueByLevel: by([20]) },
  },
  {
    id: "shaman_heavens_fury", name: "Ярость небес", category: "talents_main", maxLevel: 1,
    description: "Физическая и магическая сила группы +0.5% за каждые 30% «Перезарядки навыков» персонажа и членов группы.",
    effect: { type: "bothPowerPercent", valueByLevel: by([0.5]), maxStacks: 20, defaultStacks: 1, stackLabel: "По 30% перезарядки (вся группа)" },
  },
  {
    id: "shaman_healers_wrath", name: "Гнев знахарей", category: "talents_main", maxLevel: 1,
    description: "После 3 мгновенных ударов за 12 сек. весь урон по цели +8% на 12 сек.",
    effect: { type: "finalSkillDamagePercent", valueByLevel: by([8]), toggle: "Эффект на цели" },
  },
];
