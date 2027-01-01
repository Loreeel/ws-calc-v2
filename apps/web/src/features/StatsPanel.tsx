/*
 * Вкладка «Основная»: уровень, ДД экипировки (обычный / продвинутый режим),
 * дополнительные ДД-характеристики и (в dev-режиме) защита.
 * Перенесено из ws-calc/js/ui-stats.js.
 */
import {
  getDamageTypes,
  isPlayerTarget,
  WS_DAMAGE_GRID,
  WS_STATS,
  type DamageGridCell,
  type DamageType,
  type StatDef,
} from "@wscalc/calc";
import { ChoiceRow, Field, Hint, NumberField, PixelSelect, SectionTitle } from "@/components/form";
import { useCalc, useCalcState } from "@/state/store";
import { cn } from "@/lib/utils";

/** Ряд 2 группы «Атака» — не зависит от типа урона класса */
const ATTACK_ROW2 = ["penetrationPower", "skillPower", "critDamagePower", "autoAttackPower", "depthsWrath"];

const TYPE_SHORT: Record<DamageType, string> = { physical: "Физ.", magic: "Маг." };
const TYPE_NAMES: Record<DamageType, string> = { physical: "физ.", magic: "маг." };

const allDefs: StatDef[] = [...WS_STATS.meta, ...WS_STATS.attack, ...WS_STATS.defense];
const findDef = (id: string) => allDefs.find((d) => d.id === id);

function StatField({ def }: { def: StatDef }) {
  const value = useCalcState().stats[def.id];
  const derived = useCalcState().derivedStats?.[def.id];
  const setStat = useCalc((x) => x.setStat);
  const auto = derived ? `Калькулятор сам прибавит ${Math.round(derived * 100) / 100} от экипировки и деревьев (вкладка «Параметры»).` : undefined;
  return (
    <Field label={def.name + (def.cap != null ? ` (макс. ${def.cap})` : "")} hint={[def.note, auto].filter(Boolean).join(" ") || undefined}>
      {(id) => (
        <NumberField
          id={id}
          value={value ?? def.default ?? 0}
          min={def.min}
          max={def.cap ?? def.max}
          onChange={(v) => setStat(def.id, v)}
        />
      )}
    </Field>
  );
}

function StatGrid({ defs }: { defs: StatDef[] }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-3">
      {defs.map((d) => (
        <StatField key={d.id} def={d} />
      ))}
    </div>
  );
}

/**
 * Ячейка сетки ДД, привязана к слоту экипировки.
 * locked — слот не даёт ДД (напр. Шлем); magicOnly — ДД только у классов с магическим уроном.
 * Для классов с двумя типами урона — выбор типа на каждую ячейку (кроме magicOnly).
 * mode "choice" — выбор фикс./% ДД; "dual" — оба поля сразу; "fixed" — только число.
 */
function GridCell({ cell, damageTypes }: { cell: DamageGridCell; damageTypes: DamageType[] }) {
  const cfg = useCalcState().damageGrid[cell.id]!;
  const setCell = useCalc((x) => x.setDamageGridCell);
  const unavailable = cell.locked || (cell.magicOnly && !damageTypes.includes("magic"));
  const title = cell.locked
    ? "В этом слоте не бывает ДД"
    : unavailable
      ? "Доступно только классам с магическим уроном"
      : undefined;

  return (
    <div className={cn("flex min-w-0 flex-col gap-1", unavailable && "opacity-40")} title={title}>
      <span className="truncate text-xs text-muted-foreground">{cell.name || "—"}</span>
      {unavailable ? (
        <NumberField value={0} onChange={() => {}} disabled aria-label={cell.name ?? "пустой слот"} />
      ) : (
        <div className="flex gap-1">
          {!cell.magicOnly && damageTypes.length > 1 && (
            <PixelSelect
              aria-label={`${cell.name}: тип урона`}
              className="w-[4.75rem] shrink-0"
              value={cfg.type}
              options={damageTypes.map((t) => [t, TYPE_SHORT[t]] as const)}
              onChange={(type) => setCell(cell.id, { type })}
            />
          )}
          {cell.mode === "dual" ? (
            <>
              <NumberField aria-label={`${cell.name}: фикс.`} title="Фикс." value={cfg.value} onChange={(v) => setCell(cell.id, { value: v })} />
              <NumberField aria-label={`${cell.name}: %`} title="%" value={cfg.percentValue} onChange={(v) => setCell(cell.id, { percentValue: v })} />
            </>
          ) : (
            <>
              {cell.mode === "choice" && (
                <PixelSelect
                  aria-label={`${cell.name}: режим`}
                  className="w-[4.75rem] shrink-0"
                  value={cfg.mode}
                  options={[["fixed", "Фикс."], ["percent", "%"]] as const}
                  onChange={(mode) => setCell(cell.id, { mode })}
                />
              )}
              <NumberField aria-label={cell.name ?? ""} value={cfg.value} onChange={(v) => setCell(cell.id, { value: v })} />
            </>
          )}
        </div>
      )}
    </div>
  );
}

function EquipmentAggregate({ damageTypes }: { damageTypes: DamageType[] }) {
  const agg = useCalcState().equipmentAggregate;
  const setAgg = useCalc((x) => x.setEquipmentAggregate);
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-3">
      {damageTypes.map((type) => {
        const suffix = damageTypes.length > 1 ? ` (${TYPE_NAMES[type]})` : "";
        return [
          <Field key={type + "f"} label={"Фиксированный урон экипировки" + suffix}>
            {(id) => <NumberField id={id} value={agg[type].fixed} onChange={(v) => setAgg(type, { fixed: v })} />}
          </Field>,
          <Field key={type + "p"} label={"% ДД экипировки" + suffix}>
            {(id) => <NumberField id={id} value={agg[type].percent} onChange={(v) => setAgg(type, { percent: v })} />}
          </Field>,
        ];
      })}
    </div>
  );
}

export function StatsPanel() {
  const state = useCalcState();
  const setEquipmentMode = useCalc((x) => x.setEquipmentMode);
  const damageTypes = getDamageTypes(state.classId);

  return (
    <div className="flex flex-col gap-4">
      <StatGrid defs={WS_STATS.meta} />

      <section className="flex flex-col gap-2">
        <SectionTitle
          aside={
            <ChoiceRow
              label="Режим ввода экипировки"
              size="xs"
              items={[
                { id: "basic", label: "Обычный" },
                { id: "advanced", label: "Продвинутый" },
              ]}
              value={state.equipmentMode}
              onChange={setEquipmentMode}
            />
          }
        >
          Экипировка
        </SectionTitle>
        {state.equipmentMode === "basic" ? (
          <EquipmentAggregate damageTypes={damageTypes} />
        ) : (
          <div className="grid grid-cols-3 gap-x-3 gap-y-2">
            {WS_DAMAGE_GRID.map((cell) => (
              <GridCell key={cell.id} cell={cell} damageTypes={damageTypes} />
            ))}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-2">
        <SectionTitle>
          <span className="inline-flex items-center gap-1">Дополнительные ДД характеристики</span>
        </SectionTitle>
        <Hint>
          Только то, чего калькулятор не знает сам (баф, временный эффект и т. п.). Экипировку, деревья талантов, учебники
          и навыки гильдии он считает сам — итог и разбор по источникам на вкладке «Параметры».
        </Hint>
        <StatGrid defs={[...ATTACK_ROW2, ...(isPlayerTarget(state.targetId) ? ["ferocity"] : [])].map((id) => findDef(id)!).filter(Boolean)} />
      </section>

      {state.envMode === "dev" && (
        <section className="flex flex-col gap-2">
          <SectionTitle>Защита</SectionTitle>
          <Hint>Функционал не откалиброван, значения ориентировочные (dev-режим).</Hint>
          <StatGrid defs={WS_STATS.defense} />
        </section>
      )}
    </div>
  );
}
