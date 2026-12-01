# WS Calc v2

Калькулятор урона для Warspear Online. Это сайт (фронт и бек) с точками интеграции для Telegram-бота и внешнего сниффера экипировки.
**Сам сайт ничего не сниффит и не разбирает пакеты.** Этим занимается отдельный проект (`../ws-dd-counter`). Он присылает данные в `POST /api/ingest`.

Предыдущая версия сайта лежит в `../ws-calc`: ванильный JS, GitHub Pages. Это эталон формул.

## Команды

Все команды запускаются через `make` (список: `make help`):

| Команда | Что делает |
|---|---|
| `make dev` | API на :3000 и сайт на :5173 (Vite проксирует `/api`) |
| `make typecheck` | проверка типов |
| `make test` | тесты, включая паритет |
| `make e2e` | браузерный тест |
| `make check` | typecheck, test и build |

Перед коммитом прогоняй `make check`. Если менялся интерфейс, прогоняй ещё `make e2e`.

## Структура (npm workspaces)

- `packages/calc`: всё ядро расчёта. Данные (`src/data/**`), формулы (`formulas.ts`), состояние и мутаторы (`state.ts`). Без React.
- `packages/game-data`: zod-контракт ingest (`ingest.ts`), общий для API и внешних клиентов.
- `apps/web`: React 19, Vite, Tailwind 4 и shadcn/ui (radix-nova).
  - Панели лежат в `src/features/*`, общие контролы формы в `src/components/form.tsx`.
  - Store (zustand с immer) лежит в `src/state/store.ts`.
- `apps/api`: Fastify 5, бот на grammY, сборка через tsup.
  - `/api/health`.
  - `/api/ingest`: Bearer-ключ из `INGEST_API_KEYS`, данные хранятся пока в памяти.
  - `/api/telegram`: вебхук, работает только при заданном `BOT_TOKEN`.

## Правила

**Формулы.** `packages/calc` — порт `../ws-calc/js/formulas.js` и `state.js` один в один.
- `test/parity.test.ts` сравнивает их на случайных состояниях. Если старого репозитория рядом нет (как в CI), тест пропускается.
- Намеренное расхождение со старым сайтом нужно явно описать в тесте и в README, в разделе «Отличия». Молча чинить тест нельзя.

**Состояние.**
- Интерфейс меняет состояние только через actions из store. Они вызывают мутаторы `@wscalc/calc`.
- После смены класса и загрузки сборки нужен `normalizeForClass`.
- Ключ localStorage `ws_calc_builds` и формат сборки менять нельзя. Сайт открывается на том же origin `loreeel.github.io`, что и старый, и пользователи видят свои старые сборки.

**Ingest-контракт** (`packages/game-data/src/ingest.ts`) — публичный API для внешнего сниффера. Меняй его только с обратной совместимостью: новые поля делай необязательными.

**Пиксельная тема** (`apps/web/src/index.css`).
- Используй готовые утилиты: `pixel-panel`, `pixel-btn`, `pixel-btn-stone`, `pixel-inset`, `pixel-tooltip`, `pixelated`. Тема только тёмная, радиус скругления 0.
- Pixelify Sans (`font-heading`) только для заголовков. **Числа и обычный текст пишутся шрифтом PT Sans** (`font-sans`): в пиксельном шрифте 5 и 8 неотличимы.
- У SVG для рамок через `border-image` должны быть явные `width` и `height`, иначе 9-slice ломается.

**E2E** (`apps/web/e2e/smoke.ts`). Тест работает через `playwright-core` с установленным Edge или Chrome, браузеры не скачиваются. Он сверяет числа на экране с `@wscalc/calc`. Если меняешь подписи или aria-label, обнови тест.

## Деплой

- Фронт выкладывается на GitHub Pages через `.github/workflows/pages.yml` при пуше в `main`. Адрес: https://loreeel.github.io/ws-calc-v2/.
- `BASE_PATH` задаёт `base` у Vite.
- Значок статуса API в шапке показывается только в dev или при заданном `VITE_API_URL`. На Pages это значение берётся из переменной репозитория `API_URL`.
- Бекенд выкладывается на Render по blueprint из `render.yaml` (бесплатный план, засыпает при простое).
  - Секреты задаются в Render: `INGEST_API_KEYS`, `BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`.
  - Вебхук Telegram ставится сам при старте, адрес берётся из `RENDER_EXTERNAL_URL` или `PUBLIC_URL`.
  - `WEB_ORIGIN` принимает список адресов через запятую.

## Окружение (Windows)

- `gh` лежит в `C:\Program Files\GitHub CLI\gh.exe`. В старых окнах терминала он не находится, пока не обновишь PATH.
- Git Bash превращает значения вида `/path` в пути Windows. Переменные вроде `BASE_PATH=/ws-calc-v2/` задавай в PowerShell.
- `.env` не коммитится, шаблон лежит в `.env.example`.

## Коммиты

Сообщения пиши на русском, одной фразой о сути изменения, без префиксов (`feat:` и т.п.).
