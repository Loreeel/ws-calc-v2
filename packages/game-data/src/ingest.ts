import { z } from "zod";

/**
 * Контракт приёма экипировки от внешнего источника (сниффер, бот и т. п.).
 * POST /api/ingest/equipment, заголовок Authorization: Bearer <ключ>.
 */
export const equippedItemSchema = z.object({
  /** Слот персонажа. Список слотов уточним после разбора .pak */
  slot: z.string().min(1),
  /** ID предмета в игре (как в .pak) */
  itemId: z.number().int().nonnegative(),
  /** Уровень заточки, если известен */
  enchant: z.number().int().nonnegative().optional(),
  /** ID вставленных кристаллов/рун, если известны */
  inserts: z.array(z.number().int().nonnegative()).optional(),
});

export const equipmentIngestSchema = z.object({
  /** Имя источника, например "sniffer" */
  source: z.string().min(1).max(64),
  /** Время снимка, ISO 8601 */
  capturedAt: z.string().datetime(),
  character: z.object({
    name: z.string().min(1).max(64),
    server: z.string().max(64).optional(),
    classId: z.number().int().nonnegative().optional(),
    level: z.number().int().positive().optional(),
  }),
  items: z.array(equippedItemSchema).max(64),
});

export type EquippedItem = z.infer<typeof equippedItemSchema>;
export type EquipmentIngest = z.infer<typeof equipmentIngestSchema>;
