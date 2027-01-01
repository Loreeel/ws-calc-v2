/* Свой питомец: выбор и список того, что он прибавляет (state.pet, @wscalc/calc pet.ts) */
import { PET_EFFECTS, petById, petHelps, PETS, petSkillText, PET_SKILLS } from "@wscalc/calc";
import { GameIcon } from "@/components/GameIcon";
import { PixelSelect } from "@/components/form";
import { useCalc, useCalcState } from "@/state/store";

const OPTIONS: [number, string][] = [
  [0, "Без питомца"],
  ...PETS.filter((p) => petHelps(p)).map((p): [number, string] => [p.id, p.name]),
  ...PETS.filter((p) => !petHelps(p)).map((p): [number, string] => [p.id, `${p.name} (урон не прибавляет)`]),
];

export function PetPicker() {
  const state = useCalcState();
  const setPet = useCalc((x) => x.setPet);
  const pet = petById(state.pet);
  return (
    <div className="surface flex flex-col gap-2 p-2">
      <div className="flex items-center gap-2">
        <GameIcon id={pet?.id} size={32} className="rounded-sm" />
        <PixelSelect className="w-full max-w-72" aria-label="Свой питомец" value={pet?.id ?? 0} options={OPTIONS} onChange={(id) => setPet(id || null)} />
      </div>
      {pet?.skills.map(([id, level]) => {
        const e = PET_EFFECTS[id];
        return (
          <div key={id} className={e ? "text-xs" : "text-xs text-muted-foreground"}>
            <span className="font-medium">{PET_SKILLS[id]?.name}.</span> {petSkillText(id, level)}{" "}
            <span className="text-muted-foreground">{e ? (e.timed ? "Считается в «Оптимизаторе»." : "Считается везде.") : "На расчёт не влияет."}</span>
          </div>
        );
      })}
    </div>
  );
}
