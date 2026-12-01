import type { FastifyPluginAsync } from "fastify";
import { Bot, webhookCallback } from "grammy";
import { config } from "../config.js";

export const telegramRoutes: FastifyPluginAsync = async (app) => {
  if (!config.botToken) {
    app.log.info("BOT_TOKEN не задан — Telegram-бот выключен");
    return;
  }

  const bot = new Bot(config.botToken);
  bot.command("start", (ctx) => ctx.reply("Привет! Это бот калькулятора Warspear."));

  app.post(
    "/webhook",
    webhookCallback(bot, "fastify", { secretToken: config.telegramWebhookSecret }),
  );

  // Регистрируем вебхук в Telegram при старте, если известен публичный адрес.
  // Ошибка не роняет сервер: API нужен и без бота.
  if (config.publicUrl) {
    const url = `${config.publicUrl}/api/telegram/webhook`;
    app.addHook("onReady", async () => {
      try {
        await bot.api.setWebhook(url, { secret_token: config.telegramWebhookSecret });
        app.log.info(`Вебхук Telegram: ${url}`);
      } catch (e) {
        app.log.error(e, "Не удалось установить вебхук Telegram");
      }
    });
  }
};
