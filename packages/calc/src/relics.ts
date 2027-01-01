/**
 * Реликвии из архива игры (GAME_RELICS, tools/import-skills.mjs) в формате реликвий калькулятора.
 *
 * id в сборке — "relic_<id игры>". Подходит реликвия к навыку калькулятора, если навык игры (SKILL_GAME_IDS)
 * есть в её списке навыков из архива. В расчёт идут:
 *  - «Увеличивает урон от навыка на %1» — % урона навыка;
 *  - «… урон от навыка на %3-%4 в зависимости от количества членов группы» — от %3 (один) до %4 (четверо),
 *    равными шагами: «Объединённая атака» 6/8/10/12% (так же, как было заведено в калькуляторе);
 *  - «Увеличивает силу критического урона навыка на %1» — к множителю крита этого навыка;
 *  - «Увеличивает пробивную способность навыка на %1» — к пробиванию этого навыка, если у цели задана защита;
 *  - «(С шансом %9) увеличивает физическую / магическую силу персонажа на %1 на %10 сек. (при уклонении…)» — % к силе
 *    персонажа для всех навыков, если у реликвии отмечено срабатывание (SkillRelicRef.active).
 * Остальные выбираются и показываются с описанием, на расчёт не влияют. На будущее — что им нужно:
 *  - «шанс нанести критический удар навыком» (внезапной силы, объединённого истребления) — модель шанса крита;
 *  - «%1 урона от навыка всем противникам в радиусе» (массовой кары) — расчёт по нескольким целям;
 *  - контроль, защита, восстановление, бафы группы — не урон навыка.
 * Старые реликвии калькулятора (data/relics.ts) остаются для старых сборок.
 */
import { GAME_RELICS, GAME_SKILL_NAMES } from "./data/game-skills";
import { SKILL_GAME_IDS } from "./data/game-ids";
import { WS_RELICS } from "./data/relics";
import type { GameRelic } from "./game-skills-types";
import type { Relic } from "./types";

const pct = (x: number | undefined) => Math.round((x ?? 0) * 10000) / 100;

/** Описание с числами вместо %1…%10 */
export function relicText(r: GameRelic): string {
  return r.desc.replace(/%(\d+)/g, (_, n: string) => {
    const i = Number(n) - 1;
    const x = r.p[i] ?? 0;
    if (i === 8) return `${pct(x)}%`; // %9 — шанс
    if (i === 9) return String(Math.round(x * 100) / 100); // %10 — секунды
    return r.percent[i] ? `${pct(x)}%` : String(Math.round(x * 100) / 100);
  });
}

function toRelic(r: GameRelic): Relic {
  const desc = r.desc.replace(/\s+/g, " ");
  const relic: Relic = {
    id: `relic_${r.id}`,
    name: r.name,
    gameId: r.id,
    gameIcon: r.icon,
    description: relicText(r),
    stackable: false,
    maxStacks: 1,
    allowedSkills: Object.entries(SKILL_GAME_IDS)
      .filter(([, g]) => r.skills.includes(g))
      .map(([id]) => id),
  };
  if (/^Увеличивает урон от навыка на %1\.?$/.test(desc)) relic.damageBonusPercent = pct(r.p[0]);
  else if (/^Увеличивает урон от навыка на %3-%4 в зависимости от количества членов группы/.test(desc)) {
    const a = pct(r.p[2]), b = pct(r.p[3]);
    relic.variableByGroupSize = { 1: a, 2: a + (b - a) / 3, 3: a + (2 * (b - a)) / 3, 4: b };
    for (const k of [2, 3] as const) relic.variableByGroupSize[k] = Math.round(relic.variableByGroupSize[k]! * 100) / 100;
  } else if (/^Увеличивает силу критического урона навыка на %1\.?$/.test(desc)) relic.critDamagePercent = pct(r.p[0]);
  else if (/^Увеличивает пробивную способность навыка на %1\.?$/.test(desc)) relic.penetrationPercent = pct(r.p[0]);
  else {
    const power = /^(С шансом %9 )?увеличивает (физическую|магическую) силу персонажа на %1 на %10 сек\.?(.*)$/i.exec(desc);
    if (power) {
      const trigger = power[1] ? `с шансом ${pct(r.p[8])}% на ${r.p[9]} сек.` : `на ${r.p[9]} сек.${power[3]!.replace(/\.$/, "")}`;
      relic.powerBuff = { type: power[2] === "физическую" ? "physical" : "magic", percent: pct(r.p[0]), trigger: trigger.trim() };
    }
  }
  return relic;
}

/** Реликвии из игры в формате калькулятора */
export const GAME_RELIC_DEFS: Relic[] = GAME_RELICS.map(toRelic);

const byId = new Map<string, Relic>([...WS_RELICS, ...GAME_RELIC_DEFS].map((r) => [r.id, r]));

/** Реликвия по id сборки: из игры или старая калькуляторная */
export const relicById = (id: string): Relic | undefined => byId.get(id);

/** Влияет ли реликвия на расчёт урона */
export const relicAffectsDamage = (r: Relic) => !!(r.damageBonusPercent || r.variableByGroupSize || r.critDamagePercent || r.powerBuff || r.penetrationPercent);

/** Реликвии из игры, которые подходят навыку калькулятора (сначала влияющие на урон) */
export function relicsForSkill(skillId: string): Relic[] {
  return GAME_RELIC_DEFS.filter((r) => r.allowedSkills?.includes(skillId)).sort(
    (a, b) => Number(relicAffectsDamage(b)) - Number(relicAffectsDamage(a)) || a.name.localeCompare(b.name, "ru"),
  );
}

/** Название навыка игры */
export const gameSkillName = (id: number) => GAME_SKILL_NAMES[id]?.[0] ?? `Навык ${id}`;
