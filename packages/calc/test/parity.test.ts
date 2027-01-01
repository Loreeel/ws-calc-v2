/**
 * Паритет со старым сайтом: одни и те же случайные сборки считаются старым
 * js/formulas.js и новым src/formulas.ts — результаты должны совпасть полностью
 * (числа до бита, строки разбивки, порядок записей).
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import * as calc from "../src/index";
import type { CalcState, SkillRelicRef } from "../src/index";
import { legacyAvailable, legacyRoot, loadLegacy } from "./legacy";

const SCENARIOS_PER_CLASS = 150;
const OPS_SEQUENCES = 300;

type Rng = ReturnType<typeof rng>;

// Детерминированный ГПСЧ, чтобы падения воспроизводились
function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  function pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(next() * arr.length)]!;
  }
  return {
    next,
    pick,
    int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
    num: (min: number, max: number) => Math.round((min + next() * (max - min)) * 100) / 100,
    bool: (p = 0.5) => next() < p,
  };
}

/** JSON-копия: убирает различия прототипов между контекстами vm */
function plain<T>(x: T): T {
  return JSON.parse(JSON.stringify(x));
}

function randomState(classId: string, r: Rng): CalcState {
  const s = calc.buildDefaultState();
  s.classId = classId;
  for (const id of Object.keys(s.stats)) {
    s.stats[id] = id === "level" ? r.int(1, 34) : r.bool(0.3) ? 0 : r.num(-5, 120);
  }
  for (const id of Object.keys(s.damageGrid)) {
    s.damageGrid[id] = {
      value: r.bool(0.3) ? 0 : r.num(0, 600),
      percentValue: r.bool(0.5) ? 0 : r.num(0, 25),
      mode: r.pick(["fixed", "percent"] as const),
      type: r.pick(["physical", "magic"] as const),
    };
  }
  s.equipmentMode = r.pick(["basic", "advanced"] as const);
  s.equipmentAggregate = {
    physical: { fixed: r.num(0, 3000), percent: r.num(0, 40) },
    magic: { fixed: r.num(0, 3000), percent: r.num(0, 40) },
  };

  const talents = calc.WS_TALENTS[classId] ?? [];
  for (const t of talents) {
    if (OWN_TALENTS.has(t.id) || t.effect?.maxStacks || t.effect?.toggle || t.extraEffects) continue; // стаки и переключатели — своими тестами
    if (r.bool(0.45)) s.talents[t.id] = r.int(1, Math.max(1, t.maxLevel));
    if (r.bool(0.5)) s.talentInputs[t.id] = r.num(0, 100);
  }

  s.buffInputs = {
    potion: { optionId: r.pick(calc.WS_POTION_OPTIONS.map((o) => o.id)) },
    scroll: {
      mode: r.pick(["fixed", "percent"] as const),
      value: r.bool(0.4) ? 0 : r.num(0, 200),
      type: r.pick(["physical", "magic"] as const),
    },
    guild: { percent: r.pick([0, 3, 6, 10]) },
    castle: { stacks: r.int(0, 5) },
    battle: { active: r.bool() },
    groupBuffs: Object.fromEntries(calc.WS_GROUP_BUFFS.map((b) => [b.id, r.bool(0.4)])),
  };
  s.targetId = r.pick(OLD_TARGETS.map((t) => t.id));

  const cls = calc.WS_CLASSES.find((c) => c.id === classId)!;
  for (const sk of cls.skills) {
    if (sk.debuffDamageTakenByLevel && r.bool(0.6)) {
      s.targetDebuffs[sk.id] = { active: r.bool(0.7), level: r.int(1, sk.maxLevel) };
    }
    const relics: SkillRelicRef[] = [];
    for (const relic of calc.WS_RELICS) {
      if (r.bool(0.25)) {
        const ref: SkillRelicRef = { id: relic.id, stacks: relic.stackable ? r.int(1, relic.maxStacks ?? 1) : 1 };
        if (relic.variableByGroupSize) ref.groupSize = r.int(1, 4);
        relics.push(ref);
      }
    }
    if (r.bool(0.85)) s.skillsConfig[sk.id] = { level: r.int(1, sk.maxLevel), relics };
  }
  return s;
}

/**
 * Общие таланты, переделанные по дереву игры: в случайные сборки не попадают, проверяются в chosen.test.ts.
 * «Боевая фаланга» — 3 ранга (у старого сайта один уровень с числами 3-го); стакающиеся таланты Альмахада — новые.
 */
const OWN_TALENTS = new Set([
  "guild_of_mages_battle_phalanx_ranked",
  "almahada_ephemeral_thrill",
  "almahada_blood_sharpening",
  "almahada_roundup",
  // ячейки гильдий Альмахада: 2 ранга по пакету 255 (у старого сайта один уровень)
  "mage_fireball_plus_adventurers_guild_ranked",
  "mage_stone_shards_plus_mages_guild_ranked",
  // В игре 1 ранг с нарастающим эффектом (пакет 255), у старого сайта — уровни калькулятора: «Манипуляция
  // пространством» 7 уровней (6…18%), «Долгое противостояние» 10 уровней по 1.5%. Теперь — стаки (state.ts
  // migrateStackTalents переводит старые уровни в стаки), проверяются в game-skills.test.ts.
  "mage_spatial_manipulation",
  "underwater_territory_long_standoff",
  // «Глаз дракона»: в архиве игры (skills.csd, навык 113) — точность 7…18% на 4 уровнях; у старого сайта — +14% силы
  // навыков на одном уровне. Расчёт урона Мага с этим навыком теперь без 14% силы навыков.
  "mage_dragon_eye",
  // Обновление игры 13.7.2 (архив 2026-12-15): у этих талантов Мага изменился смысл (описание в talents.csd).
  // «Магмовая глыба» — теперь «Сила навыков» действует на «Ледяную стрелу» на 75% сильнее. «Яростное пламя +» в игре
  // больше нет: на его местах «Ледяная стрела +» и «Аура огня +» (features/params/skill-plus.ts).
  "mage_magma_boulder",
  // Те же числа, новые описания игры: «Пироманьяк» — только с «Магмовой глыбой», «Магия природы» — «Сила навыков»
  // от «Смертоносности розы»
  "mage_pyromaniac",
  "mage_nature_magic",
]);

/**
 * Навыки Мага в 13.7.2: «Яростное пламя» 150…250% и «Испепеление» +15…30%, «Аура огня» — периодическое «Горение»
 * 25 / 29 / 34 / 40%. Данные старого сайта для Мага заменяются новыми, формулы Мага по-прежнему сравниваются.
 */
const ARCHIVE_SKILL_CLASSES = ["mage"];

/** Легион: у старого сайта — заглушки «Навык 1 / Навык 2», здесь — навыки и таланты из игры (legion.test.ts) */
const LEGION = calc.WS_CLASSES.filter((c) => c.union === "legion").map((c) => c.id);

/** Классы, сверенные с архивом игры: данные и формулы — свои */
const REVIEWED = ["seeker", "paladin", "priest", "templar", "blade_dancer", "ranger", "druid", "warden", "beastmaster", ...LEGION];

/**
 * Цели старого сайта. «Игрок (PvP)» — новая: свои проценты навыков, устойчивость, свирепость, база крита 1.5
 * (target.test.ts). Защита цели у старого сайта в расчёте не участвовала; здесь участвует, если её ввести, поэтому в
 * случайных сборках она нулевая, как у старого сайта по умолчанию.
 */
const OLD_TARGETS = calc.WS_TARGETS.filter((t) => t.id !== calc.PLAYER_TARGET);

describe("паритет со старым сайтом", { skip: legacyAvailable ? false : `старый сайт не найден: ${legacyRoot}` }, () => {
  const old = legacyAvailable ? loadLegacy() : null;
  const F = old?.WsFormulas;
  // Намеренные расхождения со старым сайтом: в его данных заменяются на новые, формулы сравниваются как обычно.
  // «Огненный шар +» веток Мага: в игре 3 ранга по 3% (пакет 255), в старом сайте — один уровень на 9%.
  if (old) {
    const mage = old.WS_TALENTS.mage as { id: string }[];
    const i = mage.findIndex((t) => t.id === "mage_fireball_plus_pyro_geo");
    if (i >= 0) mage[i] = plain(calc.WS_TALENTS.mage!.find((t) => t.id === "mage_fireball_plus_pyro_geo_ranked")!);
    // Классы REVIEWED (Избранные и Перворождённые) сверены с архивом игры: числа навыков, пассивные навыки по
    // уровням, кровотечения, условия, гибридные формулы — того, чего у старого сайта нет. Их данные заменяются,
    // формулы проверяются своими тестами (seeker.test.ts, chosen.test.ts, firstborn.test.ts).
    for (const id of REVIEWED) old.WS_TALENTS[id] = plain(calc.WS_TALENTS[id]);
    // Навыки серий доспехов (Talent.armor) — только у классов с этим доспехом и с числами из архива игры; у старого
    // сайта «Сокрушительная воля» была у всех. Так же — таланты одного класса (Talent.classes: «Сила стихий» только у
    // Мага) и OWN_TALENTS. Остальные таланты по-прежнему сравниваются со старыми.
    for (const [cls, list] of Object.entries(calc.WS_TALENTS)) {
      const oldList = old.WS_TALENTS[cls] as { id: string }[];
      const own = (t: calc.Talent) => t.armor != null || t.classes != null || OWN_TALENTS.has(t.id);
      old.WS_TALENTS[cls] = list.map((t) => (own(t) ? plain(t) : oldList.find((o) => o.id === t.id) ?? plain(t)));
    }
    const oldClasses = old.WS_CLASSES as { id: string; skills: unknown }[];
    for (const id of [...REVIEWED, ...ARCHIVE_SKILL_CLASSES]) oldClasses.find((c) => c.id === id)!.skills = plain(calc.WS_CLASSES.find((c) => c.id === id)!.skills);
    // Типы урона классов Легиона: у старого сайта у всех стояли оба
    for (const id of LEGION) (oldClasses.find((c) => c.id === id) as unknown as { damageTypes: unknown }).damageTypes = plain(calc.WS_CLASSES.find((c) => c.id === id)!.damageTypes);
  }
  // Формулы своими тестами: сверенные классы
  const OWN_FORMULAS = new Set(REVIEWED);
  // Мутаторы: Искатель — ветки дерева (TALENT_BRANCH_IDS), которых старый сайт не знает
  const OWN_MUTATORS = new Set(["seeker"]);

  it("данные совпадают", () => {
    assert.deepEqual(plain(calc.WS_CLASSES), plain(old.WS_CLASSES));
    assert.deepEqual(plain(calc.WS_TALENTS), plain(old.WS_TALENTS));
    assert.deepEqual(plain(OLD_TARGETS), plain(old.WS_TARGETS));
    assert.deepEqual(plain(calc.WS_RELICS), plain(old.WS_RELICS));
    assert.deepEqual(plain(calc.WS_DAMAGE_GRID), plain(old.WS_DAMAGE_GRID));
    assert.deepEqual(plain(calc.WS_POTION_OPTIONS), plain(old.WS_POTION_OPTIONS));
    assert.deepEqual(plain(calc.WS_GROUP_BUFFS), plain(old.WS_GROUP_BUFFS));
    assert.deepEqual(plain(calc.WS_STATS), plain(old.WS_STATS));
  });

  it("состояние по умолчанию и mergeWithDefaults совпадают", () => {
    old.WsState.restore({});
    assert.deepEqual(plain(calc.buildDefaultState()), plain(old.WsState.snapshot()));
    // Бафф «Гильдия» переносится на вкладку «Гильдия» (state.ts migrateGuildBuff) — проверяется в chosen.test.ts
    const partial = { classId: "mage", stats: { level: 20 }, buffInputs: { castle: { stacks: 2 } }, talents: { x: 1 } };
    assert.deepEqual(plain(calc.mergeWithDefaults(partial)), plain(old.WsState.mergeWithDefaults(partial)));
  });

  for (const cls of calc.WS_CLASSES.filter((c) => !OWN_FORMULAS.has(c.id))) {
    it(`формулы: ${cls.id} (${SCENARIOS_PER_CLASS} случайных сборок)`, () => {
      const r = rng(cls.id.split("").reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7));
      const oldCls = old.WS_CLASSES.find((c: { id: string }) => c.id === cls.id);
      for (let i = 0; i < SCENARIOS_PER_CLASS; i++) {
        const state = randomState(cls.id, r);
        const oldState = plain(state);
        const ctx = `класс ${cls.id}, сценарий ${i}`;

        const eff = calc.getEffectiveStats(state);
        assert.deepEqual(plain(eff), plain(F.getEffectiveStats(oldState)), `effectiveStats, ${ctx}`);
        for (const type of ["physical", "magic"] as const) {
          assert.deepEqual(
            plain(calc.getPowerBreakdown(state, type)),
            plain(F.getPowerBreakdown(oldState, type)),
            `powerBreakdown ${type}, ${ctx}`,
          );
        }
        assert.equal(calc.getCritDamageMultiplier(state), F.getCritDamageMultiplier(oldState), `crit, ${ctx}`);
        assert.equal(calc.getDepthsWrathMultiplier(state), F.getDepthsWrathMultiplier(oldState), `depths, ${ctx}`);

        const target = calc.getTarget(state.targetId);
        const oldTarget = F.getTarget(state.targetId);
        for (const skill of cls.skills) {
          const oldSkill = oldCls.skills.find((s: { id: string }) => s.id === skill.id);
          for (const phantom of [false, true]) {
            assert.deepEqual(
              plain(calc.getSkillDamageBreakdown(skill, eff, target, state.skillsConfig[skill.id], state, phantom)),
              plain(F.getSkillDamageBreakdown(oldSkill, plain(eff), oldTarget, oldState.skillsConfig[skill.id], oldState, phantom)),
              `навык ${skill.id}, фантом=${phantom}, ${ctx}`,
            );
          }
          assert.equal(
            calc.getCritDamageMultiplier(state, skill.id),
            F.getCritDamageMultiplier(oldState, skill.id),
            `crit ${skill.id}, ${ctx}`,
          );
        }
      }
    });
  }

  it(`мутаторы состояния (${OPS_SEQUENCES} случайных цепочек)`, () => {
    const r = rng(42);
    const S = old.WsState;
    for (let n = 0; n < OPS_SEQUENCES; n++) {
      const cls = r.pick(calc.WS_CLASSES);
      if (OWN_MUTATORS.has(cls.id)) continue;
      const state = randomState(cls.id, r);
      S.restore(plain(state));
      const talents = calc.WS_TALENTS[cls.id] ?? [];
      const affIds: (string | null)[] = [...calc.TALENT_BRANCH_IDS, ...calc.TALENT_GUILD_IDS, null];

      for (let k = 0; k < 25; k++) {
        const skill = cls.skills.length ? r.pick(cls.skills) : null;
        const op = r.int(0, 9);
        if (op === 0 && talents.length) {
          const t = r.pick(talents);
          const lvl = r.int(0, t.maxLevel);
          calc.setTalentLevel(state, t.id, lvl);
          S.setTalentLevel(t.id, lvl);
        } else if (op === 1 && skill) {
          const relic = r.pick(calc.WS_RELICS);
          calc.addSkillRelic(state, skill.id, relic.id);
          S.addSkillRelic(skill.id, relic.id);
        } else if (op === 2 && skill) {
          const relic = r.pick(calc.WS_RELICS);
          calc.removeSkillRelic(state, skill.id, relic.id);
          S.removeSkillRelic(skill.id, relic.id);
        } else if (op === 3 && skill) {
          const lvl = r.int(1, skill.maxLevel);
          calc.setSkillLevel(state, skill.id, lvl);
          S.setSkillLevel(skill.id, lvl);
        } else if (op === 4) {
          const slot = r.pick(["branch", "guild"] as const);
          const v = r.pick(affIds);
          calc.setTalentAffiliation(state, cls.id, slot, v);
          S.setTalentAffiliation(cls.id, slot, v);
        } else if (op === 5 && skill) {
          const patch = { active: r.bool(), level: r.int(1, 4) };
          calc.setTargetDebuff(state, skill.id, patch);
          S.setTargetDebuff(skill.id, patch);
        } else if (op === 6) {
          const cell = r.pick(calc.WS_DAMAGE_GRID);
          const patch = { value: r.num(0, 500), mode: r.pick(["fixed", "percent"] as const) };
          calc.setDamageGridCell(state, cell.id, patch);
          S.setDamageGridCell(cell.id, patch);
        } else if (op === 7) {
          const patch = { percent: r.pick([0, 3, 6, 10]) };
          calc.setBuffInput(state, "guild", patch);
          S.setBuffInput("guild", patch);
        } else if (op === 8 && skill) {
          const relic = calc.WS_RELICS.find((x) => x.variableByGroupSize) ?? r.pick(calc.WS_RELICS);
          calc.addSkillRelic(state, skill.id, relic.id);
          S.addSkillRelic(skill.id, relic.id);
          const g = r.int(1, 4);
          calc.setSkillRelicGroupSize(state, skill.id, relic.id, g);
          S.setSkillRelicGroupSize(skill.id, relic.id, g);
        } else if (op === 9) {
          const type = r.pick(["physical", "magic"] as const);
          const patch = { fixed: r.num(0, 1000) };
          calc.setEquipmentAggregate(state, type, patch);
          S.setEquipmentAggregate(type, patch);
        }
        assert.deepEqual(plain(state), plain(S.snapshot()), `цепочка ${n}, шаг ${k}, операция ${op}`);
      }
    }
  });
});
