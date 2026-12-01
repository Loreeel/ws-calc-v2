/**
 * Справочник предметов из warspear.pak.
 * Типы и подтипы будут уточнены после разбора item_types.csd / item_subtypes.csd / armors.csd.
 */
export type ItemCategory = "equipment" | "item";

export interface GameItem {
  /** ID предмета в игре (как в .pak) */
  id: number;
  name: string;
  category: ItemCategory;
  /** Например "cloak", "armor", "weapon", "pet", "potion", "scroll", "food", "skill_book" */
  type: string;
  iconId?: number;
}
