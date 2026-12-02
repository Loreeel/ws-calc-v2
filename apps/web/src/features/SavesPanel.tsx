/*
 * Сохранённые сборки и сравнение двух сборок. Перенесено из ws-calc/js/ui-saves.js
 * и js/ui-compare.js. Сравнение считает ЧУЖУЮ сборку, не трогая текущую сессию.
 */
import { useMemo, useState } from "react";
import {
  getCritDamageMultiplier,
  getDepthsWrathMultiplier,
  getEffectiveStats,
  getSkillDamageBreakdown,
  getTarget,
  mergeWithDefaults,
  normalizeForClass,
  WS_CLASSES,
} from "@wscalc/calc";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Hint, PixelSelect } from "@/components/form";
import { critDamage } from "@/lib/tooltips";
import { addBuild, removeBuild, updateBuild, useBuilds, type SavedBuild } from "@/state/builds";
import { useCalc, useCalcState } from "@/state/store";
import { Summary } from "./ResultsPanel";
import { TransferButton } from "./transfer/TransferDialog";

const snapshotOf = (x: unknown) => JSON.parse(JSON.stringify(x));

export function SavesPanel() {
  const state = useCalcState();
  const restore = useCalc((x) => x.restore);
  const builds = useBuilds();
  const [name, setName] = useState("");

  return (
    <div className="flex flex-col gap-3">
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          addBuild(name.trim() || "Сборка " + new Date().toLocaleString(), snapshotOf(state));
          setName("");
        }}
      >
        <Input className="min-w-48 flex-1" placeholder="Название сборки" aria-label="Название сборки" value={name} onChange={(e) => setName(e.target.value)} />
        <Button type="submit">Сохранить текущую</Button>
        <CompareDialog builds={builds} />
        <TransferButton />
      </form>

      {builds.length === 0 ? (
        <Hint>Пока нет сохранённых сборок.</Hint>
      ) : (
        <ul className="surface px-2">
          {builds.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center gap-2 border-b py-2 last:border-0">
              <span className="min-w-0 flex-1 truncate font-medium text-sm" title={b.savedAt ? "Сохранено: " + new Date(b.savedAt).toLocaleString() : undefined}>
                {b.name}
              </span>
              <Button size="xs" variant="secondary" onClick={() => restore(b.data)}>Загрузить</Button>
              <Button size="xs" variant="secondary" title="Перезаписать эту сборку текущими данными" onClick={() => updateBuild(b.id, snapshotOf(state))}>
                Обновить
              </Button>
              <Button size="xs" variant="destructive" onClick={() => removeBuild(b.id)}>Удалить</Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function CompareColumn({ builds }: { builds: SavedBuild[] }) {
  const [id, setId] = useState("");
  const build = builds.find((b) => b.id === id);

  const computed = useMemo(() => {
    if (!build) return null;
    const state = mergeWithDefaults(build.data);
    normalizeForClass(state);
    if (!state.classId) return { state, eff: null };
    return { state, eff: getEffectiveStats(state) };
  }, [build]);

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <PixelSelect
        aria-label="Сборка для сравнения"
        value={id}
        options={[["", "— выберите сборку —"], ...builds.map((b) => [b.id, b.name] as const)]}
        onChange={setId}
      />
      {!computed ? (
        <Hint>Выберите сборку выше.</Hint>
      ) : !computed.eff ? (
        <Hint>В этой сборке не выбран класс.</Hint>
      ) : (
        <>
          <p className="font-medium text-sm text-primary">{WS_CLASSES.find((c) => c.id === computed.state.classId)?.name}</p>
          <Summary state={computed.state} eff={computed.eff} withTooltips={false} />
          <CompareSkills state={computed.state} eff={computed.eff} />
        </>
      )}
    </div>
  );
}

function CompareSkills({ state, eff }: { state: ReturnType<typeof mergeWithDefaults>; eff: ReturnType<typeof getEffectiveStats> }) {
  const skills = WS_CLASSES.find((c) => c.id === state.classId)?.skills ?? [];
  if (skills.length === 0) return null;
  const target = getTarget(state.targetId);
  const rows: { key: string; name: string; dmg: number; crit: number | null; sub: boolean }[] = [];

  skills.forEach((skill) => {
    const cfg = state.skillsConfig[skill.id] || { level: 1, relics: [] };
    const b = getSkillDamageBreakdown(skill, eff, target, cfg, state);
    if (b.mirrors) {
      rows.push({ key: skill.id, name: skill.name, dmg: 0, crit: null, sub: false });
      b.mirrors.forEach((m) =>
        rows.push({
          key: skill.id + m.skillId,
          name: m.name,
          dmg: m.final,
          crit: m.final * getCritDamageMultiplier(state) * getDepthsWrathMultiplier(state),
          sub: true,
        }),
      );
      return;
    }
    rows.push({ key: skill.id, name: skill.name, dmg: b.final, crit: critDamage(b.final, state, skill.id), sub: false });
    if (b.secondary) rows.push({ key: skill.id + "2", name: b.secondary.label || "Доп. источник урона", dmg: b.secondary.final, crit: null, sub: true });
  });

  return (
    <ul className="flex flex-col text-sm">
      {rows.map((r) => (
        <li key={r.key} className="flex items-baseline gap-2 border-b py-1 last:border-0">
          <span className={r.sub ? "flex-1 pl-3 text-xs text-muted-foreground" : "flex-1"}>{r.sub ? "↳ " : ""}{r.name}</span>
          <span className="font-bold tabular-nums text-primary">{Math.round(r.dmg)}</span>
          {r.crit != null && <span className="w-20 text-right text-xs tabular-nums text-rarity-legendary">крит: {Math.round(r.crit)}</span>}
        </li>
      ))}
    </ul>
  );
}

function CompareDialog({ builds }: { builds: SavedBuild[] }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="secondary">Сравнить сборки</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="font-medium text-xl text-primary">Сравнение сборок</DialogTitle>
          <DialogDescription>Сборки считаются отдельно — текущая сессия не меняется.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 md:grid-cols-2">
          <CompareColumn builds={builds} />
          <CompareColumn builds={builds} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
