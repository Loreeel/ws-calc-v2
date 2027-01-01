# Локальный запуск WS Calc v2. Все цели работают в Git Bash, PowerShell и Linux/macOS.
# Список команд: make help

.DEFAULT_GOAL := help
.PHONY: help install env dev api web build start typecheck test e2e check clean import-skills import-descriptions import-skill-args import-equipment update-talent-ranks import-guild-skills update-skill-values import-pets

help: ## Показать список команд
	@node -e "require('fs').readFileSync('Makefile','utf8').split(/\r?\n/).forEach(l=>{const m=l.match(/^([a-z0-9-]+):.*?## (.*)$$/);if(m)console.log('  make '+m[1].padEnd(10)+' '+m[2])})"

install: ## Установить зависимости
	npm install

env: ## Создать .env из .env.example (если его ещё нет)
	@node -e "const fs=require('fs');if(fs.existsSync('.env')){console.log('.env уже есть')}else{fs.copyFileSync('.env.example','.env');console.log('создан .env')}"

dev: env ## Запустить API (:3000) и сайт (:5173) вместе, с перезагрузкой
	npm run dev

api: env ## Запустить только API
	npm run dev -w @wscalc/api

web: ## Запустить только сайт
	npm run dev -w @wscalc/web

build: ## Собрать API и сайт
	npm run build

start: env build ## Собрать и запустить API как в проде
	npm run start -w @wscalc/api

typecheck: ## Проверить типы во всех пакетах
	npm run typecheck

test: ## Запустить тесты
	npm test --workspaces --if-present

e2e: ## Проверить сайт в браузере (нужен установленный Edge или Chrome)
	npm run e2e -w @wscalc/web

check: typecheck test build ## Всё сразу: типы, тесты, сборка

clean: ## Удалить сборки
	node -e "for (const d of ['apps/api/dist','apps/web/dist']) require('fs').rmSync(d,{recursive:true,force:true})"

import-skills: ## Импорт деревьев талантов всех классов, учебников, реликвий и иконок из warspear.pak
	npx tsx tools/import-skills.mjs

import-descriptions: ## Описания навыков всех классов со связанными талантами (после import-skills) — вкладка «Описания»
	npx tsx tools/import-descriptions.mjs

import-skill-args: ## Перезарядка и длительности навыков для оптимизатора (после import-descriptions)
	node tools/import-skill-args.mjs

update-skill-values: ## Числа навыков по уровням из warspear.pak (есть в архивах до 2026-12-15), затем make import-skills
	node tools/skill-values.mjs $(PAK)

update-talent-ranks: ## Настоящие ранги и числа талантов из персонажей ddmeter (база ddmeter или файлы character_dump --json), затем make import-skills
	node --no-warnings tools/update-talent-ranks.mjs

import-equipment: ## Импорт предметов, чар и ограничений классов из warspear.pak (WARSPEAR_PAK или ../ws-dd-counter/game-files)
	node tools/import-equipment.mjs

import-pets: ## Питомцы, их навыки и картинки из warspear.pak в packages/calc/src/data/pets.ts
	node tools/import-pets.mjs

import-guild-skills: ## Навыки гильдии (уровни 1–3 с описаниями) из warspear.pak в packages/calc/src/data/guild-skills.ts
	node tools/import-guild-skills.mjs
