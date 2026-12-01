# WS Calc v2

Сайт-калькулятор Warspear: фронтенд + бекенд с точками интеграции для Telegram-бота и внешних источников экипировки.

## Структура

| Часть | Где | Что |
|---|---|---|
| Фронт | `apps/web` | React + Vite (SPA) |
| Бек | `apps/api` | Fastify + TypeScript, приём экипировки, Telegram webhook |
| Калькулятор | `packages/calc` | данные классов/талантов/навыков, формулы урона и состояние сборки — перенесены со старого сайта, совпадение проверяется тестом |
| Общие данные | `packages/game-data` | типы предметов, контракт приёма экипировки (zod) — используются и фронтом, и беком |

## Запуск

Нужны Node 22+ и GNU Make (Windows: `winget install ezwinports.make`).

```bash
make install   # зависимости
make dev       # API на :3000 и сайт на :5173 (/api проксируется); .env создаётся из .env.example
make check     # типы, тесты, сборка
make help      # все команды
```

Без make те же действия доступны через `npm run dev`, `npm run typecheck`, `npm run build`.

## Тест совпадения со старым сайтом

`packages/calc/test/parity.test.ts` загружает старые `js/formulas.js` и `js/state.js` из папки `ws-calc` рядом с монорепо (или из `LEGACY_WS_CALC`) и прогоняет тысячи случайных сборок по всем классам через старую и новую реализацию — результаты должны совпасть полностью. Если старого сайта рядом нет, тест пропускается.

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
- Перенос интерфейса старого сайта на React (вкладки класса, статов, талантов, баффов, цели, итогов, сохранений, сравнения)
- Разбор `warspear.pak` в `packages/game-data`: статы, экипировка по типам, предметы; дев-каталог предметов
- Вход на сайт через Telegram Login и выпуск ключей источников в профиле пользователя
