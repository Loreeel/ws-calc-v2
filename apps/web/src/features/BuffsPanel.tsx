/*
 * Вкладка «Бафы». Перенесено из ws-calc/js/ui-buffs.js.
 * Зелье (один эффект), Свиток (фикс./%, один тип урона), Гильдия, Замок, Битва — на
 * физ. и маг. ДД; Группа — независимые бафы союзников.
 */
import type { ReactNode } from "react";
import { getDamageTypes, WS_GROUP_BUFFS, WS_POTION_OPTIONS, type DamageType } from "@wscalc/calc";
import { NumberField, PixelCheckbox, PixelSelect, SectionTitle, Stepper } from "@/components/form";
import { useCalc, useCalcState } from "@/state/store";

const TYPE_LABELS: Record<DamageType, string> = { physical: "Физический", magic: "Магический" };
const GROUP_BUFF_KIND_LABELS: Record<string, string> = {
  bothPower: "физ. + маг. ДД",
  critDamage: "крит. урона",
  skillPower: "силы навыков",
  penetrationPower: "пробивной способности",
  autoAttackPower: "силы автоатаки",
};

function Row({ name, children, suffix }: { name: ReactNode; children?: ReactNode; suffix?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-b-2 border-black/30 py-2 last:border-0">
      <span className="w-20 shrink-0 font-heading text-sm">{name}</span>
      {children}
      {suffix && <span className="text-xs text-muted-foreground">{suffix}</span>}
    </div>
  );
}

export function BuffsPanel() {
  const state = useCalcState();
  const setBuffInput = useCalc((x) => x.setBuffInput);
  const damageTypes = getDamageTypes(state.classId);
  const b = state.buffInputs;

  const potionOptions = WS_POTION_OPTIONS.filter(
    (o) => o.kind !== "power" || (o.damageType && damageTypes.includes(o.damageType)),
  ).map((o) => [o.id, o.name] as const);

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-1">
        <SectionTitle>Основные</SectionTitle>
        <div className="pixel-inset px-2">
          <Row name="Зелье">
            <PixelSelect className="w-48" aria-label="Зелье" value={b.potion.optionId || "none"} options={potionOptions} onChange={(optionId) => setBuffInput("potion", { optionId })} />
          </Row>
          <Row name="Свиток">
            {damageTypes.length > 1 && (
              <PixelSelect
                className="w-32"
                aria-label="Свиток: тип урона"
                value={b.scroll.type}
                options={damageTypes.map((t) => [t, TYPE_LABELS[t]] as const)}
                onChange={(type) => setBuffInput("scroll", { type })}
              />
            )}
            <PixelSelect
              className="w-40"
              aria-label="Свиток: режим"
              value={b.scroll.mode}
              options={[["percent", "% ДД"], ["fixed", "Фиксированный ДД"]] as const}
              onChange={(mode) => setBuffInput("scroll", { mode })}
            />
            <NumberField
              className="w-24"
              aria-label="Свиток: значение"
              value={b.scroll.value}
              onChange={(value) => setBuffInput("scroll", { value })}
            />
          </Row>
          <Row name="Гильдия" suffix="физ. + маг. ДД">
            <PixelSelect
              className="w-24"
              aria-label="Гильдия"
              value={b.guild.percent}
              options={[[0, "Нет"], [3, "3%"], [6, "6%"], [10, "10%"]] as const}
              onChange={(percent) => setBuffInput("guild", { percent })}
            />
          </Row>
          <Row name="Замок" suffix="× 1.5% физ. + маг. ДД">
            <Stepper label="Замок: стаки" value={b.castle.stacks || 0} min={0} max={5} onChange={(stacks) => setBuffInput("castle", { stacks })} />
          </Row>
          <label className="flex cursor-pointer flex-wrap items-center gap-2 py-2">
            <PixelCheckbox aria-label="Битва" checked={b.battle.active} onChange={(active) => setBuffInput("battle", { active })} />
            <span className="font-heading text-sm">Битва</span>
            <span className="text-xs text-muted-foreground">+10% физ. + маг. ДД</span>
          </label>
        </div>
      </section>

      <section className="flex flex-col gap-1">
        <SectionTitle>Группа</SectionTitle>
        <div className="pixel-inset px-2">
          {WS_GROUP_BUFFS.map((buff) => {
            const suffix =
              buff.kind === "unmodeled"
                ? buff.note || "эффект пока не учитывается в расчёте"
                : `+${buff.percent}% ${GROUP_BUFF_KIND_LABELS[buff.kind] || buff.kind}`;
            return (
              <label key={buff.id} className="flex cursor-pointer items-start gap-2 border-b-2 border-black/30 py-2 last:border-0" title={buff.note}>
                <PixelCheckbox
                  aria-label={buff.name}
                  checked={!!b.groupBuffs[buff.id]}
                  onChange={(on) => setBuffInput("groupBuffs", { [buff.id]: on })}
                />
                <span className="min-w-0 flex-1">
                  <span className="block font-heading text-sm">{buff.name}</span>
                  <span className={buff.kind === "unmodeled" ? "block text-xs text-muted-foreground/70 italic" : "block text-xs text-accent-foreground"}>
                    {suffix}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </section>
    </div>
  );
}

