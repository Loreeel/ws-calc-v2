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
};
