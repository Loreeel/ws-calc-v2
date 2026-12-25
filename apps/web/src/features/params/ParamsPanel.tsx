/*
 * Вкладка «Параметры»: параметры персонажа, которые калькулятор считает сам, с разбором по источникам
 * (экипировка, серии, деревья, таланты, учебники, гильдия, бафы, ручные поля «Основной»).
 */
import { useMemo, useState } from "react";
import { characterParamLines, characterParams, SOURCE_LABEL, type ParamDef, type ParamLine, type ParamTotal } from "@wscalc/calc";
import { Hint, PixelCheckbox, SectionTitle } from "@/components/form";
import { useGameTrees } from "@/data/game";
import { useCalcState } from "@/state/store";
import { cn } from "@/lib/utils";
import { useEquipment } from "../equipment/data";
import { externalParamLines } from "./derived";
import { skillPlusBonuses } from "./skill-plus";

const GROUPS: [ParamDef["group"], string][] = [
  ["attack", "Атака"],
  ["defense", "Защита"],
  ["other", "Прочее"],
];

const round2 = (v: number) => Math.round(v * 100) / 100;
const fmtValue = (def: ParamDef, v: number) => (def.percent ? `${round2(v)}%` : String(Math.round(v)));
const fmtLine = (def: ParamDef, l: ParamLine) => {
  if (l.source === "power") return String(Math.round(l.value));
  const sign = l.value < 0 ? "−" : "+";
  const abs = Math.abs(l.value);
  return l.multiplier || def.percent ? `${sign}${round2(abs)}%` : `${sign}${round2(abs)}`;
};

function ParamRow({ total }: { total: ParamTotal }) {
  const { def, value, lines, approx } = total;
  const over = def.cap != null && value > def.cap;
  return (
    <li>
      <details className="group rounded-sm open:bg-muted/40">
        <summary className="flex cursor-pointer list-none items-baseline justify-between gap-3 px-1.5 py-1 text-sm hover:bg-muted/40 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 truncate text-muted-foreground">
            <span className="mr-1 inline-block w-3 text-xs transition-transform group-open:rotate-90">›</span>
            {def.name}
          </span>
          <span className={cn("shrink-0 tabular-nums", over && "text-destructive")} title={over ? `Выше предела игры (${def.cap}%)` : undefined}>
            {approx && <span title="Часть значений приближённая">≈</span>}
            {fmtValue(def, value)}
            {def.cap != null && <span className="ml-1 text-xs text-muted-foreground">/ {def.cap}%</span>}
          </span>
        </summary>
        <ul className="flex flex-col gap-0.5 px-1.5 pt-0.5 pb-1.5 pl-6 text-xs">
          {lines.map((l, i) => (
            <li key={i} className={cn("flex justify-between gap-3", l.source !== "power" && (def.id === "physPower" || def.id === "magicPower") && "opacity-70")}>
              <span className="min-w-0">
                <span className="text-muted-foreground">{SOURCE_LABEL[l.source]}:</span> {l.label}
              </span>
              <span className="shrink-0 tabular-nums">
                {l.approx && "≈"}
                {fmtLine(def, l)}
              </span>
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
}

export function ParamsPanel() {
  const state = useCalcState();
  const { idx, error } = useEquipment();
  const trees = useGameTrees();
  const [all, setAll] = useState(false);
  const { totals, unknown } = useMemo(() => {
    const ext = externalParamLines(state, idx);
    return { totals: characterParams(characterParamLines(state, ext.lines)), unknown: [...ext.unknown, ...skillPlusBonuses(state).unknown] };
  }, [state, idx, trees.ready]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <Hint>
          Считается калькулятором: экипировка, серии, деревья талантов, таланты, учебники, навыки гильдии, бафы и ручные
          поля «Основной». Базовых значений класса и уровня в расчёте нет — числа меньше, чем в окне игры, на эту базу.
          Нажмите на параметр, чтобы увидеть, откуда он взялся.
        </Hint>
        <label className="flex shrink-0 cursor-pointer items-center gap-2 text-sm">
          <PixelCheckbox aria-label="Показать все параметры" checked={all} onChange={setAll} />
          <span>Все параметры</span>
        </label>
      </div>
      {!idx && <Hint>{error ? `Справочник экипировки не загрузился: ${error}` : "Загрузка справочника экипировки…"}</Hint>}

      <div className="grid gap-x-6 gap-y-4 md:grid-cols-2">
        {GROUPS.map(([group, title]) => {
          const rows = totals.filter((t) => t.def.group === group && (all || t.lines.length > 0));
          if (!rows.length) return null;
          return (
            <section key={group} className="flex min-w-0 flex-col gap-1">
              <SectionTitle>{title}</SectionTitle>
              <ul className="flex flex-col">
                {rows.map((t) => (
                  <ParamRow key={t.def.id} total={t} />
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      {unknown.length > 0 && (
        <Hint>
          Значений этих узлов нет в справочнике сайта, они не учтены: {unknown.join("; ")}.
        </Hint>
      )}
    </div>
  );
}
