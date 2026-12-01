/**
 * Импорт игровых данных из распакованного архива игры (результат tools/ старого репозитория ws-calc):
 * деревья талантов с координатами и связями, иконки талантов и навыков.
 *
 *   node tools/import-pak-data.mjs [classId ...]     (по умолчанию: mage)
 *   make import-pak
 *
 * Источник: ../ws-calc (data/pak-trees-ru.json, data/pak-skills-ru.json, assets/pak-icons/) или LEGACY_WS_CALC.
 * Результат (коммитится, на сборке старый репозиторий не нужен):
 *   apps/web/src/data/game/<classId>.json  — деревья класса, гильдий Альмахада и Айвондила, иконки навыков
 *   apps/web/public/game-icons/<iconId>.png
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const legacy = path.resolve(process.env.LEGACY_WS_CALC ?? path.join(root, "../ws-calc"));
const classIds = process.argv.slice(2).length ? process.argv.slice(2) : ["mage"];

const readJson = (p) => JSON.parse(fs.readFileSync(path.join(legacy, p), "utf8"));
const { trees } = readJson("data/pak-trees-ru.json");
const pakSkills = readJson("data/pak-skills-ru.json");
const pakTalents = readJson("data/pak-talents-ru.json");
const outData = path.join(root, "apps/web/src/data/game");
const outIcons = path.join(root, "apps/web/public/game-icons");
fs.mkdirSync(outData, { recursive: true });
fs.mkdirSync(outIcons, { recursive: true });

// Навыки калькулятора — чтобы сопоставить их с навыками игры по названию
const calc = await import(pathToFileURL(path.join(root, "packages/calc/src/index.ts")).href).catch(() => null);
if (!calc) throw new Error("Запускайте через tsx: npx tsx tools/import-pak-data.mjs");

const icons = new Set();
function copyIcon(iconUrl, iconId) {
  if (!iconUrl || iconId == null) return null;
  const src = path.join(legacy, iconUrl);
  if (!fs.existsSync(src)) return null;
  const name = `${iconId}.png`;
  if (!icons.has(name)) fs.copyFileSync(src, path.join(outIcons, name));
  icons.add(name);
  return iconId;
}

/** «%1»/«%2» в описаниях игры — числа зависят от ранга, их в архиве нет */
const cleanDescription = (d) => (d ?? "").replace(/\s+/g, " ").replace(/%\d/g, "X").trim();

function exportTree(tree) {
  return {
    id: tree.id,
    name: tree.name,
    kind: tree.kind,
    nodes: tree.nodes.map((n) => ({
      id: n.talentId,
      row: n.row,
      col: n.column,
      pre: n.prerequisites,
      name: n.name,
      description: cleanDescription(n.description),
      icon: copyIcon(n.iconUrl, n.iconId),
    })),
  };
}

const norm = (s) => s.toLowerCase().replace(/ё/g, "е").replace(/[^a-zа-я0-9]+/g, " ").trim();
const sharedTrees = trees.filter((t) => t.kind === "almahad_guild" || t.kind === "tritons");

for (const classId of classIds) {
  const classTree = trees.find((t) => t.classId === classId);
  if (!classTree) throw new Error(`Нет дерева для класса ${classId}`);

  const skillDefs = calc.WS_CLASSES.find((c) => c.id === classId)?.skills ?? [];
  const byId = new Map(pakSkills.skills.map((s) => [s.id, s]));
  const own = pakSkills.classes[classId] ?? { baseSkillIds: [], bookSkillIds: [] };
  const candidates = [...own.baseSkillIds, ...own.bookSkillIds].map((id) => byId.get(id)).filter(Boolean);
  const skillIcons = {};
  for (const skill of skillDefs) {
    const short = norm(skill.name.split(":").pop());
    // Навыки гильдий (напр. «Магический фантом») в игре оформлены как таланты
    const match = candidates.find((s) => norm(s.name) === short) ?? pakTalents.find((t) => norm(t.name) === short);
    const icon = match && copyIcon(match.iconUrl, match.iconId);
    if (icon != null) skillIcons[skill.id] = icon;
    else console.warn(`  нет иконки для навыка «${skill.name}»`);
  }

  // Иконки талантов калькулятора по названию — для тех, у которых нет узла в дереве (книги навыков и т.п.).
  // «Пиромантия: X» → «X», «Сокрушительная воля 1» → «Сокрушительная воля»
  const talentIcons = {};
  for (const t of calc.WS_TALENTS[classId] ?? []) {
    const short = norm(t.name.split(":").pop().replace(/\s+\d+$/, ""));
    const match = candidates.find((s) => norm(s.name) === short) ?? pakTalents.find((x) => norm(x.name) === short);
    const icon = match && copyIcon(match.iconUrl, match.iconId);
    if (icon != null) talentIcons[t.id] = icon;
  }

  const out = {
    classId,
    trees: [classTree, ...sharedTrees].map(exportTree),
    skillIcons,
    talentIcons,
  };
  fs.writeFileSync(path.join(outData, `${classId}.json`), JSON.stringify(out) + "\n");
  console.log(`${classId}: деревьев ${out.trees.length}, узлов ${out.trees.reduce((a, t) => a + t.nodes.length, 0)}, иконок навыков ${Object.keys(skillIcons).length}/${skillDefs.length}`);
}
console.log(`иконок скопировано: ${icons.size} → ${path.relative(root, outIcons)}`);
