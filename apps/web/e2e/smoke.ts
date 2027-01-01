/**
 * E2E-проверка калькулятора в настоящем браузере (установленный Edge или Chrome,
 * через playwright-core — браузеры не скачиваются).
 *
 * Кликает по интерфейсу как пользователь, затем сверяет числа на экране с расчётом
 * @wscalc/calc для той же сборки. Запуск: `make e2e` (собирает сайт и поднимает preview).
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import { chromium, type Page } from "playwright-core";
import * as calc from "@wscalc/calc";

const PORT = 4318;
const URL = `http://localhost:${PORT}/`;
const webRoot = path.resolve(import.meta.dirname, "..");

async function startPreview() {
  const proc = spawn(`npx vite preview --port ${PORT} --strictPort`, { cwd: webRoot, shell: true, stdio: "ignore" });
  for (let i = 0; i < 160; i++) { // до 40 с: при параллельной сборке preview стартует дольше
    try {
      if ((await fetch(URL)).ok) return proc;
    } catch {
      /* ещё не поднялся */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  proc.kill();
  throw new Error("vite preview не запустился");
}

async function launch() {
  for (const channel of ["msedge", "chrome"]) {
    try {
      return await chromium.launch({ channel, headless: true });
    } catch {
      /* пробуем следующий */
    }
  }
  throw new Error("Не найден ни Edge, ни Chrome");
}

const num = async (page: Page, locator: string) => Number((await page.locator(locator).first().innerText()).replace(/[^\d.-]/g, ""));

async function main() {
  const preview = await startPreview();
  const browser = await launch();
  const errors: string[] = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1200 } });
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => m.type() === "error" && !m.text().includes("/api/health") && !m.text().includes("Failed to load resource") && errors.push(m.text()));
    await page.goto(URL);

    // --- Действия пользователя ---
    await page.getByRole("radio", { name: "Mage (Маг)" }).click();
    await page.getByLabel("Оружие 1", { exact: true }).fill("500");
    await page.getByLabel("Амулет: режим").selectOption("percent");
    await page.getByLabel("Амулет", { exact: true }).fill("10");
    await page.getByLabel("Сила навыков (%)").fill("12");

    await page.getByRole("tab", { name: "Навыки и таланты" }).click();
    await page.getByRole("radio", { name: "Таланты" }).click();
    // У Мага таланты — игровое дерево: ветка и узел «Магмовая глыба»
    await page.getByRole("radio", { name: "Пиромантия" }).click();
    await page.locator('[data-node="14:396"]').click();
    // узел без привязки к расчёту («Точность: I ранг») — отмечается, на урон не влияет
    await page.locator('[data-node="14:46"]').click();
    // «Сила стихий» — ячейка гильдии Альмахада (талант 930 у Мага), дерево гильдии Авантюристов
    await page.getByRole("radio", { name: "Золотые пески" }).click();
    await page.locator('[data-node="49:930"]').click();
    // Навыки гильдии: «Сила гильдии» 3 ур. — 10% силы
    await page.getByRole("radio", { name: "Гильдия", exact: true }).click();
    await page.getByLabel("Сила гильдии: уровень").selectOption("3");

    await page.getByRole("tab", { name: "Бафы" }).click();
    await page.getByRole("checkbox", { name: "Битва" }).check();

    await page.getByRole("radio", { name: "Элитный" }).click();
    await page.getByLabel("Огненный шар: уровень").fill("3");
    await page.getByLabel("Огненный шар: добавить реликвию").selectOption("relic_19665");

    // --- Та же сборка напрямую через calc ---
    const s = calc.buildDefaultState();
    calc.selectClass(s, "mage");
    calc.setDamageGridCell(s, "dd_r2c1", { value: 500 });
    calc.setDamageGridCell(s, "dd_r1c3", { mode: "percent" });
    calc.setDamageGridCell(s, "dd_r1c3", { value: 10 });
    s.stats.skillPower = 12;
    calc.setTalentAffiliation(s, "mage", "branch", "pyromancy");
    calc.setTalentLevel(s, "mage_magma_boulder", 1);
    calc.setTalentLevel(s, "guild_of_almahada_elemental_power", 1);
    calc.setGuildSkill(s, 18, 3);
    calc.setBuffInput(s, "battle", { active: true });
    s.targetId = "elite";
    calc.setSkillLevel(s, "mage_fireball", 3);
    calc.addSkillRelic(s, "mage_fireball", "relic_19665");

    const eff = calc.getEffectiveStats(s);
    const fireball = calc.WS_CLASSES.find((c) => c.id === "mage")!.skills.find((x) => x.id === "mage_fireball")!;
    const fb = calc.getSkillDamageBreakdown(fireball, eff, calc.getTarget("elite"), s.skillsConfig.mage_fireball, s);
    const fbCrit = fb.final * calc.getCritDamageMultiplier(s, "mage_fireball") * calc.getDepthsWrathMultiplier(s);

    // --- Сверка экрана с расчётом ---
    const shownPower = await num(page, "dt:text-is('Magic Power') + dd");
    const shownSkillPower = await page.locator("dt:text-is('Сила навыков') + dd").innerText();
    const card = page.locator("div.surface", { has: page.locator("span", { hasText: /^Огненный шар$/ }) }).first();
    const shownFb = Number(await card.locator("span.text-lg").first().innerText());
    const shownCrit = Number((await card.getByText(/^крит:/).first().innerText()).replace(/\D/g, ""));

    assert.equal(shownPower, Math.round(eff.magicPower!), "Magic Power");
    assert.equal(shownSkillPower, Math.round(eff.skillPower! * 100) / 100 + "%", "Сила навыков");
    assert.equal(shownFb, Math.round(fb.final), "урон Огненного шара");
    assert.equal(shownCrit, Math.round(fbCrit), "крит Огненного шара");
    assert.ok(shownFb > 0, "урон должен быть больше нуля");
    console.log(`✔ экран = расчёт: Magic Power ${shownPower}, Огненный шар ${shownFb} / крит ${shownCrit}`);

    // --- Защита цели и урон по игроку ---
    const firstDamage = async () => Number(await card.locator("span.text-lg").first().innerText());
    await page.getByLabel("Магическая защита", { exact: true }).fill("6500");
    s.targetStats.magicDef = 6500;
    const shown = () => calc.getSkillDamageBreakdown(fireball, calc.getEffectiveStats(s), calc.getTarget(s.targetId), s.skillsConfig.mage_fireball, s).final;
    assert.equal(await firstDamage(), Math.round(shown()), "урон с защитой цели");
    assert.ok(shown() < fb.final, "защита снижает урон");
    await page.getByRole("radio", { name: "Игрок (PvP)" }).click();
    s.targetId = calc.PLAYER_TARGET;
    await page.getByLabel(/^Устойчивость/).fill("30");
    s.targetStats.resilience = 30;
    assert.equal(await firstDamage(), Math.round(shown()), "урон по игроку");
    console.log(`✔ защита цели и PvP: по игроку ${await firstDamage()}`);
    await page.getByLabel(/^Устойчивость/).fill("0");
    await page.getByLabel("Магическая защита", { exact: true }).fill("0");
    await page.getByRole("radio", { name: "Элитный" }).click();
    assert.equal(await firstDamage(), shownFb, "без защиты — прежний урон");

    // --- Сохранение и загрузка сборки ---
    await page.getByLabel("Название сборки").fill("e2e-маг");
    await page.getByRole("button", { name: "Сохранить текущую" }).click();
    await page.getByRole("radio", { name: "Paladin (Паладин)" }).click();
    assert.equal(await card.count(), 0, "у Паладина нет Огненного шара");
    await page.locator("li", { hasText: "e2e-маг" }).getByRole("button", { name: "Загрузить" }).click();
    assert.equal(await num(page, "dt:text-is('Magic Power') + dd"), shownPower, "Magic Power после загрузки сборки");
    assert.equal(Number(await card.locator("span.text-lg").first().innerText()), shownFb, "Огненный шар после загрузки сборки");
    assert.equal(await page.getByLabel("Огненный шар: уровень").inputValue(), "3", "уровень навыка после загрузки");
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("ws_calc_builds") || "[]"));
    assert.equal(saved.length, 1);
    assert.equal(saved[0].data.classId, "mage");
    assert.deepEqual(saved[0].data.treePicks, { "14:46": 1 }, "отметки узлов дерева сохраняются в сборке");
    console.log("✔ сохранение и загрузка сборки (ключ ws_calc_builds, как у старого сайта)");

    // --- Окно сравнения ---
    await page.getByRole("button", { name: "Сравнить сборки" }).click();
    await page.getByRole("dialog").getByLabel("Сборка для сравнения").first().selectOption({ label: "e2e-маг" });
    const cmpFb = page.getByRole("dialog").locator("li", { hasText: "Огненный шар" }).first();
    assert.match(await cmpFb.innerText(), new RegExp(`\\b${Math.round(fb.final)}\\b`), "урон в окне сравнения");
    console.log("✔ окно сравнения считает сохранённую сборку");

    // --- Вкладка «Параметры»: узел «Точность I» (без привязки) считается калькулятором ---
    await page.keyboard.press("Escape");
    await page.getByRole("tab", { name: "Параметры" }).click();
    const accuracy = page.locator("details", { hasText: "Точность" }).first();
    await accuracy.locator("summary").click();
    assert.match(await accuracy.innerText(), /Деревья талантов/, "точность из узла дерева в разборе параметра");
    console.log("✔ вкладка «Параметры» показывает параметры с источниками");

    // --- Лечение и щиты (Жрец): лечение = (фикс. + Magic Power × %) × сила лечения ---
    await page.getByRole("radio", { name: "Priest (Жрец)" }).click();
    await page.getByLabel("Целительное прикосновение: уровень").fill("5");
    await page.getByLabel("Сила лечения, %").fill("10");
    const shownMp = await num(page, "dt:text-is('Magic Power') + dd");
    const heal = page.locator("[data-support=priest_healing_touch] span.text-base").first();
    const expected = (130 + shownMp * 1.55) * 1.1;
    // Magic Power на экране округлён — допуск 2 ед.
    assert.ok(Math.abs(Number(await heal.innerText()) - expected) <= 2, `лечение ${await heal.innerText()} ≈ ${Math.round(expected)}`);
    console.log(`✔ лечение «Целительного прикосновения» = расчёт (${await heal.innerText()})`);

    // --- Учебники: отдельная вкладка, активных не больше 15, как в игре ---
    await page.getByRole("tab", { name: "Учебники" }).click();
    const boxes = page.locator("[role=tabpanel] li input[type=checkbox][aria-label]");
    for (let i = 0; i < 15; i++) await boxes.nth(15).click(); // взятые уходят наверх, в «Активные»
    assert.equal(await page.getByRole("meter", { name: "Активные учебники" }).getAttribute("aria-valuenow"), "15");
    assert.ok(await boxes.nth(15).isDisabled(), "16-й учебник взять нельзя");
    if (process.env.E2E_SHOTS) await page.screenshot({ path: process.env.E2E_SHOTS + "/books.png", fullPage: false });
    await page.getByRole("button", { name: "Снять все" }).click();
    assert.equal(await page.getByRole("meter", { name: "Активные учебники" }).getAttribute("aria-valuenow"), "0");
    console.log("✔ вкладка «Учебники»: не больше 15 активных");

    // --- Описания навыков: класс справочника не меняет сборку, поиск ведёт к навыку ---
    await page.getByRole("tab", { name: "Описания" }).click();
    await page.getByLabel("Описания: класс").selectOption("mage");
    const fireballGuide = page.getByRole("article", { name: "Огненный шар", exact: true });
    await page.getByRole("radiogroup", { name: "Уровень навыка в описаниях" }).getByRole("radio", { name: "5" }).click();
    assert.match(await fireballGuide.innerText(), /170% \(по игрокам 153%\) от магической силы/, "числа навыка 5 уровня");
    assert.match(await fireballGuide.innerText(), /Пироманьяк/, "талант рядом с навыком");
    await page.getByLabel("Поиск по всем классам").fill("стрела молчания");
    await page.getByRole("button", { name: /Стрела молчания.*навык/ }).first().click();
    assert.ok(await page.getByRole("article", { name: "Стрела молчания" }).isVisible(), "переход к навыку из поиска");
    assert.equal(await page.getByRole("radio", { name: "Priest (Жрец)" }).getAttribute("aria-checked"), "true", "класс сборки прежний");
    if (process.env.E2E_SHOTS) await page.screenshot({ path: process.env.E2E_SHOTS + "/guide.png" });
    console.log("✔ вкладка «Описания»: числа по уровню, таланты, поиск по классам");

    // --- Питомец: постоянная прибавка видна в «Параметрах» ---
    await page.getByRole("tab", { name: "Бафы" }).click();
    await page.getByLabel("Свой питомец").selectOption({ label: "Зелёный Дракон" });
    if (process.env.E2E_SHOTS) await page.screenshot({ path: process.env.E2E_SHOTS + "/pet.png", fullPage: true });
    assert.ok((await page.getByText("Считается везде.").count()) > 0);

    // --- Оптимизатор: подбор идёт в отдельном потоке, вариант переносится в сборку ---
    await page.getByRole("tab", { name: "Оптимизатор" }).click();
    await page.getByRole("radio", { name: "1 мин" }).click();
    await page.getByLabel("Подбирать прокачку").uncheck();
    await page.getByText("в среднем бьёт в 1,06 раза сильнее").waitFor();
    await page.getByRole("radio", { name: "Рейд 33 ур." }).click();
    await page.getByText("в среднем бьёт в 1,3 раза сильнее").waitFor();
    await page.getByLabel("Учитывать отряд").check();
    const addClass = page.getByLabel("Добавить класс в отряд");
    await addClass.selectOption("druid");
    const member = page.getByRole("article", { name: /соотрядник/ });
    if (process.env.E2E_SHOTS) await page.screenshot({ path: process.env.E2E_SHOTS + "/squad.png", fullPage: true });
    await member.getByText("перезарядка +20%").waitFor();
    await member.getByLabel(": Живительный поток + (ветка)").check();
    await member.getByText("перезарядка +22%").waitFor();
    if (process.env.E2E_SHOTS) await page.screenshot({ path: process.env.E2E_SHOTS + "/squad.png", fullPage: true });
    await page.getByRole("button", { name: "Подобрать", exact: true }).click();
    const best = page.locator("article[data-variant]").nth(1);
    await best.waitFor({ timeout: 180_000 });
    const dpm = async (card: ReturnType<typeof page.locator>) => Number((await card.locator("[data-dpm]").innerText()).replace(/\D/g, ""));
    const sourceDpm = await dpm(page.locator("article[data-variant=source]"));
    const bestDpm = await dpm(best);
    assert.ok(bestDpm > sourceDpm && sourceDpm > 0, `вариант ${bestDpm} лучше исходной ${sourceDpm}`);
    await best.getByText("Что изменится в параметрах").waitFor();
    await page.getByText("В этом бою урона не прибавляют").waitFor();
    if (process.env.E2E_SHOTS) await page.screenshot({ path: process.env.E2E_SHOTS + "/optimizer.png", fullPage: true });
    await best.getByRole("button", { name: "Применить к сборке" }).click();
    await page.getByText("Сборка с тех пор изменилась").waitFor();
    console.log(`✔ оптимизатор: ${sourceDpm} → ${bestDpm} урона в минуту, вариант перенесён в сборку`);

    // --- Ширина телефона: без горизонтальной прокрутки страницы ---
    await page.setViewportSize({ width: 390, height: 844 });
    for (const tab of ["Основная", "Экипировка", "Навыки и таланты", "Описания", "Учебники", "Бафы", "Параметры", "Оптимизатор"]) {
      await page.getByRole("tab", { name: tab }).click();
      const [scroll, inner] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
      assert.ok(scroll <= inner, `вкладка «${tab}» шире экрана телефона: ${scroll} > ${inner}`);
    }
    console.log("✔ на ширине телефона страница не прокручивается вбок");

    assert.deepEqual(errors, [], "ошибки в консоли браузера");
    console.log("✔ ошибок в консоли нет");
  } finally {
    await browser.close();
    // На Windows preview запущен через оболочку — убиваем всё дерево процессов, иначе vite останется висеть
    if (process.platform === "win32" && preview.pid) {
      await new Promise((r) => spawn("taskkill", ["/pid", String(preview.pid), "/T", "/F"], { stdio: "ignore" }).on("exit", r));
    } else {
      preview.kill();
    }
  }
}

main().catch((e) => {
  console.error("✖", e.message ?? e);
  process.exit(1);
});
