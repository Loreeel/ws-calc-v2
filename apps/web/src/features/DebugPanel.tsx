/*
 * Debug: сверка формулы с реальным уроном из игры. Перенесено из ws-calc/js/ui-debug.js.
 * Пока сверяет только заглушки physicalDamage/magicDamage.
 */
import { useState } from "react";
import { magicDamage, physicalDamage, type Target } from "@wscalc/calc";
import { Button } from "@/components/ui/button";
import { Field, Hint, NumberField } from "@/components/form";

const FIELDS = [
  { id: "physPower", label: "Physical Power атакующего", def: 100 },
  { id: "physPenetration", label: "Physical Penetration, %", def: 0 },
  { id: "magicPower", label: "Magic Power атакующего", def: 100 },
  { id: "magicPenetration", label: "Magic Penetration, %", def: 0 },
  { id: "targetDefMod", label: "Модификатор типа цели (defMod, заглушка)", def: 1 },
  { id: "targetResMod", label: "Модификатор типа цели (resMod, заглушка)", def: 1 },
] as const;

export function DebugPanel() {
  const [v, setV] = useState<Record<string, number>>(() => Object.fromEntries(FIELDS.map((f) => [f.id, f.def])));
  const [observed, setObserved] = useState<{ phys: string; magic: string }>({ phys: "", magic: "" });
  const [result, setResult] = useState<string | null>(null);

  const run = () => {
    const attacker = { physPower: v.physPower!, physPenetration: v.physPenetration!, magicPower: v.magicPower!, magicPenetration: v.magicPenetration! };
    const target = { defMod: v.targetDefMod, resMod: v.targetResMod } as Target;
    const calcPhys = physicalDamage(attacker, target);
    const calcMagic = magicDamage(attacker, target);
    const lines = ["Расчёт (физ.): " + calcPhys];
    if (observed.phys !== "") lines.push(`Реальный (физ.): ${Number(observed.phys) || 0}  |  разница: ${calcPhys - (Number(observed.phys) || 0)}`);
    lines.push("", "Расчёт (маг.): " + calcMagic);
    if (observed.magic !== "") lines.push(`Реальный (маг.): ${Number(observed.magic) || 0}  |  разница: ${calcMagic - (Number(observed.magic) || 0)}`);
    setResult(lines.join("\n"));
  };

  return (
    <div className="flex flex-col gap-3">
      <Hint>Введите реальные значения из игры (свои и цели) и урон из лога — калькулятор сверит их со своим расчётом.</Hint>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-3">
        {FIELDS.map((f) => (
          <Field key={f.id} label={f.label}>
            {(id) => <NumberField id={id} value={v[f.id]!} onChange={(n) => setV((p) => ({ ...p, [f.id]: n }))} />}
          </Field>
        ))}
        {(["phys", "magic"] as const).map((k) => (
          <Field key={k} label={k === "phys" ? "Реальный физ. урон из игры" : "Реальный маг. урон из игры"}>
            {(id) => (
              <input
                id={id}
                type="number"
                className="pixel-inset h-9 w-full px-1 text-sm outline-none focus-visible:outline-2 focus-visible:outline-ring"
                value={observed[k]}
                onChange={(e) => setObserved((p) => ({ ...p, [k]: e.target.value }))}
              />
            )}
          </Field>
        ))}
      </div>
      <div>
        <Button onClick={run}>Сравнить с формулой</Button>
      </div>
      {result && <pre className="pixel-inset p-1 font-sans text-sm whitespace-pre-wrap">{result}</pre>}
    </div>
  );
}
