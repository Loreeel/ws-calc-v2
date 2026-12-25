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

/** Классы, в деревьях которых есть «Непрерывное» и «Мгновенное пробивание» */
const PIERCING_CLASSES = ["mage", "seeker", "blade_dancer", "ranger", "beastmaster", "rogue", "hunter", "chieftain", "warlock", "reaper"];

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
    id: "steady_piercing",
    name: "Непрерывное пробивание",
    category: "talents_minor",
    maxLevel: 3,
    classes: PIERCING_CLASSES,
    description: "Пробивная способность навыков с периодическим уроном +0.25% / 0.5% / 0.75%.",
    effect: { type: "deliveryPenetrationPercent", deliveryType: "periodic", baseValue: 0.25, valuePerLevel: 0.25 }
  },
  {
    id: "instant_piercing",
    name: "Мгновенное пробивание",
    category: "talents_minor",
    maxLevel: 3,
    classes: PIERCING_CLASSES,
    description: "Пробивная способность навыков с мгновенным уроном +0.25% / 0.5% / 0.75%.",
    effect: { type: "deliveryPenetrationPercent", deliveryType: "instant", baseValue: 0.25, valuePerLevel: 0.25 }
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
   * Числа — из skills.csd. Стаки («Максимальное количество баффов», «повторное получение увеличивает силу») —
   * effect.maxStacks: кнопки −/+ и «Макс.» на вкладке «Навыки». Эффекты, которых в расчёте нет (защита, контроль,
   * ослабление противника), — type "info": стаки выставляются, итог показывается текстом, на урон не влияет.
   * Ткань 32 ур. (сакрального знамения, незримых знаний): «Сокрушительная воля» (586) / «Насмешка судьбы» (478).
   * Ткань 34 ур., катакомбы (крика бездны, песни безмолвия): «Колдовская брешь» (897) / «Чумной недуг» (900).
   * Кожа 32 ур. (искажения времени, фатального возмездия): «Необратимый гнев» (587) / «Смертельная иллюзия» (461).
   * Кожа 34 ур., катакомбы (неотвратимой судьбы, первородного гнева): «Закалённое оружие» (898) / «Гильотина» (901).
   * Латы 32 ур. (воплощения могущества, веления рока): «Жажда жизни» (588) / «Сила предков» (504).
   * Латы 34 ур., катакомбы (угасших звёзд, предвечной воли): «Железная непоколебимость» (896) / «Стальной вихрь» (899).
   */
  {
    id: "cloth_crushing_will",
    name: "Сокрушительная воля",
    category: "skills",
    armor: 0,
    maxLevel: 1,
    description: "Серия «сакрального знамения» / «незримых знаний» (ткань 32 ур., 2 предмета): каждое применение навыка на союзника или противника — бафф на 30 сек.: сила крит. урона +6% и «Критический удар» +4%, до 5 баффов (30% и 20%).",
    note: "«Критический удар» в расчёте не участвует — учтена сила крит. урона.",
    effect: { type: "allSkillsCritDamagePercent", valueByLevel: { 1: 6 }, maxStacks: 5, stackLabel: "Баффов" }
  },
  {
    id: "crushing_will_rank2",
    name: "Сокрушительная воля: при крите",
    category: "skills",
    armor: 0,
    maxLevel: 1,
    description: "Та же «Сокрушительная воля»: при критическом уроне или лечении — магическая сила +30% на 10 сек. (не чаще раза в 15 сек.). Отметьте, чтобы учесть.",
    effect: { type: "statPercent", stat: "magicPowerPercent", valuePerLevel: 30 }
  },
  {
    id: "cloth_twist_of_fate",
    name: "Насмешка судьбы",
    category: "skills",
    armor: 0,
    maxLevel: 1,
    description: "Та же серия, полный комплект: навык — противник на 8 сек. становится беспомощным монстром, его физическая и магическая защита — ноль; физический урон снимает эффект. Если эффект проигнорирован — к противнику призывается монстр на 10 сек.",
    note: "Защита цели в расчёте не участвует — не рассчитывается.",
    effect: null
  },
  {
    id: "cloth_hex_breach",
    name: "Колдовская брешь",
    category: "skills",
    armor: 0,
    maxLevel: 1,
    description: "Серия «крика бездны» / «песни безмолвия» (ткань 34 ур., катакомбы, 2 предмета): когда противник игнорирует отрицательный эффект — на 20 сек. игнорирование его «Сопротивления» +4% и противодействия +2% за повтор, до 24% и 12%; на максимуме — «Подчинение» +20% на 15 сек.",
    note: "На урон навыков не влияет.",
    effect: { type: "info", valueByLevel: { 1: 4 }, maxStacks: 6, stackLabel: "Повторов", stackText: "игнорирование «Сопротивления» {v}%" }
  },
  {
    id: "cloth_plague",
    name: "Чумной недуг",
    category: "skills",
    armor: 0,
    maxLevel: 1,
    description: "Та же серия, полный комплект: эффект на противнике 18 сек. — входящее лечение −6% и физическая и магическая сила −5% каждые 2 сек., до 36% и 30%; на максимуме перекидывается на 3 противников рядом.",
    note: "На урон навыков не влияет.",
    effect: { type: "info", valueByLevel: { 1: 5 }, maxStacks: 6, stackLabel: "Стаков на цели", stackText: "сила противника −{v}%" }
  },
  {
    id: "leather_unyielding_rage",
    name: "Необратимый гнев",
    category: "skills",
    armor: 1,
    maxLevel: 1,
    description: "Серия «искажения времени» / «фатального возмездия» (кожа 32 ур., 2 предмета): каждая успешная автоатака — «Точность» и «Пробивная способность» +3% на 20 сек., до 5 баффов (15%); каждая пятая автоатака в бою — критическая.",
    note: "Точность и пробивная способность прибавляются к характеристикам; на урон навыков в калькуляторе не влияют.",
    effect: { type: "statPercent", stat: "accuracy", alsoStats: ["penetrationPower"], valueByLevel: { 1: 3 }, maxStacks: 5, stackLabel: "Баффов" }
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
    note: "Не учтено: при уроне на 25% здоровья противника — игнорирование его «Устойчивости» +1.5% и снижения урона от навыков +2% за повтор, до 9% и 12% (защита цели в расчёте не участвует). Срабатывает по противникам не ниже уровня персонажа − 3.",
    effect: { type: "bothPowerPercent", valuePerLevel: 15 }
  },
  {
    id: "leather_guillotine",
    name: "Гильотина",
    category: "skills",
    armor: 1,
    maxLevel: 1,
    description: "Та же серия, полный комплект: навык — чистый урон 20% от недостающего здоровья цели; если у цели осталось меньше 12% здоровья — летальный урон. Не убил — порог +4% на 90 сек., до 12% (эффект нельзя проигнорировать). По монстрам урон не больше 400% суммы физической и магической силы.",
    note: "Урон зависит от здоровья цели — не рассчитывается.",
    effect: { type: "info", valueByLevel: { 1: 4 }, maxStacks: 3, stackLabel: "Повторов", stackText: "порог летального урона 12% + {v}%" }
  },
  {
    id: "plate_thirst_for_life",
    name: "Жажда жизни",
    category: "skills",
    armor: 2,
    maxLevel: 1,
    description: "Серия «воплощения могущества» / «веления рока» (латы 32 ур., 2 предмета): каждая атака по персонажу (не чаще раза в сек.) — бафф на 20 сек.: здоровье +4%, входящий урон от PvE −6% и от PvP −3%, до 5 баффов. При здоровье ниже 50% каждые 6.5 сек. снимает один отрицательный эффект.",
    note: "На урон навыков не влияет.",
    effect: { type: "info", valueByLevel: { 1: 4 }, maxStacks: 5, stackLabel: "Баффов", stackText: "здоровье +{v}%" }
  },
  {
    id: "plate_ancestors_might",
    name: "Сила предков",
    category: "skills",
    armor: 2,
    maxLevel: 1,
    description: "Та же серия, полный комплект: навык — превращение в монстра на 15 сек.: здоровье +50%, защита +80%, «Сила атаки» +80%, «Скорость атаки» +25%, «Сопротивление» +50%; навыки применять нельзя.",
    note: "На урон навыков не влияет.",
    effect: null
  },
  {
    id: "plate_iron_steadfastness",
    name: "Железная непоколебимость",
    category: "skills",
    armor: 2,
    maxLevel: 1,
    description: "Серия «угасших звёзд» / «предвечной воли» (латы 34 ур., катакомбы, 2 предмета): при потере 18% здоровья — на 20 сек. пробивная способность и свирепость входящих атак −1.5% за повтор, до 9%. При здоровье ниже 40% снимает все отрицательные и периодические эффекты и 4 сек. не получает их (не чаще раза в 25 сек.).",
    note: "На урон навыков не влияет.",
    effect: { type: "info", valueByLevel: { 1: 1.5 }, maxStacks: 6, stackLabel: "Повторов", stackText: "пробивная способность и свирепость входящих атак −{v}%" }
  },
  {
    id: "plate_steel_whirlwind",
    name: "Стальной вихрь",
    category: "skills",
    armor: 2,
    maxLevel: 1,
    description: "Та же серия, полный комплект: навык — «Отражение урона» +35% на 6 сек., противники в радиусе 3 ярдов подтягиваются на 1 ярд и 6 сек. вынуждены атаковать персонажа (PvP-целей до 6).",
    note: "На урон навыков не влияет.",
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
    maxLevel: 1,
    description: "В бою с PvE-монстрами на Кладбище кораблей каждые 10 сек.: физическая и магическая сила +1.5%, до 10 баффов (15%).",
    note: "В игре 1 ранг; прежде — 10 уровней калькулятора (уровень = число баффов), старые сборки переводятся в баффы.",
    effect: { type: "bothPowerPercent", valueByLevel: { 1: 1.5 }, maxStacks: 10, stackLabel: "Баффов" }
  },
  {
    id: "moment_of_power",
    name: "Момент силы",
    // есть только в деревьях этих классов (узел 53 в trees.json)
    classes: ["mage", "seeker", "blade_dancer", "ranger", "beastmaster", "rogue", "hunter", "chieftain", "warlock", "reaper"],
    category: "talents_minor",
    maxLevel: 4,
    description: "Увеличивает урон от навыков персонажа, наносящих МГНОВЕННЫЙ урон, на 0.5% / 1% / 1.5% / 2% (по уровням 1-4).",
    effect: { type: "damageDeliveryTypePercent", deliveryType: "instant", baseValue: 0.5, valuePerLevel: 0.5 }
  },
  {
    id: "long_death",
    name: "Долгая смерть",
    // есть только в деревьях этих классов (узел 51 в trees.json)
    classes: ["mage", "seeker", "blade_dancer", "ranger", "beastmaster", "rogue", "hunter", "chieftain", "warlock", "reaper"],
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
