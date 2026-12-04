import type { Talent } from "../../types";

/*
 * Малые таланты, общие для ВСЕХ классов. Подключаются в data/talents.js к списку
 * каждого класса.
 *
 * category: "skills" (вкладка "Навыки"), "talents_main" (Таланты -> Основные),
 * "talents_minor" (Таланты -> Малые), "ship_graveyard" (Кладбище Кораблей),
 * "golden_sands" (Золотые пески).
 *
 * effect.type "bothPowerPercent" — увеличивает И Physical Power, И Magic Power
 * одновременно (в отличие от "statPercent", который бьёт по одному конкретному стату).
 */

export const WS_SHARED_MINOR_TALENTS: Talent[] = [
  {
    id: "power_attack_rank1",
    name: "Силовая атака: 1 ранг",
    category: "talents_minor",
    maxLevel: 4,
    description: "Увеличивает физическую и магическую силу персонажа на 0.25% / 0.5% / 0.75% / 1% (по уровням 1-4).",
    effect: { type: "bothPowerPercent", valuePerLevel: 0.25 }
  },
  {
    id: "power_attack_rank2",
    name: "Силовая атака: 2 ранг",
    category: "talents_minor",
    maxLevel: 4,
    description: "Увеличивает физическую и магическую силу персонажа на 0.5% / 0.75% / 1% / 1.25% (по уровням 1-4).",
    effect: { type: "bothPowerPercent", baseValue: 0.5, valuePerLevel: 0.25 }
  },
  {
    id: "power_attack_rank3",
    name: "Силовая атака: 3 ранг",
    category: "talents_minor",
    maxLevel: 3,
    description: "Увеличивает физическую и магическую силу персонажа на 0.75% / 1% / 1.25% (по уровням 1-3).",
    effect: { type: "bothPowerPercent", baseValue: 0.75, valuePerLevel: 0.25 }
  },
  {
    id: "power_attack_rank4",
    name: "Силовая атака: 4 ранг",
    category: "talents_minor",
    maxLevel: 3,
    description: "Увеличивает физическую и магическую силу персонажа на 0.75% / 1% / 1.25% (по уровням 1-3).",
    effect: { type: "bothPowerPercent", baseValue: 0.75, valuePerLevel: 0.25 }
  },
  {
    id: "feral_fury_1",
    name: "Звериная ярость 1",
    category: "talents_minor",
    maxLevel: 3,
    description: "Увеличивает урон навыка по монстрам класса «Нормальный» на 1% / 2% / 3% (по уровням 1-3).",
    effect: { type: "targetTypeDamagePercent", targetTypes: ["regular"], valuePerLevel: 1 }
  },
  {
    id: "feral_fury_2",
    name: "Звериная ярость 2",
    category: "talents_minor",
    maxLevel: 3,
    description: "Увеличивает урон навыка по монстрам класса «Сильный» на 1% / 2% / 3% (по уровням 1-3).",
    effect: { type: "targetTypeDamagePercent", targetTypes: ["strong"], valuePerLevel: 1 }
  },
  {
    id: "feral_fury_3",
    name: "Звериная ярость 3",
    category: "talents_minor",
    maxLevel: 3,
    description: "Увеличивает урон навыка по монстрам класса «Элитный» на 1% / 2% / 3% (по уровням 1-3).",
    effect: { type: "targetTypeDamagePercent", targetTypes: ["elite"], valuePerLevel: 1 }
  },
  {
    id: "feral_fury_4",
    name: "Звериная ярость 4",
    category: "talents_minor",
    maxLevel: 3,
    description: "Увеличивает урон навыка по монстрам класса «Минибосс/Рейдбосс» на 1% / 2% / 3% (по уровням 1-3).",
    effect: { type: "targetTypeDamagePercent", targetTypes: ["boss"], valuePerLevel: 1 }
  },
  {
    id: "animal_rage_1",
    name: "Животный гнев 1",
    category: "talents_minor",
    maxLevel: 3,
    description: "Увеличивает критический урон навыков по монстрам класса «Нормальный» на 1% / 2% / 3% (по уровням 1-3).",
    effect: { type: "targetTypeCritDamagePercent", targetTypes: ["regular"], valuePerLevel: 1 }
  },
  {
    id: "animal_rage_2",
    name: "Животный гнев 2",
    category: "talents_minor",
    maxLevel: 3,
    description: "Увеличивает критический урон навыков по монстрам класса «Сильный» на 1% / 2% / 3% (по уровням 1-3).",
    effect: { type: "targetTypeCritDamagePercent", targetTypes: ["strong"], valuePerLevel: 1 }
  },
  {
    id: "animal_rage_3",
    name: "Животный гнев 3",
    category: "talents_minor",
    maxLevel: 3,
    description: "Увеличивает критический урон навыков по монстрам класса «Элитный» на 1% / 2% / 3% (по уровням 1-3).",
    effect: { type: "targetTypeCritDamagePercent", targetTypes: ["elite"], valuePerLevel: 1 }
  },
  {
    id: "animal_rage_4",
    name: "Животный гнев 4",
    category: "talents_minor",
    maxLevel: 3,
    description: "Увеличивает критический урон навыков по монстрам класса «Минибосс/Рейдбосс» на 1% / 2% / 3% (по уровням 1-3).",
    effect: { type: "targetTypeCritDamagePercent", targetTypes: ["boss"], valuePerLevel: 1 }
  },
  {
    id: "predator_frenzy_1",
    name: "Исступление хищника 1",
    category: "talents_minor",
    maxLevel: 3,
    description: "Увеличивает урон навыка по монстрам классов «Нормальный», «Сильный», «Элитный» на 1% / 1.5% / 2% (по уровням 1-3).",
    effect: { type: "targetTypeDamagePercent", targetTypes: ["regular", "strong", "elite"], baseValue: 1, valuePerLevel: 0.5 }
  },
  {
    id: "predator_frenzy_2",
    name: "Исступление хищника 2",
    category: "talents_minor",
    maxLevel: 3,
    description: "Увеличивает урон навыка по монстрам класса «Минибосс/Рейдбосс» на 1% / 1.5% / 2% (по уровням 1-3).",
    effect: { type: "targetTypeDamagePercent", targetTypes: ["boss"], baseValue: 1, valuePerLevel: 0.5 }
  },
  /*
   * Навыки серий доспехов (item_sets.csd, бонус 79 — навык; первый — за 2 предмета, второй — за полный комплект).
   * Ткань 32 ур. (сакрального знамения, незримых знаний): «Сокрушительная воля» (586) / «Насмешка судьбы» (478).
   * Кожа 32 ур. (искажения времени, фатального возмездия): «Необратимый гнев» (587) / «Смертельная иллюзия» (461).
   * Кожа 34 ур., катакомбы (неотвратимой судьбы, первородного гнева): «Закалённое оружие» (898) / «Гильотина» (901).
   * Латы и ткань 34 ур. — защита, контроль и ослабление противника, урона навыков не меняют (пока не заведены).
   * Числа — из skills.csd.
   */
  {
    id: "crushing_will_rank1",
    name: "Сокрушительная воля 1",
    category: "skills",
    armor: 0,
    maxLevel: 5,
    description: "Серия «сакрального знамения» / «незримых знаний» (ткань, 2 предмета): каждое применение навыка на 30 сек. — сила крит. урона +6% и «Критический удар» +4%, до 5 баффов (30%). Уровень — число баффов.",
    effect: { type: "allSkillsCritDamagePercent", valuePerLevel: 6 }
  },
  {
    id: "crushing_will_rank2",
    name: "Сокрушительная воля 2",
    category: "skills",
    armor: 0,
    maxLevel: 1,
    description: "Та же «Сокрушительная воля»: при крите — магическая сила +30% на 10 сек. (не чаще раза в 15 сек.).",
    effect: { type: "statPercent", stat: "magicPowerPercent", valuePerLevel: 30 }
  },
  {
    id: "leather_unyielding_rage",
    name: "Необратимый гнев",
    category: "skills",
    armor: 1,
    maxLevel: 1,
    description: "Серия «искажения времени» / «фатального возмездия» (кожа 32 ур., 2 предмета): каждая успешная автоатака — «Точность» и «Пробивная способность» +3% на 20 сек., до 5 баффов (15%); каждая пятая автоатака в бою — критическая.",
    note: "На урон навыков в калькуляторе не влияет: точности и пробивной способности в расчёте нет.",
    effect: null
  },
  {
    id: "leather_deadly_illusion",
    name: "Смертельная иллюзия",
    category: "skills",
    armor: 1,
    maxLevel: 1,
    description: "Та же серия, полный комплект: навык — три копии персонажа на 15 сек., наносят 30% его физического урона; копия от удара исчезает и возвращает атакующему 150% урона (не более 5000).",
    note: "Урон копий не рассчитывается.",
    effect: null
  },
  {
    id: "leather_tempered_weapon",
    name: "Закалённое оружие",
    category: "skills",
    armor: 1,
    maxLevel: 1,
    description: "Серия «неотвратимой судьбы» / «первородного гнева» (кожа 34 ур., катакомбы, 2 предмета): после убийства противника — физическая и магическая сила +15% на 15 сек. (не чаще раза в 30 сек.). Отметьте, чтобы учесть.",
    note: "Не учтено: при уроне на 25% здоровья противника — игнорирование его «Устойчивости» +1.5% и снижения урона от навыков +2% за повтор, до 9% и 12% (нет модели защиты цели). Срабатывает по противникам не ниже уровня персонажа − 3.",
    effect: { type: "bothPowerPercent", valuePerLevel: 15 }
  },
  {
    id: "leather_guillotine",
    name: "Гильотина",
    category: "skills",
    armor: 1,
    maxLevel: 1,
    description: "Та же серия, полный комплект: навык — урон 20% от недостающего здоровья цели (тип — по большей из сил персонажа); если у цели осталось меньше 12% здоровья — летальный урон. Не убил — порог +2% на 40 сек., до 6%. По монстрам урон не больше 400% суммы физической и магической силы.",
    note: "Урон зависит от здоровья цели — не рассчитывается.",
    effect: null
  },
  {
    id: "guild_of_mages_battle_phalanx_ranked",
    name: "Гильдия Магов: Боевая фаланга",
    category: "talents_main",
    maxLevel: 3,
    defaultLevel: 3,
    description: "Увеличивает физическую и магическую силу персонажа на 0.04% / 0.06% / 0.08% за каждого живого игрока на локации, максимум 2% / 3% / 4% (по рангам 1-3, дерево «Гильдия Магов — Альмахад»).",
    effect: { type: "playerCountBothPowerPercent", perPlayerByLevel: { 1: 0.04, 2: 0.06, 3: 0.08 }, capByLevel: { 1: 2, 2: 3, 3: 4 } }
  },
  // Деревья гильдий Альмахада (числа рангов — пакет 255, tools/data/talent-values.json)
  {
    id: "almahada_ephemeral_thrill",
    name: "Эфемерный азарт",
    category: "golden_sands",
    maxLevel: 3,
    defaultLevel: 3,
    description: "Гильдия Магов: за зачищенную волну монстров в башне — эффект на 200 сек., весь урон по монстрам в башне +2.4% / 3.2% / 4% (по рангам 1-3), до 3 эффектов.",
    note: "Только в башне. Складывается с бонусом по классу цели (как «Звериная ярость»).",
    effect: { type: "targetTypeDamagePercent", targetTypes: ["normal", "regular", "strong", "elite", "boss"], valueByLevel: { 1: 2.4, 2: 3.2, 3: 4 }, maxStacks: 3, stackLabel: "Эффектов" }
  },
  {
    id: "almahada_blood_sharpening",
    name: "Заточка кровью",
    category: "golden_sands",
    maxLevel: 3,
    defaultLevel: 3,
    description: "Гильдия Магов: сила критического урона +4% / 5% / 6% за каждую серию некритических атак группы по монстрам в башне, до 12% / 15% / 18% (по рангам 1-3); пересчёт каждые 120 сек.",
    note: "Только в башне.",
    effect: { type: "allSkillsCritDamagePercent", valueByLevel: { 1: 4, 2: 5, 3: 6 }, maxStacks: 3, stackLabel: "Стаков (из 3)" }
  },
  {
    id: "almahada_roundup",
    name: "Облава",
    category: "golden_sands",
    maxLevel: 3,
    defaultLevel: 3,
    description: "Гильдия Авантюристов: урон по PvE-монстрам +0.15% / 0.2% / 0.25% за каждого союзного игрока на локации, до 6% / 8% / 10% (по рангам 1-3).",
    note: "Складывается с бонусом по классу цели (как «Звериная ярость»).",
    effect: { type: "targetTypeDamagePercent", targetTypes: ["normal", "regular", "strong", "elite", "boss"], valueByLevel: { 1: 0.15, 2: 0.2, 3: 0.25 }, maxStacks: 40, defaultStacks: 0, stackLabel: "Союзных игроков на локации" }
  },
  {
    id: "underwater_territory_long_standoff",
    name: "Долгое противостояние",
    category: "ship_graveyard",
    maxLevel: 10,
    description: "Увеличивает физическую и магическую силу персонажа на 1.5% за стак, максимум 10 стаков (15%).",
    effect: { type: "bothPowerPercent", valuePerLevel: 1.5 }
  },
  {
    id: "moment_of_power",
    name: "Момент силы",
    category: "talents_minor",
    maxLevel: 4,
    description: "Увеличивает урон от навыков персонажа, наносящих МГНОВЕННЫЙ урон, на 0.5% / 1% / 1.5% / 2% (по уровням 1-4).",
    effect: { type: "damageDeliveryTypePercent", deliveryType: "instant", baseValue: 0.5, valuePerLevel: 0.5 }
  },
  {
    id: "long_death",
    name: "Долгая смерть",
    category: "talents_minor",
    maxLevel: 4,
    description: "Увеличивает урон от навыков персонажа, наносящих ПЕРИОДИЧЕСКИЙ урон, на 0.5% / 1% / 1.5% / 2% (по уровням 1-4).",
    effect: { type: "damageDeliveryTypePercent", deliveryType: "periodic", baseValue: 0.5, valuePerLevel: 0.5 }
  },
  {
    id: "guild_of_almahada_elemental_power",
    name: "Гильдия Альмахада: Сила стихий",
    category: "talents_main",
    maxLevel: 1,
    classes: ["mage"],
    description: "Улучшает урон всех навыков персонажа на 8%.",
    note: "Применяется отдельным множителем в самом конце формулы, поверх уже полностью посчитанного урона (напр. 3421 -> 3421×1.08), а не складывается с остальными % бонусами.",
    effect: { type: "finalSkillDamagePercent", valuePerLevel: 8 }
  }
];
