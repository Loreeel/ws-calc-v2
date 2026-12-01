/*
 * Вкладка «Навыки и таланты». Перенесено из ws-calc/js/ui-talents.js.
 *
 * Верхний уровень: Навыки / Таланты / Кладбище Кораблей / Золотые пески (по talent.category);
 * внутри «Талантов» — Основные / Малые. Для Мага — два НЕЗАВИСИМЫХ фильтра: ветка и
 * гильдия Альмахада (видны на «Основных», применяются к Основным и Малым).
 */
import { useState } from "react";
import {
  getMissingHpForTalent,
  getMissingHpStackPercent,
  getMissingHpStacks,
  getPlayerCountPercent,
  getTalentPercentValue,
  WS_TALENTS,
  type CalcState,
  type Talent,
} from "@wscalc/calc";
import { ChoiceRow, Hint, NumberField, PixelCheckbox, PixelSelect, Stepper } from "@/components/form";
import { useCalc, useCalcState } from "@/state/store";

type TopTab = "skills" | "talents" | "ship_graveyard" | "golden_sands";
type SubTab = "talents_main" | "talents_minor";

const TOP_TABS: { id: TopTab; label: string }[] = [
  { id: "skills", label: "Навыки" },
  { id: "talents", label: "Таланты" },
  { id: "ship_graveyard", label: "Кладбище Кораблей" },
  { id: "golden_sands", label: "Золотые пески" },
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
      <span className="font-heading text-xs text-muted-foreground">{label}</span>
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
    result = `+${round2(percent)}%` + (percent >= eff.cap! ? " (потолок)" : "");
  }

  return (
    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <NumberField
        className="h-8 w-20"
        aria-label={`${t.name}: ${label}`}
        min={0}
        max={eff.type === "playerCountBothPowerPercent" ? undefined : 100}
        value={value}
        disabled={disabled}
        onChange={(v) => setTalentInput(t.id, v)}
      />
      <span className="tabular-nums text-accent-foreground">{result}</span>
    </div>
  );
}

function TalentRow({ t, list }: { t: Talent; list: Talent[] }) {
  const state = useCalcState();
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
    (t.effect.type === "missingHpStackStatPercent" ||
      t.effect.type === "targetHpBelowDamagePercent" ||
      t.effect.type === "playerCountBothPowerPercent");

  return (
    <div className="flex items-start gap-3 border-b-2 border-black/30 py-2 last:border-0">
      <PixelCheckbox
        aria-label={t.name}
        checked={level > 0}
        onChange={(on) => setTalentLevel(t.id, on ? t.defaultLevel || 1 : 0)}
      />
      <div className="min-w-0 flex-1">
        <div className="font-heading text-sm leading-tight">{t.name}</div>
        {description && <div className="text-xs text-muted-foreground">{description}</div>}
        {t.note && <div className="text-xs text-rarity-legendary/80 italic">{t.note}</div>}
        {needsInput && <TalentInput t={t} list={list} state={state} level={level} />}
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

export function TalentsPanel() {
  const state = useCalcState();
  const setTalentAffiliation = useCalc((x) => x.setTalentAffiliation);
  const [topTab, setTopTab] = useState<TopTab>("skills");
  const [subTab, setSubTab] = useState<SubTab>("talents_main");

  const classId = state.classId;
  if (!classId) return <Hint>Сначала выберите класс.</Hint>;

  const all = WS_TALENTS[classId] || [];
  const category = topTab === "talents" ? subTab : topTab;
  let visible = all.filter((t) => categoryOf(t) === category);

  const branchOptions = CLASS_BRANCH_OPTIONS[classId];
  const guildOptions = CLASS_GUILD_OPTIONS[classId];
  const affiliation = state.talentAffiliation[classId] || {};
  if (topTab === "talents" && (branchOptions || guildOptions)) {
    const branch = affiliation.branch || null;
    const guild = affiliation.guild || null;
    // Видны общие таланты (без branch) и таланты выбранной ветки ИЛИ выбранной гильдии
    visible = visible.filter((t) => {
      if (!t.branch) return true;
      const branches = Array.isArray(t.branch) ? t.branch : [t.branch];
      return branches.includes(branch as string) || branches.includes(guild as string);
    });
  }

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

      {visible.length === 0 ? (
        <Hint>Для этого класса пока нет данных по талантам.</Hint>
      ) : (
        <div className="pixel-inset px-2">
          {visible
            .filter((t) => !t.subTalentOf)
            .map((t) => (
              <TalentRow key={t.id} t={t} list={visible} />
            ))}
        </div>
      )}
    </div>
  );
}
