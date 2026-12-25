/**
 * Типы данных калькулятора. Перенесены со старого сайта (ws-calc/data/*.js)
 * по фактическим полям данных; смысл полей описан в комментариях к данным.
 */

export type DamageType = "physical" | "magic";
/** Значения по уровням: { 1: x, 2: y, ... } */
export type ByLevel = Record<number, number>;

export interface DamageFormula {
  baseByLevel: ByLevel;
  /** Нет у гибридных формул (hybridPercentByLevel) */
  percentByLevel?: ByLevel;
  /** Переопределяет тип силы для этой формулы (напр. Цепная молния) */
  type?: DamageType;
  label?: string;
  /** Два независимых коэффициента от физ. и маг. силы */
  hybridPercentByLevel?: {
    physical: ByLevel;
    magic: ByLevel;
    /** sum — складываются; max — большее из двух; dominant — тип урона по преобладающей силе персонажа */
    combine?: "sum" | "max" | "dominant";
  };
  /** Фиксированная часть у dominant, своя у каждого типа урона (вместо baseByLevel) */
  hybridBaseByLevel?: { physical: ByLevel; magic: ByLevel };
  /** Эта часть урона есть, только если у персонажа преобладает эта сила */
  onlyIfDominant?: DamageType;
  /** Пробивная способность этой части урона выше на столько пунктов (…IfDominant — если преобладает эта сила) */
  penetrationByLevel?: ByLevel;
  penetrationIfDominant?: DamageType;
  /** Прибавка урона, формулы которой нет в описании игры: % вводится у навыка (SkillConfig.manualBonus) */
  manualBonus?: { label: string; hint: string };
  /** Второй источник урона навыка */
  secondary?: DamageFormula;
  /** Тип нанесения этой части урона, если он не как у навыка (напр. кровотечение от мгновенной атаки) */
  delivery?: "instant" | "periodic";
  /** Условная прибавка урона (напр. по оглушённой цели): учитывается, если отмечена у навыка (SkillConfig.conditionOn) */
  conditional?: { label: string; percentByLevel: ByLevel };
  /** Урон больше на 1% за каждый 1% недостающего здоровья цели (ввод у навыка — SkillConfig.targetMissingHp) */
  perTargetMissingHp?: true;
  /**
   * Стаки (ввод у навыка — SkillConfig.stacks; по умолчанию defaultStacks, иначе максимум):
   * с percentPerStackByLevel — урон +X% за стак, но не больше capPercent; без него — эффектов на цели N, урон × N.
   */
  stacks?: { label: string; maxByLevel: ByLevel; percentPerStackByLevel?: ByLevel; capPercent?: number; defaultStacks?: number };
}

export interface Skill {
  id: string;
  name: string;
  type: DamageType;
  maxLevel: number;
  damageDelivery?: "instant" | "periodic";
  damageFormula?: DamageFormula;
  powerSource?: "max" | "hybrid_sum" | "hybrid_avg";
  note?: string;
  debuffDamageTakenByLevel?: ByLevel;
  noRelics?: boolean;
  mirrorsSkills?: string[];
  /** Информационное поле, в расчёте не участвует */
  debuff?: Record<string, unknown>;
  /** Урон таланта, а не навыка: на карточке без уровня (SKILL_GAME_TALENT_IDS) */
  fromTalent?: true;
  healBasedDamage?: { percentOfHeal: number; capPercentMaxHp: number };
}

export type TalentEffectType =
  | "skillPowerScalingBonus"
  | "bothPowerPercent"
  | "targetTypeDamagePercent"
  | "targetTypeCritDamagePercent"
  | "allSkillsCritDamagePercent"
  | "allSkillsDamagePercent"
  | "skillDamagePercent"
  | "statPercent"
  | "playerCountBothPowerPercent"
  | "damageDeliveryTypePercent"
  | "finalSkillDamagePercent"
  | "skillCritDamagePercent"
  | "targetHpBelowDamagePercent"
  | "debuffEffectPercent"
  | "missingHpStackStatPercent"
  | "missingHpStackBonusPercent"
  | "talentEffectPercent"
  /** Пробивная способность навыков с мгновенным или периодическим уроном (deliveryType), пункты */
  | "deliveryPenetrationPercent"
  /** Прибавка к условному урону навыка (DamageFormula.conditional), пункты */
  | "skillConditionalPercent"
  /** +percentPerStack% урона за каждые stackHpStepByLevel % недостающего здоровья цели (ввод — talentInputs) */
  | "targetMissingHpDamagePercent"
  /** «Сила навыков» действует на урон навыков skills на столько % сильнее */
  | "skillPowerEffectPercent"
  /** База силы stat увеличивается на % от базы другой силы («Консонанс», «Крещение тьмой») */
  | "basePowerFromOther"
  /** Эффект вне расчёта (защита, контроль): стаки выставляются, итог — текстом (stackText) */
  | "info";

export interface TalentEffect {
  type: TalentEffectType;
  stat?: string;
  skills?: string[];
  part?: "primary" | "secondary";
  baseValue?: number;
  valuePerLevel?: number;
  /** Значения по уровням, когда они не линейные (пассивные навыки из архива игры); важнее baseValue/valuePerLevel */
  valueByLevel?: ByLevel;
  /** talentEffectPercent: талант, чей эффект усиливается на (valuePerLevel × уровень)% */
  talent?: string;
  /** skillPowerScalingBonus у гибридной формулы: только к части от этой силы («прирост силы навыка от магического урона») */
  power?: DamageType;
  targetTypes?: string[];
  perPlayer?: number;
  cap?: number;
  /** playerCountBothPowerPercent по рангам */
  perPlayerByLevel?: ByLevel;
  capByLevel?: ByLevel;
  /** Значение таланта — за один стак; стаков 0…maxStacks (ввод — talentInputs[id], по умолчанию максимум) */
  maxStacks?: number;
  /** Подпись поля стаков (по умолчанию «Стаков») */
  stackLabel?: string;
  /** Стаков, пока не введено (по умолчанию maxStacks) */
  defaultStacks?: number;
  /**
   * Значение эффекта по числу стаков вместо «значение уровня × стаки»: эффект, который нарастает со временем
   * («Манипуляция пространством»: 6% и +2% каждые 2 сек. до 18% — { 1: 6, 2: 8, … 7: 18 }). 0 стаков — эффекта нет.
   */
  stackValues?: ByLevel;
  /**
   * Бафф, который действует не всегда (эффект навыка на персонаже, срабатывание): переключатель на вкладке
   * талантов (talentInputs[id]: 1 — действует, 0 — нет; по умолчанию действует). Значение — подпись переключателя.
   */
  toggle?: string;
  /** Переключатель выключен, пока его не включили (эффект редкий: невидимость, срабатывание с шансом) */
  toggleOff?: true;
  /** Итог стаков текстом, {v} — значение × стаки (напр. «здоровье +{v}%») */
  stackText?: string;
  /** statPercent: те же проценты ещё и к этим статам */
  alsoStats?: string[];
  deliveryType?: "instant" | "periodic";
  direction?: "above" | "below";
  threshold?: number;
  percentPerStack?: number;
  stackHpStep?: number;
  stackHpStepByLevel?: ByLevel;
  bonusPerStack?: number;
}

export interface Talent {
  id: string;
  name: string;
  category?: string;
  maxLevel: number;
  description?: string;
  /** null — талант без эффекта в расчёте */
  effect?: TalentEffect | null;
  note?: string;
  branch?: string | string[];
  exclusiveGroup?: string;
  defaultLevel?: number;
  subTalentOf?: string;
  forcesMissingHpFor?: string;
  forcedMissingHpValue?: number;
  skillHint?: string;
  /** Навык серии доспехов: 0 ткань, 1 кожа, 2 латы — есть только у классов, которые носят этот доспех (CLASS_ARMOR) */
  armor?: 0 | 1 | 2;
  /** Общий талант только у этих классов (напр. «Сила стихий» — у Мага) */
  classes?: string[];
  /**
   * Другие части того же баффа: один эффект даёт несколько параметров («Помощь богов» — сила крит. урона, шанс
   * крита и скорость атаки). Уровень, стаки и переключатель — общие с effect, значения — свои.
   */
  extraEffects?: TalentEffect[];
}

/** Справочная запись о дебаффе на цели (в расчёте пока не участвует) */
export interface TargetDebuffInfo {
  id: string;
  name: string;
  note?: string;
}

export interface ClassDef {
  id: string;
  name: string;
  union: string;
  faction: string;
  role: string;
  damageTypes: DamageType[];
  skills: Skill[];
}

export interface Union {
  id: string;
  name: string;
}

export interface Faction {
  id: string;
  name: string;
  union: string;
}

export interface StatDef {
  id: string;
  name: string;
  group: string;
  basic: boolean;
  default: number;
  min?: number;
  max?: number;
  cap?: number;
  note?: string;
}

export interface StatsDef {
  meta: StatDef[];
  state: StatDef[];
  attack: StatDef[];
  defense: StatDef[];
}

export interface Target {
  id: string;
  name: string;
  defMod: number;
  resMod: number;
}

export interface Relic {
  id: string;
  name: string;
  icon?: string;
  damageBonusPercent?: number;
  stackable?: boolean;
  maxStacks?: number;
  allowedSkills?: string[];
  variableByGroupSize?: Record<number, number>;
  /** Реликвия из игры: id и иконка (relics.ts) */
  gameId?: number;
  gameIcon?: number;
  /** Описание из игры с числами */
  description?: string;
  /** % к силе критического урона навыка */
  critDamagePercent?: number;
  /** Пункты к пробивной способности навыка */
  penetrationPercent?: number;
  /** % к физической или магической силе персонажа, пока действует срабатывание (отметка SkillRelicRef.active) */
  powerBuff?: { type: DamageType; percent: number; trigger: string };
}

export interface BuffItem {
  id: string;
  name: string;
  inputKind: string;
}

export interface PotionOption {
  id: string;
  name: string;
  /** Нет у варианта «без зелья» */
  kind?: string;
  damageType?: DamageType;
  percent?: number;
}

export interface GroupBuff {
  id: string;
  name: string;
  kind: string;
  percent?: number;
  note?: string;
}

export interface DamageGridCell {
  id: string;
  row: number;
  col: number;
  mode: "fixed" | "choice" | "dual";
  name: string | null;
  locked?: boolean;
  magicOnly?: boolean;
}
