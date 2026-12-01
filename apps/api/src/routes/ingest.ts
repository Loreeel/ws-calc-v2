import type { FastifyPluginAsync } from "fastify";
import { equipmentIngestSchema, type EquipmentIngest } from "@wscalc/game-data";
import { config } from "../config.js";

// Временное хранилище в памяти. Заменить на Postgres.
const latestByCharacter = new Map<string, EquipmentIngest>();

export const ingestRoutes: FastifyPluginAsync = async (app) => {
  app.addHook("onRequest", async (req, reply) => {
    const key = req.headers.authorization?.replace(/^Bearer\s+/i, "");
    if (!key || !config.ingestApiKeys.has(key)) {
      return reply.code(401).send({ error: "invalid api key" });
    }
  });

  app.post("/equipment", async (req, reply) => {
    const parsed = equipmentIngestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "invalid payload", issues: parsed.error.issues });
    }
    const data = parsed.data;
    const key = `${data.character.server ?? ""}/${data.character.name}`.toLowerCase();
    latestByCharacter.set(key, data);
    return reply.code(202).send({ accepted: true, items: data.items.length });
  });
};
