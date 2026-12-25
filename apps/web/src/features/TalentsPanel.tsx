/*
 * Вкладка «Навыки и таланты». Перенесено из ws-calc/js/ui-talents.js.
 *
 * Верхний уровень: Навыки / Таланты / Кладбище Кораблей / Золотые пески (по talent.category);
 * внутри «Талантов» — Основные / Малые. Для Мага — два НЕЗАВИСИМЫХ фильтра: ветка и
 * гильдия Альмахада (видны на «Основных», применяются к Основным и Малым).
 */
import { useState, type ReactNode } from "react";
import {
  getMissingHpForTalent,
  getMissingHpStackPercent,
  getMissingHpStacks,
  getPlayerCountPercent,
  getTalentEffectValue,
  getTargetMissingHpPercent,
  getTalentStacks,
  getTalentPercentValue,
  isTalentToggleOn,
  paramById,
  WS_TALENTS,
  type CalcState,
  type Talent,
} from "@wscalc/calc";
import { Button } from "@/components/ui/button";
import { ChoiceRow, Hint, NumberField, PixelCheckbox, PixelSelect, SectionTitle, Stepper } from "@/components/form";
import { GameIcon } from "@/components/GameIcon";
import { boundTalentIds, findTree, getGameData, talentIcon, useGameTrees, type ClassGameData, type GameTree } from "@/data/game";
import { useCalc, useCalcState } from "@/state/store";
import { currentArea, nodeState, resetTree, selectArea } from "./talent-tree/logic";
import { TalentTree } from "./talent-tree/TalentTree";
import { GuildPanel } from "./guild/GuildPanel";

type TopTab = "skills" | "talents" | "ship_graveyard" | "golden_sands" | "holiday" | "guild";
type SubTab = "talents_main" | "talents_minor";

const TOP_TABS: { id: TopTab; label: string }[] = [
  { id: "skills", label: "Навыки" },
  { id: "talents", label: "Таланты" },
  { id: "ship_graveyard", label: "Кладбище Кораблей" },
  { id: "golden_sands", label: "Золотые пески" },
  { id: "holiday", label: "Праздничные" },
  { id: "guild", label: "Гильдия" },
];
const SUB_TABS: { id: SubTab; label: string }[] = [
  { id: "talents_main", label: "Основные" },
  { id: "talents_minor", label: "Малые" },
];

/** Ветки и гильдии для фильтра. Пока заведено только для Мага; остальные классы — без фильтра. */
const CLASS_BRANCH_OPTIONS: Record<string, [string, string][]> = {
  mage: [
    ["pyromancy", "Пиромантия"],
    ["geomancy", "Геомантия"],
    ["arcane_magic", "Тайная магия"],
  ],
  seeker: [
    ["seeker_steel_whirlwind", "Стальной смерч"],
    ["seeker_ruthlessness", "Беспощадность"],
    ["seeker_righteous_fury", "Праведная ярость"],
  ],
};
const CLASS_GUILD_OPTIONS: Record<string, [string, string][]> = {
  mage: [
    ["guild_adventurers", "Гильдия Авантюристов"],
    ["guild_assassins", "Гильдия Ассасинов"],
    ["guild_mages", "Гильдия Магов"],
  ],
};

/** Таланты без category считаются «Основными» (старые заглушки) */
const categoryOf = (t: Talent) => t.category || "talents_main";
const round2 = (x: number) => Math.round(x * 100) / 100;

function AffiliationSelect({ label, options, value, onChange }: {
  label: string;
  options: [string, string][];
  value: string | null | undefined;
  onChange: (v: string | null) => void;
}) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="font-medium text-xs text-muted-foreground">{label}</span>
      <PixelSelect
        className="w-52"
        aria-label={label}
        value={value || ""}
        options={[["", "— не выбрано —"], ...options] as const}
        onChange={(v) => onChange(v || null)}
      />
    </label>
  );
}

/** Ручной ввод для талантов, зависящих от ситуации (потерянное HP, HP цели, игроки на локации) */
function TalentInput({ t, list, state, level }: { t: Talent; list: Talent[]; state: CalcState; level: number }) {
  const setTalentInput = useCalc((x) => x.setTalentInput);
  const eff = t.effect!;
  const raw = state.talentInputs[t.id] || 0;

  let label: string;
  let value = raw;
  let disabled = false;
  let result: string;

  let max: number | undefined = 100;
  if (eff.maxStacks) {
    // Стаки: кнопки −/+ и «N / максимум», как у уровня таланта
    const stacks = getTalentStacks(t, state);
    const per = getTalentPercentValue(eff, level || 1);
    const total = getTalentEffectValue(t, eff, level || 1, state);
    const stackLabel = eff.stackLabel ?? "Стаков";
    return (
      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
        <span className="text-muted-foreground">{stackLabel}</span>
        <Stepper label={`${t.name}: ${stackLabel}`} value={stacks} min={0} max={eff.maxStacks} maxButton onChange={(v) => setTalentInput(t.id, v)} />
        <span className="tabular-nums text-primary">
          {eff.stackText ? eff.stackText.replace("{v}", String(round2(total))) : `+${round2(total)}%`}
          {!eff.stackValues && ` (${round2(per)}% за стак)`}
        </span>
      </div>
    );
  }
  if (eff.type === "missingHpStackStatPercent") {
    const forcer = list.find((o) => o.forcesMissingHpFor === t.id && (state.talents[o.id] || 0) > 0);
    const missingHp = getMissingHpForTalent(t.id, list, state);
    const step = (eff.stackHpStepByLevel && eff.stackHpStepByLevel[level]) || eff.stackHpStep || 1;
    const stacks = getMissingHpStacks(missingHp, step);
    const total = getMissingHpStackPercent(t, level, list, state);
    label = "Потеряно HP, %";
    value = missingHp;
    disabled = !!forcer;
    result = `≈${stacks} стак. (+${round2(total)}%)` + (forcer ? ` · зафиксировано «${forcer.name}»` : "");
  } else if (eff.type === "targetMissingHpDamagePercent") {
    label = "Недостающее здоровье цели, %";
    result = `+${round2(getTargetMissingHpPercent(t, state))}% урона`;
  } else if (eff.type === "targetHpBelowDamagePercent") {
    const isAbove = eff.direction === "above";
    const active = isAbove ? raw > eff.threshold! : raw > 0 && raw < eff.threshold!;
    const cmp = isAbove ? "> " : "< ";
    label = "HP цели, %";
    result = active
      ? `+${round2(getTalentPercentValue(eff, level))}% (${cmp}${eff.threshold}%)`
      : `неактивен (нужно ${cmp}${eff.threshold}%)`;
  } else {
    const percent = getPlayerCountPercent(t, state);
    label = "Игроков на локации";
    max = undefined;
    result = `+${round2(percent)}%` + (percent >= eff.cap! ? " (потолок)" : "");
  }

  return (
    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <NumberField
        className="h-8 w-20"
        aria-label={`${t.name}: ${label}`}
        min={0}
        max={max}
        value={value}
        disabled={disabled}
        onChange={(v) => setTalentInput(t.id, v)}
      />
      <span className="tabular-nums text-primary">{result}</span>
    </div>
  );
}

/** Переключатель «эффект действует» у баффов, которые висят не всегда (effect.toggle) */
function TalentToggle({ t, state }: { t: Talent; state: CalcState }) {
  const setTalentInput = useCalc((x) => x.setTalentInput);
  const label = t.effect!.toggle!;
  return (
    <label className="mt-1 flex cursor-pointer items-center gap-2 text-xs">
      <PixelCheckbox aria-label={`${t.name}: ${label}`} checked={isTalentToggleOn(t, state)} onChange={(on) => setTalentInput(t.id, on ? 1 : 0)} />
      <span>{label}</span>
    </label>
  );
}

/** Прочие части эффекта таланта (extraEffects): «Также: Точность +9%» */
function TalentExtras({ t, state, level }: { t: Talent; state: CalcState; level: number }) {
  const parts = (t.extraEffects ?? []).map((e) => {
    const name = e.type === "allSkillsCritDamagePercent" ? "Сила крит. урона" : e.type === "basePowerFromOther" ? (e.stat === "magicPower" ? "Маг. сила от базовой физической" : "Физ. сила от базовой магической") : (e.stat && paramById(e.stat)?.name) || e.stat || e.type;
    return `${name} +${round2(getTalentEffectValue(t, e, level || 1, state))}%`;
  });
  if (!parts.length) return null;
  return <div className="mt-0.5 text-xs tabular-nums text-primary">Также: {parts.join(", ")}</div>;
}

function TalentRow({ t, list }: { t: Talent; list: Talent[] }) {
  const state = useCalcState();
  const icon = talentIcon(getGameData(state.classId), t.id);
  const setTalentLevel = useCalc((x) => x.setTalentLevel);
  const level = state.talents[t.id] || 0;
  const maxLevel = t.maxLevel || 1;
  const sub = list.find((o) => o.subTalentOf === t.id);

  // {percent} в описании — % за стак; у стакающихся по HP талантов учитывает вложенный «+»-талант
  let description = t.description;
  if (description?.includes("{percent}")) {
    let perStack = t.effect?.percentPerStack;
    if (t.effect?.type === "missingHpStackStatPercent" && sub && (state.talents[sub.id] || 0) > 0) {
      perStack = (perStack || 0) + (sub.effect?.bonusPerStack ?? 0);
    }
    description = description.replace("{percent}", perStack != null ? String(perStack) : "");
  }

  const needsInput =
    t.effect &&
    (!!t.effect.maxStacks ||
      t.effect.type === "missingHpStackStatPercent" ||
      t.effect.type === "targetMissingHpDamagePercent" ||
      t.effect.type === "targetHpBelowDamagePercent" ||
      t.effect.type === "playerCountBothPowerPercent");

  return (
    <div className="flex items-start gap-3 border-b py-2 last:border-0">
      <PixelCheckbox
        aria-label={t.name}
        checked={level > 0}
        onChange={(on) => setTalentLevel(t.id, on ? t.defaultLevel || 1 : 0)}
      />
      {icon != null && <GameIcon id={icon} size={24} className="-my-0.5 rounded-sm" />}
      <div className="min-w-0 flex-1">
        <div className="font-medium text-sm leading-tight">{t.name}</div>
        {description && <div className="text-xs text-muted-foreground">{description}</div>}
        {t.note && <div className="text-xs text-rarity-legendary/80 italic">{t.note}</div>}
        {needsInput && <TalentInput t={t} list={list} state={state} level={level} />}
        {level > 0 && t.effect?.toggle && <TalentToggle t={t} state={state} />}
        {level > 0 && <TalentExtras t={t} state={state} level={level} />}
        {sub && (
          <label className="mt-1 flex cursor-pointer items-center gap-2 text-xs" title={sub.description || ""}>
            <PixelCheckbox
              aria-label={sub.name}
              checked={(state.talents[sub.id] || 0) > 0}
              onChange={(on) => setTalentLevel(sub.id, on ? 1 : 0)}
            />
            <span>{sub.name}</span>
          </label>
        )}
      </div>
      {maxLevel > 1 && (
        <Stepper
          label={`${t.name}: уровень`}
          value={level}
          min={1}
          max={maxLevel}
          disabled={level === 0}
          onChange={(v) => setTalentLevel(t.id, v)}
        />
      )}
    </div>
  );
}

/** Таланты калькулятора, видимые при выбранных ветке/гильдии (общие видны всегда) */
function filterByAffiliation(list: Talent[], state: CalcState, classId: string): Talent[] {
  if (!CLASS_BRANCH_OPTIONS[classId] && !CLASS_GUILD_OPTIONS[classId]) return list;
  const affiliation = state.talentAffiliation[classId] || {};
  return list.filter((t) => {
    if (!t.branch) return true;
    const branches = Array.isArray(t.branch) ? t.branch : [t.branch];
    return branches.includes(affiliation.branch as string) || branches.includes(affiliation.guild as string);
  });
}

function TalentList({ list, empty }: { list: Talent[]; empty?: string }) {
  if (list.length === 0) return empty ? <Hint>{empty}</Hint> : null;
  return (
    <div className="surface px-3">
      {list
        .filter((t) => !t.subTalentOf)
        .map((t) => (
          <TalentRow key={t.id} t={t} list={list} />
        ))}
    </div>
  );
}

/** Дерево из игры + отмеченные в нём таланты калькулятора (уровни, ручной ввод) + таланты, которых в дереве нет */
function TreeSection({ data, tree, extra, header, nav }: {
  data: ClassGameData;
  tree: GameTree;
  extra: Talent[];
  header?: ReactNode;
  nav?: { prev: () => void; next: () => void };
}) {
  const state = useCalcState();
  const mutate = useCalc((x) => x.mutate);
  const all = WS_TALENTS[state.classId!] || [];

  // Отмеченные в этом дереве узлы с привязкой — без повторов (один талант бывает в нескольких узлах)
  const picked: Talent[] = [];
  let pickedCount = 0;
  for (const node of tree.nodes) {
    const st = nodeState(state, data, tree, node);
    // Отложенные ранги невыбранной ветки/гильдии видны в дереве, но в расчёт не идут
    if (st.area && currentArea(state, st.area.slot) !== st.area.id) continue;
    if (st.rank > 0) pickedCount++;
    if (st.rank > 0 && st.talent && !picked.includes(st.talent)) picked.push(st.talent);
  }
  // вложенные «+»-таланты показываются внутри родителя
  const pickedWithSubs = [...picked, ...all.filter((t) => t.subTalentOf && picked.some((p) => p.id === t.subTalentOf))];

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        {header ?? <span />}
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rotate-45 bg-primary" /> влияет на расчёт · <span className="size-2 rounded-full bg-[#3fd14a]" /> активный талант
          </span>
          <span className="tabular-nums">Изучено: {pickedCount}</span>
          <Button size="xs" variant="ghost" disabled={pickedCount === 0} onClick={() => mutate((s) => resetTree(s, data, tree))}>
            Сбросить
          </Button>
        </div>
      </div>
      <Hint>ЛКМ по узлу — +1 ранг, ПКМ — −1. Наведите курсор, чтобы увидеть описание.</Hint>
      <TalentTree data={data} tree={tree} nav={nav} />
      {picked.length > 0 && (
        <section className="flex flex-col gap-2">
          <SectionTitle>Изученные таланты в расчёте</SectionTitle>
          <TalentList list={pickedWithSubs} />
        </section>
      )}
      {extra.length > 0 && (
        <section className="flex flex-col gap-2">
          <SectionTitle>Нет в дереве игры</SectionTitle>
          <Hint>Таланты калькулятора, для которых не нашлось узла в дереве: отмечаются списком.</Hint>
          <TalentList list={extra} />
        </section>
      )}
    </div>
  );
}

/** Праздничные деревья: Срединная ночь, Миророждение, Весенний Король — по одному на экране */
function HolidayTrees({ data }: { data: ClassGameData }) {
  const ids = data.binding.holidayTreeIds.filter((id) => data.trees.some((t) => t.id === id));
  const [shown, setShown] = useState(ids[0]);
  if (shown == null) return <Hint>Праздничных деревьев нет в данных.</Hint>;
  const step = (d: number) => setShown(ids[(ids.indexOf(shown) + d + ids.length) % ids.length]);
  return (
    <TreeSection
      data={data}
      tree={findTree(data, shown)}
      extra={[]}
      nav={{ prev: () => step(-1), next: () => step(1) }}
      header={
        <ChoiceRow
          label="Дерево"
          size="xs"
          items={ids.map((id) => ({ id: String(id), label: findTree(data, id).name }))}
          value={String(shown)}
          onChange={(id) => setShown(Number(id))}
        />
      }
    />
  );
}

/** Деревья талантов из игры (у всех классов; в расчёт сейчас идут узлы, привязанные к талантам калькулятора) */
function GameTreeTabs({ data, topTab }: { data: ClassGameData; topTab: TopTab }) {
  const state = useCalcState();
  const mutate = useCalc((x) => x.mutate);
  const classId = state.classId!;
  const all = WS_TALENTS[classId] || [];
  const bound = boundTalentIds(data);
  const notInTree = (cats: string[]) =>
    filterByAffiliation(all.filter((t) => cats.includes(categoryOf(t)) && !bound.has(t.id)), state, classId);
  const b = data.binding;

  if (topTab === "talents") {
    const guildOptions = CLASS_GUILD_OPTIONS[classId];
    return (
      <TreeSection
        data={data}
        tree={findTree(data, b.classTreeId)}
        extra={notInTree(["talents_main", "talents_minor"])}
        header={
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <ChoiceRow
              label="Ветка"
              size="xs"
              items={b.branches.map((x) => ({ id: x.id, label: x.name }))}
              value={currentArea(state, "branch")}
              onChange={(id) => mutate((s) => selectArea(s, data, "branch", id))}
            />
            {guildOptions && (
              <AffiliationSelect
                label="Гильдия Альмахада"
                options={guildOptions}
                value={currentArea(state, "guild")}
                onChange={(v) => mutate((s) => selectArea(s, data, "guild", v))}
              />
            )}
          </div>
        }
      />
    );
  }
  if (topTab === "holiday") return <HolidayTrees data={data} />;
  if (topTab === "ship_graveyard") {
    return <TreeSection data={data} tree={findTree(data, b.shipGraveyardTreeId)} extra={notInTree(["ship_graveyard"])} />;
  }
  // Золотые пески: деревья гильдий Альмахада, выбирается одна
  const guild = currentArea(state, "guild");
  const shown = b.guildTrees.find((g) => g.guild === guild) ?? b.guildTrees[0]!;
  return (
    <TreeSection
      data={data}
      tree={findTree(data, shown.treeId)}
      extra={notInTree(["golden_sands"])}
      header={
        <ChoiceRow
          label="Гильдия Альмахада"
          size="xs"
          items={b.guildTrees.map((g) => ({ id: g.guild, label: g.name }))}
          value={guild}
          onChange={(id) => mutate((s) => selectArea(s, data, "guild", id))}
        />
      }
    />
  );
}

export function TalentsPanel() {
  const state = useCalcState();
  const setTalentAffiliation = useCalc((x) => x.setTalentAffiliation);
  const [topTab, setTopTab] = useState<TopTab>("skills");
  const [subTab, setSubTab] = useState<SubTab>("talents_main");
  const trees = useGameTrees();

  const classId = state.classId;
  if (!classId) return <Hint>Сначала выберите класс.</Hint>;

  const all = WS_TALENTS[classId] || [];
  const gameData = getGameData(classId);
  if (topTab === "guild") {
    return (
      <div className="flex flex-col gap-3">
        <ChoiceRow label="Раздел" size="xs" items={TOP_TABS} value={topTab} onChange={setTopTab} />
        <GuildPanel />
      </div>
    );
  }
  if (gameData && topTab !== "skills") {
    if (!trees.ready) {
      return (
        <div className="flex flex-col gap-3">
          <ChoiceRow label="Раздел" size="xs" items={TOP_TABS} value={topTab} onChange={setTopTab} />
          <Hint>{trees.error ? `Не удалось загрузить деревья талантов: ${trees.error}` : "Загрузка деревьев талантов…"}</Hint>
        </div>
      );
    }
    return (
      <div className="flex flex-col gap-3">
        <ChoiceRow label="Раздел" size="xs" items={TOP_TABS} value={topTab} onChange={setTopTab} />
        <GameTreeTabs data={gameData} topTab={topTab} />
      </div>
    );
  }

  const category = topTab === "talents" ? subTab : topTab;
  let visible = all.filter((t) => categoryOf(t) === category);

  const branchOptions = CLASS_BRANCH_OPTIONS[classId];
  const guildOptions = CLASS_GUILD_OPTIONS[classId];
  const affiliation = state.talentAffiliation[classId] || {};
  if (topTab === "talents") visible = filterByAffiliation(visible, state, classId);

  return (
    <div className="flex flex-col gap-3">
      <ChoiceRow label="Раздел" size="xs" items={TOP_TABS} value={topTab} onChange={setTopTab} />
      {topTab === "talents" && <ChoiceRow label="Тип талантов" size="xs" items={SUB_TABS} value={subTab} onChange={setSubTab} />}
      {topTab === "talents" && subTab === "talents_main" && (branchOptions || guildOptions) && (
        <div className="flex flex-wrap gap-4">
          {branchOptions && (
            <AffiliationSelect label="Ветка" options={branchOptions} value={affiliation.branch} onChange={(v) => setTalentAffiliation(classId, "branch", v)} />
          )}
          {guildOptions && (
            <AffiliationSelect label="Гильдия Альмахада" options={guildOptions} value={affiliation.guild} onChange={(v) => setTalentAffiliation(classId, "guild", v)} />
          )}
        </div>
      )}
      <TalentList list={visible} empty="Для этого класса пока нет данных по талантам." />
    </div>
  );
}
