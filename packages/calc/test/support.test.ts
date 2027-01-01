/**
 * Лечение и щиты навыков (support.ts): формулы по описаниям игры и числа из архива (skills.csd).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { applyCharacter, buildDefaultState, getSupportBreakdown, indexEquipment, SUPPORT_SKILLS, supportSkillsFor, WS_CLASSES, type SupportSkill } from "../src/index";
import { matchesSome, skillLevels } from "./game-archive";

const skill = (id: string) => SUPPORT_SKILLS.find((s) => s.id === id)!;
const eff = { magicPower: 1000, physPower: 500 };

describe("лечение и щиты", () => {
  it("лечение: (фикс. + сила × %) × сила лечения; крит — × (2 + сила крит. лечения)", () => {
    const [p] = getSupportBreakdown(skill("priest_healing_touch"), eff, { level: 5, relics: [] }, { healPower: 10, critHealPower: 20 });
    assert.equal(p!.value, (130 + 1000 * 1.55) * 1.1);
    assert.equal(p!.crit, p!.value * 2.2);
  });

  it("сверено с записями: «Тайная связь» 4 ур. и «Сила исцеления» +3% → 963, крит с «Критическим исцелением» +3% → ×2.03", () => {
    const [p] = getSupportBreakdown(skill("druid_secret_bond"), { magicPower: 935, physPower: 0 }, { level: 4, relics: [] }, { healPower: 3 });
    assert.equal(Math.floor(p!.value), 963);
    // другой лекарь: обычное 2513, крит 5101 в одном касте
    const [q] = getSupportBreakdown(skill("druid_secret_bond"), { magicPower: 2513, physPower: 0 }, { level: 4, relics: [] }, { critHealPower: 3 });
    assert.equal(Math.floor(q!.crit!), 5101);
  });

  it("«Сила навыков» к лечению не прибавляется", () => {
    const a = getSupportBreakdown(skill("paladin_heavenly_light"), eff, { level: 1, relics: [] }, {});
    const b = getSupportBreakdown(skill("paladin_heavenly_light"), { ...eff, skillPower: 50 }, { level: 1, relics: [] }, {});
    assert.equal(a[0]!.value, 30 + 1100);
    assert.equal(b[0]!.value, a[0]!.value);
  });

  it("щит: без силы лечения и без крита; от здоровья", () => {
    const [holy] = getSupportBreakdown(skill("priest_holy_shield"), eff, { level: 1, relics: [] }, { healPower: 50 });
    assert.equal(holy!.value, 30 + 900);
    assert.equal(holy!.crit, undefined);
    const [harad] = getSupportBreakdown(skill("seeker_harad_shield"), eff, { level: 5, relics: [] }, { maxHp: 10000 });
    assert.equal(harad!.value, 200 + 2000);
    // «Магическое преобразование» с 13.7.2 — 90% максимального здоровья на 4 ур. (прежде — от физ. силы и недостающего здоровья)
    const [bd] = getSupportBreakdown(skill("bd_magic_transformation"), eff, { level: 4, relics: [] }, { maxHp: 10000 });
    assert.equal(bd!.value, 9000);
  });

  it("«Медвежья выносливость»: от магической силы и от недостающего здоровья", () => {
    const [bear] = getSupportBreakdown(skill("chieftain_bear_endurance"), eff, { level: 5, relics: [] }, { maxHp: 10000, missingHp: 40 });
    assert.equal(bear!.value, 1150 + 600);
  });

  it("периодическое: за тик и за всё время; прибавки «Навык +»", () => {
    const [dew] = getSupportBreakdown(skill("druid_healing_dew"), eff, { level: 1, relics: [] }, {}, { scaling: 3, effect: 10 });
    assert.equal(dew!.value, (6 + 1000 * 0.33) * 1.1);
    assert.equal(dew!.ticks, 5);
    assert.equal(dew!.total, dew!.value * 5);
    const [stream] = getSupportBreakdown(skill("druid_life_stream"), eff, { level: 1, relics: [] }, {});
    assert.equal(stream!.ticks, undefined, "навык постоянного действия — только за тик");
  });

  it("навыки — только у классов калькулятора, id уникальны", () => {
    const ids = new Set(SUPPORT_SKILLS.map((s) => s.id));
    assert.equal(ids.size, SUPPORT_SKILLS.length);
    for (const s of SUPPORT_SKILLS) assert.ok(WS_CLASSES.some((c) => c.id === s.classId), s.id);
    assert.deepEqual(supportSkillsFor("druid").map((s) => s.gameId), [33, 111, 132, 185]);
  });

  it("перенос из ddmeter ставит уровни этих навыков", () => {
    const s = buildDefaultState();
    applyCharacter(s, { v: 1, n: "x", c: 2, e: [], s: [[70, 4], [69, 9]], r: [], b: [], t: [] }, indexEquipment({ bonuses: {}, items: [], enchants: [] } as never));
    assert.equal(s.skillsConfig.priest_healing_touch?.level, 4);
    assert.equal(s.skillsConfig.priest_holy_shield?.level, 5, "не выше максимума");
  });
});

describe("лечение и щиты: числа как в архиве игры", () => {
  it("каждый ряд по уровням — один из %N навыка", async () => {
    const levels = await skillLevels();
    const check = (s: SupportSkill, name: string, by: Record<number, number> | undefined, scale: number) => {
      if (by) assert.ok(matchesSome(levels.get(s.gameId)!, by, scale), `${s.name}: ${name} ${JSON.stringify(by)}`);
    };
    for (const s of SUPPORT_SKILLS) {
      const lv = levels.get(s.gameId);
      assert.ok(lv, `${s.name}: нет навыка ${s.gameId}`);
      assert.equal(lv.length, s.maxLevel, `${s.name}: уровней`);
      for (const p of s.parts) {
        check(s, "base", p.base, 1);
        check(s, "percent", p.percent, 100);
        check(s, "percentMaxHp", p.percentMaxHp, 100);
        check(s, "percentMissingHp", p.percentMissingHp, 100);
        check(s, "every", p.every, 1);
        check(s, "duration", p.duration, 1);
        check(s, "missingHp", p.missingHpBonus?.per, 100);
      }
    }
  });
});
