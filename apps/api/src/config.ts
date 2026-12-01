const list = (v: string | undefined) =>
  (v ?? "").split(",").map((s) => s.trim()).filter(Boolean);

export const config = {
  port: Number(process.env.PORT ?? 3000),
  webOrigin: process.env.WEB_ORIGIN ?? "http://localhost:5173",
  ingestApiKeys: new Set(list(process.env.INGEST_API_KEYS)),
  botToken: process.env.BOT_TOKEN || undefined,
  telegramWebhookSecret: process.env.TELEGRAM_WEBHOOK_SECRET || undefined,
};
