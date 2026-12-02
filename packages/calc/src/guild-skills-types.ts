/** Навык гильдии из архива игры (data/guild-skills.ts, tools/import-guild-skills.mjs) */
export interface GuildSkill {
  /** id навыка в игре (guild_skills.csd) */
  id: number;
  name: string;
  /** passive — действует всегда; active — эффект призыва/применения, учитывается, если отмечен */
  kind: "passive" | "active";
  /** Что даёт в расчёте: "power" — % к физ. и маг. силе, иначе — поле характеристик; нет — только описание */
  target?: "power" | "critDamagePower" | "attackSpeed" | "penetrationPower" | "accuracy";
  /** Число уровня 1–3 (проценты) */
  values: number[];
  /** Описание уровня 1–3 из игры */
  levels: string[];
}
