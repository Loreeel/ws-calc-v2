/*
 * Вкладка «Основная»: уровень, ДД экипировки (обычный / продвинутый режим),
 * дополнительные ДД-характеристики и (в dev-режиме) защита.
 * Перенесено из ws-calc/js/ui-stats.js.
 */
import {
  GAME_PARAMS,
  gameParamValue,
  getDamageTypes,
  getEffectiveStats,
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
  const setStat = useCalc((x) => x.setStat);
  return (
    <Field label={def.name + (def.cap != null ? ` (макс. ${def.cap})` : "")} hint={def.note}>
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
          Значения из окна персонажа в игре. При переносе из ddmeter они заполняются сами; учебники калькулятор прибавляет
          сам (вкладка «Навыки и таланты» → «Учебники»), поэтому их прибавка из этих полей вычтена.
        </Hint>
        <StatGrid defs={ATTACK_ROW2.map((id) => findDef(id)!).filter(Boolean)} />
      </section>

      <GameStats />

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

/** Параметры окна персонажа из игры (перенос из ddmeter) и сверка с расчётом */
function GameStats() {
  const state = useCalcState();
  const game = state.gameStats;
  if (!game) return null;
  const eff = getEffectiveStats(state);
  const calcOf: Record<number, number | undefined> = { 0: eff.physPower, 1: eff.magicPower };
  const rows = Object.entries(game)
    .map(([k, raw]) => [Number(k), raw] as const)
    .filter(([k]) => GAME_PARAMS[k])
    .sort((a, b) => a[0] - b[0]);
  const fmt = (k: number, v: number) => (GAME_PARAMS[k]!.percent ? `${Math.round(v * 100) / 100}%` : String(Math.round(v)));
  return (
    <section className="flex flex-col gap-2">
      <SectionTitle>Окно персонажа в игре</SectionTitle>
      <Hint>
        Из переноса ddmeter (с этим комплектом). Сила — для сверки: расчёт калькулятора стоит рядом; разница — то, чего
        калькулятор ещё не учитывает.
      </Hint>
      <ul className="grid gap-x-6 gap-y-0.5 text-sm sm:grid-cols-2">
        {rows.map(([k, raw]) => (
          <li key={k} className="flex justify-between gap-3">
            <span className="text-muted-foreground">{GAME_PARAMS[k]!.name}</span>
            <span className="tabular-nums">
              {fmt(k, gameParamValue(k, raw))}
              {calcOf[k] != null && <span className="ml-2 text-xs text-muted-foreground">расчёт {Math.round(calcOf[k]!)}</span>}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
