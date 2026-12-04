/**
 * Паладин, Жрец, Храмовник — числа и механики из архива игры; навыки гильдии; фракционные навыки.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyCharacter,
  buildDefaultState,
  getCritDamageMultiplier,
  getEffectiveStats,
  getPowerBreakdown,
  getSkillDamageBreakdown,
  getTarget,
  indexEquipment,
  mergeWithDefaults,
  selectClass,
  setGuildSkill,
  setTalentLevel,
  WS_CLASSES,
  WS_TALENTS,
  type CalcState,
} from "../src/index";

function make(classId: string): CalcState {
  const s = buildDefaultState();
  selectClass(s, classId);
  s.talents = {};
  return s;
}
const skillOf = (classId: string, id: string) => WS_CLASSES.find((c) => c.id === classId)!.skills.find((x) => x.id === id)!;
const breakdown = (s: CalcState, id: string, level: number, extra: object = {}) => {
  s.skillsConfig[id] = { level, relics: [], ...extra };
  return getSkillDamageBreakdown(skillOf(s.classId!, id), getEffectiveStats(s), getTarget(s.targetId), s.skillsConfig[id], s);
};
const baseLine = (b: ReturnType<typeof breakdown>) => Number(b.lines.find((l) => l.label === "База (фикс. + от ДД)")!.value);
const r2 = (x: number) => Math.round(x * 100) / 100;

describe("Паладин", () => {
  it("Очищение: удар 30…140 ед. + 135…200% физ.; эффект — 15…65 ед. + маг.; «Оковы правосудия» +20% на 5 ур.", () => {
    const s = make("paladin");
    const eff = getEffectiveStats(s);
    const b = breakdown(s, "paladin_cleansing", 5);
    assert.equal(baseLine(b), r2(140 + eff.physPower! * 2));
    assert.equal(baseLine(b.secondary!), r2(65 + eff.magicPower! * 0.8));
    const on = breakdown(s, "paladin_cleansing", 5, { conditionOn: true });
    assert.equal(r2(on.final / b.final), 1.2);
  });

  it("Призыв Харада — сумма от обеих сил; «Призыв Харада +» — только к магической части", () => {
    const s = make("paladin");
    const eff = getEffectiveStats(s);
    const b = breakdown(s, "paladin_harad_call", 4);
    assert.equal(baseLine(b), r2(eff.physPower! * 1.7 + eff.magicPower! * 2.1));
    setTalentLevel(s, "paladin_harad_banner_plus_retribution", 1);
    assert.equal(baseLine(breakdown(s, "paladin_harad_call", 4)), r2(eff.physPower! * 1.7 + eff.magicPower! * 2.18));
  });
});

describe("Жрец", () => {
  it("Расплата: 240% на 4 ур., +1% за 1% недостающего здоровья цели", () => {
    const s = make("priest");
    const eff = getEffectiveStats(s);
    const b = breakdown(s, "priest_retribution", 4);
    assert.equal(baseLine(b), r2(eff.magicPower! * 2.4));
    assert.equal(r2(breakdown(s, "priest_retribution", 4, { targetMissingHp: 50 }).final / b.final), 1.5);
  });

  it("Кара света: цель 220%, соседи 160%; Аура доблести +18% силы", () => {
    const s = make("priest");
    const eff = getEffectiveStats(s);
    const b = breakdown(s, "priest_light_judgment", 4);
    assert.equal(baseLine(b), r2(eff.magicPower! * 2.2));
    assert.equal(baseLine(b.secondary!), r2(eff.magicPower! * 1.6));
    setTalentLevel(s, "priest_valor_aura", 4);
    assert.equal(getPowerBreakdown(s, "magic").percentEntries.find((e) => e.label === "Аура доблести")?.value, 18);
  });
});

describe("Храмовник", () => {
  it("Вихрь покаяния — сумма частей, фикс. часть дважды; «Вихрь покаяния +» — только к физ.", () => {
    const s = make("templar");
    const eff = getEffectiveStats(s);
    assert.equal(baseLine(breakdown(s, "templar_whirlwind_of_repentance", 5)), r2(240 + eff.physPower! * 1.75 + eff.magicPower! * 1.8));
    setTalentLevel(s, "templar_whirlwind_plus_faith_bastion", 3);
    assert.equal(baseLine(breakdown(s, "templar_whirlwind_of_repentance", 5)), r2(240 + eff.physPower! * 1.81 + eff.magicPower! * 1.8));
  });

  it("Благодать — +22% силы на 5 ур.", () => {
    const s = make("templar");
    setTalentLevel(s, "templar_grace", 5);
    assert.equal(getPowerBreakdown(s, "physical").percentEntries.find((e) => e.label === "Благодать")?.value, 22);
  });
});

describe("навыки гильдии", () => {
  it("Сила гильдии 3/5/10% и Страж 10/15/20% — к силе; Могущество — к крит. урону", () => {
    const s = make("mage");
    setGuildSkill(s, 18, 3);
    setGuildSkill(s, 27, 1);
    const entries = getPowerBreakdown(s, "magic").percentEntries;
    assert.equal(entries.find((e) => e.label === "Сила гильдии")?.value, 10);
    assert.equal(entries.find((e) => e.label === "Страж гильдии")?.value, 10);
    const crit = getCritDamageMultiplier(s);
    setGuildSkill(s, 7, 3);
    assert.equal(r2(getCritDamageMultiplier(s) - crit), 0.2);
    assert.equal(getEffectiveStats(s).critDamagePower, (s.stats.critDamagePower || 0) + 20);
  });

  it("старый бафф «Гильдия» 6% → Сила гильдии 2 ур.", () => {
    const s = mergeWithDefaults({ classId: "mage", buffInputs: { guild: { percent: 6 } } });
    assert.equal(s.buffInputs.guild.percent, 0);
    assert.deepEqual(s.guildSkills, { 18: 2 });
  });

  it("характеристики из ddmeter — без прибавки гильдии, пересчитываются при смене уровня", () => {
    const s = buildDefaultState();
    const idx = indexEquipment({ version: "t", bonuses: {}, classes: {}, enchants: [], charms: [], items: [] });
    applyCharacter(s, { v: 1, n: "x", c: 3, e: [], s: [], r: [], b: [], t: [], p: [[45, 3775], [14, 2234]] }, idx);
    assert.equal(s.stats.critDamagePower, 37.75);
    setGuildSkill(s, 7, 3); // Могущество: 20%
    setGuildSkill(s, 24, 3); // Меткость: 7%
    assert.equal(s.stats.critDamagePower, 17.75);
    assert.equal(s.stats.accuracy, 15.34);
    assert.equal(getEffectiveStats(s).critDamagePower, 37.75);
    setGuildSkill(s, 7, 0);
    assert.equal(s.stats.critDamagePower, 37.75);
  });
});

describe("общие таланты", () => {
  it("«Момент силы» и «Долгая смерть» — только у классов, в чьих деревьях они есть", () => {
    for (const id of ["moment_of_power", "long_death"]) {
      const has = (c: string) => WS_TALENTS[c]!.some((t) => t.id === id);
      assert.ok(has("mage") && has("seeker") && has("reaper"));
      assert.ok(!has("paladin") && !has("druid") && !has("necromancer"));
    }
  });

  it("«Сила стихий» — только у Мага; Боевая фаланга по рангам 2/3/4%", () => {
    const has = (c: string) => WS_TALENTS[c]!.some((t) => t.id === "guild_of_almahada_elemental_power");
    assert.ok(has("mage"));
    assert.ok(!has("druid") && !has("paladin") && !has("seeker"));
    const s = make("mage");
    s.talentInputs.guild_of_mages_battle_phalanx_ranked = 100;
    setTalentLevel(s, "guild_of_mages_battle_phalanx_ranked", 1);
    const phalanx = () => getPowerBreakdown(s, "magic").percentEntries.find((e) => e.label === "Гильдия Магов: Боевая фаланга")?.value;
    assert.equal(phalanx(), 2);
    setTalentLevel(s, "guild_of_mages_battle_phalanx_ranked", 3);
    assert.equal(phalanx(), 4);
  });
});

describe("таланты Альмахада со стаками", () => {
  it("Эфемерный азарт 4% за эффект (до 3), Облава 0.25% за игрока (до 10%), Заточка кровью 6% крит. урона за стак", () => {
    const s = make("paladin");
    const fb = (id: string, lvl = 4) => breakdown(s, id, lvl).final;
    const before = fb("paladin_harad_call");
    setTalentLevel(s, "almahada_ephemeral_thrill", 3); // по умолчанию 3 эффекта — +12%
    assert.equal(r2(fb("paladin_harad_call") / before), 1.12);
    s.talentInputs.almahada_ephemeral_thrill = 1;
    assert.equal(r2(fb("paladin_harad_call") / before), 1.04);
    s.talentInputs.almahada_ephemeral_thrill = 0;
    setTalentLevel(s, "almahada_roundup", 3); // по умолчанию 0 игроков
    assert.equal(fb("paladin_harad_call"), before);
    s.talentInputs.almahada_roundup = 100; // потолок — 40 игроков, 10%
    assert.equal(r2(fb("paladin_harad_call") / before), 1.1);
    const crit = getCritDamageMultiplier(s);
    setTalentLevel(s, "almahada_blood_sharpening", 3);
    s.talentInputs.almahada_blood_sharpening = 2;
    assert.equal(r2(getCritDamageMultiplier(s) - crit), 0.12);
  });
});

describe("фракционные навыки", () => {
  it("Избранные/Горные кланы +2%, Перворождённые/Проклятые +4% силы", () => {
    const label = (c: string) => getPowerBreakdown(make(c), "physical").percentEntries.find((e) => e.label.includes("фракция"));
    assert.equal(label("paladin")?.value, 2);
    assert.equal(label("ranger")?.value, 4);
    assert.equal(label("barbarian")?.value, 2);
    assert.equal(label("necromancer")?.value, 4);
  });
});
