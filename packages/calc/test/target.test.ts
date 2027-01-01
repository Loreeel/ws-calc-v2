/**
 * Защита цели, пробивная способность, дебаффы и урон по игрокам (target.ts, data/pvp.ts) — того, чего у старого сайта нет.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  activeDebuffs,
  buildDefaultState,
  defenceFromPercent,
  defencePercent,
  getCritDamageMultiplier,
  getDefenceInfo,
  getEffectiveStats,
  getSkillDamageBreakdown,
  getTarget,
  groupDebuffsFor,
  mergeWithDefaults,
  PLAYER_TARGET,
  selectClass,
  setGroupDebuff,
  setTalentLevel,
  setTargetDebuff,
  WS_CLASSES,
  WS_PVP,
  type CalcState,
} from "../src/index";

const make = (classId: string, targetId = "boss") => {
  const s = buildDefaultState();
  selectClass(s, classId);
  s.equipmentMode = "basic";
  s.equipmentAggregate.physical.fixed = 1000;
  s.equipmentAggregate.magic.fixed = 1000;
  s.targetId = targetId;
  return s;
};
const damage = (s: CalcState, id: string, level = 4) => {
  const skill = WS_CLASSES.find((c) => c.id === s.classId)!.skills.find((x) => x.id === id)!;
  return getSkillDamageBreakdown(skill, getEffectiveStats(s), getTarget(s.targetId), { ...s.skillsConfig[id], level, relics: s.skillsConfig[id]?.relics ?? [] }, s);
};
const near = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);

describe("защита цели", () => {
  it("защита в % = D / (D + 6500), потолок 80%; обратный пересчёт", () => {
    near(defencePercent(6500), 50);
    near(defencePercent(18600), 74.1, 1e-3);
    assert.equal(defencePercent(0), 0);
    assert.equal(defencePercent(1e6), 80);
    assert.equal(defenceFromPercent(50), 6500);
  });

  it("урон × (1 − (защита% − пробивание%)); пробивание сверх защиты урона не прибавляет", () => {
    const s = make("mage");
    const free = damage(s, "mage_fireball").final;
    s.targetStats.magicDef = 6500;
    near(damage(s, "mage_fireball").final, free * 0.5);
    s.stats.penetrationPower = 20;
    near(damage(s, "mage_fireball").final, free * 0.7);
    s.stats.penetrationPower = 45;
    s.targetStats.magicDef = defenceFromPercent(30);
    near(damage(s, "mage_fireball").final, free);
  });

  it("магический урон режет магическая защита, физический — физическая; «Пронзающий удар» — без защиты", () => {
    const s = make("mage");
    const free = damage(s, "mage_fireball").final;
    s.targetStats.physDef = 6500;
    near(damage(s, "mage_fireball").final, free);
    s.targetStats.magicDef = 6500;
    near(damage(s, "mage_fireball").pierced!, free);
  });

  it("собственное пробивание навыка: «Неуловимая угроза» всегда, «Призыв Харада» — при большей физической силе", () => {
    const p = make("priest");
    const free = damage(p, "priest_elusive_threat").final;
    p.targetStats.magicDef = 6500;
    near(damage(p, "priest_elusive_threat").final, free * 0.62);
    const s = make("paladin");
    s.equipmentAggregate.magic.fixed = 2000;
    const magic = damage(s, "paladin_harad_call").final;
    s.targetStats.magicDef = 6500;
    near(damage(s, "paladin_harad_call").final, magic * 0.5);
    s.equipmentAggregate.physical.fixed = 5000;
    s.targetStats.magicDef = 0;
    const phys = damage(s, "paladin_harad_call").final;
    s.targetStats.magicDef = 6500;
    near(damage(s, "paladin_harad_call").final, phys * 0.6);
  });

  it("«Мгновенное пробивание» — только мгновенному урону", () => {
    const s = make("ranger");
    s.targetStats.physDef = 6500;
    const a = damage(s, "ranger_vengeful_shot");
    setTalentLevel(s, "instant_piercing", 3);
    const b = damage(s, "ranger_vengeful_shot");
    near(b.final / a.final, 50.75 / 50);
    near(b.secondary!.final, a.secondary!.final);
    setTalentLevel(s, "steady_piercing", 3);
    near(damage(s, "ranger_vengeful_shot").secondary!.final / a.secondary!.final, 50.75 / 50);
  });

  it("дебаффы группы: защита, входящий и критический урон; только своего союза", () => {
    const s = make("charmer");
    s.targetStats.magicDef = 10000;
    assert.ok(groupDebuffsFor(s).every((d) => d.union === "legion"));
    setGroupDebuff(s, "debuff_576", 4);
    assert.equal(getDefenceInfo(s, "magic", 0).defence, 5000);
    assert.equal(getDefenceInfo(s, "physical", 0).reduction, 0, "«Зона слабости» снижает только магическую защиту");
    const before = damage(s, "charmer_oppression").final;
    setGroupDebuff(s, "debuff_50", 5);
    near(damage(s, "charmer_oppression").final, before * 1.16);
    setGroupDebuff(s, "debuff_50", 0);
    setGroupDebuff(s, "debuff_576", 0);
    assert.equal(s.groupDebuffs, undefined);

    const m = make("mage");
    const crit = getCritDamageMultiplier(m);
    setGroupDebuff(m, "debuff_85", 4);
    near(getCritDamageMultiplier(m), crit + 0.2);
    m.targetId = PLAYER_TARGET;
    assert.deepEqual(activeDebuffs(m), [], "«Иллюминация» — только по монстрам");
  });

  it("свой дебафф класса считается один раз и не попадает в список группы", () => {
    const s = make("mage");
    const before = damage(s, "mage_fireball").final;
    setTargetDebuff(s, "mage_raging_flame", { active: true, level: 4 });
    near(damage(s, "mage_fireball").final, before * 1.3);
    assert.ok(!groupDebuffsFor(s).some((d) => d.id === "mage_raging_flame"));
  });

  it("сохраняется в сборке; прочее снижение урона — множитель", () => {
    const s = make("mage");
    const free = damage(s, "mage_fireball").final;
    s.targetStats.damageReduction = 25;
    setGroupDebuff(s, "debuff_225", 1);
    const loaded = mergeWithDefaults(JSON.parse(JSON.stringify(s)));
    near(damage(loaded, "mage_fireball").final, free * 0.75 * 1.08);
  });
});

describe("урон по игроку", () => {
  it("PvP-проценты навыка вместо PvE: «Огненный шар» 142% на 4 уровне", () => {
    const s = make("mage");
    const pve = damage(s, "mage_fireball");
    s.targetId = PLAYER_TARGET;
    const pvp = damage(s, "mage_fireball");
    assert.ok(pvp.final < pve.final);
    assert.equal(pvp.pvpUnknown, undefined);
    assert.equal(WS_PVP.mage_fireball!.primary!.percent![4], 142);
  });

  it("свирепость и устойчивость — множители, с потолками 50 и 60%", () => {
    const s = make("mage", PLAYER_TARGET);
    const base = damage(s, "mage_fireball").final;
    s.stats.ferocity = 20;
    s.targetStats.resilience = 30;
    near(damage(s, "mage_fireball").final, base * 1.2 * 0.7);
    s.stats.ferocity = 90;
    s.targetStats.resilience = 90;
    near(damage(s, "mage_fireball").final, base * 1.5 * 0.4);
    s.targetId = "boss";
    const boss = damage(s, "mage_fireball").final;
    s.stats.ferocity = 0;
    s.targetStats.resilience = 0;
    near(damage(s, "mage_fireball").final, boss, 1e-9);
  });

  it("база крита по игроку 1.5", () => {
    const s = make("mage");
    const pve = getCritDamageMultiplier(s);
    s.targetId = PLAYER_TARGET;
    near(getCritDamageMultiplier(s), pve - 0.5);
  });

  it("каждая строка PvP — навык калькулятора; уровней столько же; PvP не больше PvE", () => {
    const skills = new Map(WS_CLASSES.flatMap((c) => c.skills).map((s) => [s.id, s]));
    for (const [id, row] of Object.entries(WS_PVP)) {
      const f = skills.get(id)?.damageFormula;
      assert.ok(f, `нет навыка ${id}`);
      const levels = Array.from({ length: skills.get(id)!.maxLevel }, (_, i) => i + 1);
      const parts = [[row.primary, f], [row.secondary, f.secondary]] as const;
      for (const [r, pve] of parts) {
        if (!r) continue;
        assert.ok(pve, `${id}: нет второй части`);
        const h = pve.hybridPercentByLevel;
        const pairs = [
          [r.percent, pve.percentByLevel],
          [r.physical, h?.physical],
          [r.magic, h?.magic],
          [r.base, pve.baseByLevel],
          [r.physicalBase, pve.hybridBaseByLevel?.physical],
          [r.magicBase, pve.hybridBaseByLevel?.magic],
          [r.conditional, pve.conditional?.percentByLevel],
        ] as const;
        for (const [a, b] of pairs) {
          if (!a) continue;
          assert.ok(b, `${id}: ряда для монстров нет`);
          assert.deepEqual(Object.keys(a).map(Number), levels, `${id}: уровни`);
          for (const l of levels) assert.ok(a[l]! <= b[l]!, `${id} ур. ${l}: PvP ${a[l]} > PvE ${b[l]}`);
        }
      }
    }
  });

  it("навык без PvP-чисел считается по PvE и помечается", () => {
    const s = make("templar", PLAYER_TARGET);
    const missing = WS_CLASSES.flatMap((c) => c.skills.filter((x) => x.damageFormula && !WS_PVP[x.id]).map((x) => x.id));
    assert.ok(missing.length > 0 && missing.length < 25, missing.join(", "));
    s.classId = null;
    const druid = make("druid", PLAYER_TARGET);
    assert.equal(damage(druid, "druid_elemental_support").pvpUnknown, true);
  });
});
