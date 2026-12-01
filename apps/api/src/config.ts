const list = (v: string | undefined) =>
  (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);

export const config = {
  port: Number(process.env.PORT ?? 3000),
  /** Адреса сайта, которым разрешены запросы к API (через запятую) */
  webOrigins: list(process.env.WEB_ORIGIN ?? "http://localhost:5173"),
  ingestApiKeys: new Set(list(process.env.INGEST_API_KEYS)),
  botToken: process.env.BOT_TOKEN || undefined,
  // Telegram принимает в секрете только A-Z a-z 0-9 _ -, а Render генерирует base64: лишнее отбрасываем
  telegramWebhookSecret: (process.env.TELEGRAM_WEBHOOK_SECRET ?? "").replace(/[^A-Za-z0-9_-]/g, "") || undefined,
  /** Публичный адрес API. Если задан вместе с BOT_TOKEN, вебхук Telegram ставится при старте. На Render приходит сам. */
  publicUrl: (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || "").replace(/\/+$/, "") || undefined,
};
