import Fastify from "fastify";
import cors from "@fastify/cors";
import { config } from "./config.js";
import { healthRoutes } from "./routes/health.js";
import { ingestRoutes } from "./routes/ingest.js";
import { telegramRoutes } from "./routes/telegram.js";

export async function buildApp() {
  const app = Fastify({ logger: true });
  await app.register(cors, { origin: config.webOrigins });

  await app.register(healthRoutes, { prefix: "/api" });
  await app.register(ingestRoutes, { prefix: "/api/ingest" });
  await app.register(telegramRoutes, { prefix: "/api/telegram" });

  return app;
}
