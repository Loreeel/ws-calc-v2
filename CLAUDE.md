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

**Тема** (`apps/web/src/index.css`). Чистая современная тёмная, пиксельную пользователь отверг.
- Компоненты shadcn (`src/components/ui`) стандартные, без правок. Шрифт Inter, один акцент `primary` (янтарь) для выбора и ключевых чисел.
- Вложенные блоки делай через утилиту `surface`, поля ввода и select через `control`.
- Игровые иконки (32×32) выводи через `GameIcon` только размером 24, 32 или 64, с `image-rendering: pixelated`.

**Игровые данные и деревья талантов.**
- `tools/import-skills.mjs` (`make import-skills`) читает `warspear.pak` и пишет деревья талантов всех классов (`apps/web/public/game-data/trees.json`, `apps/web/src/data/game/classes.json`), учебники и реликвии (`packages/calc/src/data/game-skills.ts`) и иконки. Результат коммитится. `tools/import-equipment.mjs` (`make import-equipment`) — предметы и чары. `tools/import-pets.mjs` (`make import-pets`) — питомцы. `tools/import-descriptions.mjs` (`make import-descriptions`, после `import-skills`) — вкладка «Описания»; значения по игрокам и пометки в `tools/data/skill-descriptions.json` ведём руками. После неё запускай `make import-skill-args`: числа навыков для оптимизатора.
- Привязку узлов дерева к талантам калькулятора (`<класс>-binding.ts`) ведём руками. Сверяй по описанию и положению в дереве, не только по названию: одинаковые названия встречаются в разных ветках.
- Узлы без привязки хранятся в `state.treePicks`. Поле необязательное и появляется, только когда что-то отмечено, поэтому паритет со старым сайтом не ломается. Логика дерева лежит в `features/talent-tree/logic.ts`.
- Ранги невыбранной ветки/гильдии — в `state.treeStash` (`selectArea` откладывает и возвращает). Прибавки экипировки, узлов без привязки и питомца — в `state.derivedStats`: их пересчитывает `features/params/derived.ts` (`useDerivedStatsSync` в App, `syncDerivedStats` при переносе). Руками в `derivedStats` не пиши; поля `stats` — ручная прибавка сверх расчёта.
- Числа навыков и талантов бери из архива игры, не на глаз: тесты `values.test.ts` (таланты ↔ ранги узлов), `archive.test.ts` и `support.test.ts` (навыки ↔ `skills.csd`) ловят расхождения. Лечение и щиты — `packages/calc/src/support.ts`, отдельно от урона.

**Оптимизатор** (`packages/calc/src/optimizer`, README «Оптимизатор»).
- Подбирает только вещи, кристаллы, прокачку и порядок навыков. Бафы, расходники, гильдию, замок и учебники не предлагает: берёт из сборки отмеченное.
- Усиления извне: свой питомец — `packages/calc/src/pet.ts` (`state.pet`), отряд — `squad.ts` (`FightOptions.squad`, в сборку не пишется). Числа — из архива, руками заведено только, какой параметр они меняют.
- Поведение навыков в бою заведено руками в `rotation-data.ts`. Меняешь навык в данных класса — проверь его и там.
- Защита рейдовых боссов — замеры `RAID_BOSSES` (`target.ts`), меняй только по записям. Новый атакующий параметр добавляй и в `CHARACTER_PARAMS`, и в `Fight`, и в `WEIGHT_STEPS`: без последнего подбор его не видит.
- Настройки оптимизатора хранятся отдельно от `CalcState`, формат сборки не трогай.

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
