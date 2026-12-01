# WS Calc v2

Сайт-калькулятор Warspear: фронтенд + бекенд с точками интеграции для Telegram-бота и внешних источников экипировки.

## Структура

| Часть | Где | Что |
|---|---|---|
| Фронт | `apps/web` | React + Vite (SPA) |
| Бек | `apps/api` | Fastify + TypeScript, приём экипировки, Telegram webhook |
| Общие данные | `packages/game-data` | типы предметов, контракт приёма экипировки (zod) — используются и фронтом, и беком |

## Запуск

```bash
npm install
cp .env.example .env      # задать ключи
npm run dev               # api на :3000, сайт на :5173 (/api проксируется)
npm run typecheck
npm run build
```

## API

| Метод | Путь | Назначение |
|---|---|---|
| GET | `/api/health` | проверка доступности |
| POST | `/api/ingest/equipment` | приём экипировки от внешнего источника |
| POST | `/api/telegram/webhook` | webhook Telegram-бота (только если задан `BOT_TOKEN`) |

### Приём экипировки

Заголовок `Authorization: Bearer <ключ>`, ключи задаются в `INGEST_API_KEYS`. Схема — `packages/game-data/src/ingest.ts`.

```json
{
  "source": "sniffer",
  "capturedAt": "2026-12-01T12:00:00Z",
  "character": { "name": "Имя", "server": "Сервер", "classId": 3, "level": 32 },
  "items": [{ "slot": "cloak", "itemId": 12345, "enchant": 5, "inserts": [678] }]
}
```

Ответы: `202` — принято, `400` — неверный формат (в `issues` список ошибок), `401` — неверный ключ.

### Telegram

Задать `BOT_TOKEN` и `TELEGRAM_WEBHOOK_SECRET`, затем зарегистрировать webhook:

```
https://api.telegram.org/bot<BOT_TOKEN>/setWebhook?url=https://<домен-api>/api/telegram/webhook&secret_token=<TELEGRAM_WEBHOOK_SECRET>
```

## Что дальше

- Postgres (Drizzle) вместо хранилища в памяти в `apps/api/src/routes/ingest.ts`
- Разбор `warspear.pak` в `packages/game-data`: статы, экипировка по типам, предметы; дев-каталог предметов
- Вход на сайт через Telegram Login и выпуск ключей источников в профиле пользователя
