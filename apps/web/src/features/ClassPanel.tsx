import { WS_CLASSES, WS_FACTIONS, WS_UNIONS } from "@wscalc/calc";
import { ChoiceRow } from "@/components/form";
import { useCalc, useCalcState } from "@/state/store";

const factionsOf = (unionId: string) => WS_FACTIONS.filter((f) => f.union === unionId);
const classesOf = (factionId: string) => WS_CLASSES.filter((c) => c.faction === factionId);

/**
 * Союз → фракция → класс. Выбор союза или фракции сразу выбирает первый класс в ней
 * (как в старом сайте), поэтому союз и фракция всегда выводятся из выбранного класса.
 */
export function ClassPanel() {
  const classId = useCalcState().classId;
  const selectClass = useCalc((x) => x.selectClass);

  const cls = WS_CLASSES.find((c) => c.id === classId) ?? WS_CLASSES[0]!;
  const faction = WS_FACTIONS.find((f) => f.id === cls.faction)!;

  return (
    <div className="flex flex-col gap-2">
      <ChoiceRow
        label="Союз"
        size="xs"
        items={WS_UNIONS.map((u) => ({ id: u.id, label: u.name }))}
        value={faction.union}
        onChange={(unionId) => selectClass(classesOf(factionsOf(unionId)[0]!.id)[0]!.id)}
      />
      <ChoiceRow
        label="Фракция"
        size="xs"
        items={factionsOf(faction.union).map((f) => ({ id: f.id, label: f.name }))}
        value={faction.id}
        onChange={(factionId) => selectClass(classesOf(factionId)[0]!.id)}
      />
      <ChoiceRow
        label="Класс"
        items={classesOf(faction.id).map((c) => ({ id: c.id, label: c.name, title: c.role }))}
        value={classId}
        onChange={selectClass}
      />
    </div>
  );
}
