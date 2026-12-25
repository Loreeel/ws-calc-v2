/*
 * Игровые данные из архива игры (tools/import-skills.mjs): деревья талантов всех классов, иконки навыков
 * и талантов калькулятора. Деревья (public/game-data/trees.json, ≈0.9 МБ) загружаются по запросу
 * (loadGameTrees / useGameTrees); до загрузки getGameData отдаёт класс без деревьев.
 * Привязка узлов к талантам калькулятора: у Мага — mage-binding.ts; у остальных классов — общие для всех классов
 * таланты (COMMON_NODES, id таланта игры один во всех деревьях) и свои узлы класса (CLASS_NODES). Узлы без
 * привязки отмечаются для сборки (state.treePicks).
 */
import { useEffect, useState } from "react";
import classesJson from "./classes.json";
import { MAGE_BINDING } from "./mage-binding";

export interface GameNode {
  /** id таланта в игре */
  id: number;
  /** Строка окна игры (сверху вниз) */
  row: number;
  /** Столбец */
  col: number;
  /** id узлов-предков (достаточно любого) */
  pre: number[];
  /** Подветка, которую нужно выбрать (узел сразу под выбором ветки) */
  sub?: number[];
  name: string;
  /** Описание из игры с %1, %2… (числа — в values, см. nodeText) */
  description: string;
  /** Числа описания по рангам из записи персонажа (пакет 255): percent — доли, ranks — %1… × 10000 */
  values?: { percent: boolean[]; ranks: number[][] };
  /** Числа взяты с форума игры (версия обновления), а не из записи персонажа; 0 в них — «числа нет» */
  forum?: string;
  icon: number | null;
  /** Максимальный ранг (в архиве нет — из записи персонажа, см. tools/data/talent-ranks.json) */
  max?: number;
  /** Рамка в окне игры: «звёздная» (усиление навыка) или узорная (крупный талант); нет — обычная */
  frame?: "skill" | "major";
}

/** Выбор подветки (ветки дерева класса) — узел окна игры */
export interface GameSubtree {
  id: number;
  row: number;
  col: number;
  pre: number[];
  name: string;
  icon: string | null;
}

export interface GameTree {
  id: number;
  name: string;
  kind: "class" | "almahad_guild" | "tritons" | "holiday" | string;
  nodes: GameNode[];
  subtrees?: GameSubtree[];
  /**
   * Ячейки деревьев гильдий Альмахада: талант в ячейке свой у каждого класса (classSlots). Минус номер ячейки
   * в pre узлов — требование через ячейку. getGameData подставляет таланты класса.
   */
  slots?: { slot: number; row: number; col: number; pre: number[] }[];
}

/** Талант класса в ячейке гильдии: узел без положения */
type SlotTalent = Omit<GameNode, "row" | "col" | "pre" | "sub">;

/** Ветка дерева класса или гильдия: выбирается одна, как в игре */
export interface TreeArea {
  slot: "branch" | "guild";
  /** id ветки/гильдии калькулятора (TALENT_BRANCH_IDS / TALENT_GUILD_IDS или branch_<подветка> у других классов) */
  id: string;
}

export interface TreeBinding {
  classTreeId: number;
  /** С этого ряда дерево класса делится на ветки по столбцам */
  branchStartRow: number;
  branches: { id: string; name: string; cols: number[]; subtree?: number; icon?: string | null }[];
  /** Деревья гильдий Альмахада */
  guildTrees: { treeId: number; guild: string; name: string }[];
  /** Дерево репутации Айвондила (Кладбище Кораблей) */
  shipGraveyardTreeId: number;
  /** Праздничные деревья (Срединная ночь, Миророждение, Весенний Король) */
  holidayTreeIds: number[];
  /** "<treeId>:<id узла>" → id таланта калькулятора */
  talents: Record<string, string>;
}

export interface ClassGameData {
  classId: string;
  trees: GameTree[];
  /** id навыка калькулятора → id иконки */
  skillIcons: Record<string, number>;
  /** id таланта калькулятора → id иконки (найдено по названию; узел дерева в приоритете) */
  talentIcons: Record<string, number>;
  binding: TreeBinding;
}

interface ClassInfo {
  tree: number | null;
  skillIcons: Record<string, number>;
  talentIcons: Record<string, number>;
}
const CLASSES = classesJson as Record<string, ClassInfo>;

const SHIP_GRAVEYARD = 1;
const GUILD_TREES = [
  { treeId: 49, guild: "guild_adventurers", name: "Гильдия Авантюристов" },
  { treeId: 50, guild: "guild_assassins", name: "Гильдия Ассасинов" },
  { treeId: 52, guild: "guild_mages", name: "Гильдия Магов" },
];
const HOLIDAY_TREES = [41, 42, 45];

/** Таланты, общие для всех классов: id таланта игры → талант калькулятора (_shared-minor-talents.ts) */
const COMMON_NODES: Record<number, string> = {
  45: "feral_fury_1", 140: "feral_fury_2", 141: "feral_fury_3", 142: "feral_fury_4",
  157: "animal_rage_1", 159: "animal_rage_2", 161: "animal_rage_3", 163: "animal_rage_4",
  52: "power_attack_rank1", 150: "power_attack_rank2", 463: "power_attack_rank3",
  // «Силовая атака: III ранг» в каждой ветке — 4-й ранг калькулятора (значения те же)
  464: "power_attack_rank4", 528: "power_attack_rank4", 535: "power_attack_rank4",
  480: "steady_piercing", 481: "instant_piercing",
  51: "long_death", 53: "moment_of_power", 478: "predator_frenzy_1", 479: "predator_frenzy_2",
};
/** Общие деревья: "<дерево>:<талант>" → талант калькулятора */
const COMMON_TREE_NODES: Record<string, string> = {
  "52:1137": "guild_of_mages_battle_phalanx_ranked",
  "52:1130": "almahada_ephemeral_thrill",
  "52:1135": "almahada_blood_sharpening",
  "49:957": "almahada_roundup",
  "1:40": "underwater_territory_long_standoff",
};

/**
 * Таланты классов в ячейках деревьев гильдий Альмахада (talents_by_class.csd, см. GameTree.slots):
 * "<дерево гильдии>:<талант игры>" → талант калькулятора. 49 Авантюристы, 50 Ассасины, 52 Маги.
 * Таланты калькулятора «Гильдия Альмахада: …» у Мага — Ассасины (branch guild_assassins).
 */
const everyGuild = (nodeId: number, talent: string): Record<string, string> =>
  Object.fromEntries(GUILD_TREES.map((g) => [`${g.treeId}:${nodeId}`, talent]));

const GUILD_SLOT_NODES: Record<string, Record<string, string>> = {
  mage: {
    "49:930": "guild_of_almahada_elemental_power", "50:930": "guild_of_almahada_elemental_power", "52:930": "guild_of_almahada_elemental_power",
    "49:1025": "mage_overload_plus_adventurers_guild", "50:1025": "mage_overload_plus_almahada_guild", "52:1025": "mage_overload_plus_mages_guild",
    "49:1027": "mage_fireball_plus_adventurers_guild_ranked",
    "52:1169": "mage_stone_shards_plus_mages_guild_ranked",
  },
  priest: {
    "49:1022": "priest_tears_of_harad_plus_adventurers_guild", "50:1022": "priest_tears_of_harad_plus_assassins_guild", "52:1022": "priest_tears_of_harad_plus_adventurers_guild",
    "49:1021": "priest_mystical_mark_plus_adventurers_guild", "50:1021": "priest_mystical_mark_plus_assassins_guild", "52:1021": "priest_mystical_mark_plus_adventurers_guild",
  },
  seeker: {
    "49:1007": "seeker_slash_plus_guild", "50:1007": "seeker_slash_plus_guild", "52:1007": "seeker_slash_plus_guild",
    "49:1009": "seeker_dangerous_strike_crit_adventurers_guild",
  },
  ranger: {
    "49:1073": "ranger_powerful_shot_plus_adventurers_guild", "50:1073": "ranger_powerful_shot_plus_assassins_guild", "52:1073": "ranger_powerful_shot_plus_adventurers_guild",
  },
  druid: {
    "49:1085": "druid_whirlwind_plus_almahada_guild", "50:1085": "druid_whirlwind_plus_almahada_guild", "52:1085": "druid_whirlwind_plus_almahada_guild",
    "49:1088": "druid_lightning_plus_almahada_guild",
    "49:1001": "druid_vegetation", "50:1001": "druid_vegetation", "52:1001": "druid_vegetation",
    "49:1002": "druid_forest_adept",
  },
  warden: {
    "49:1080": "warden_powerful_strike_plus_adventurers_guild", "50:1080": "warden_powerful_strike_plus_assassins_guild", "52:1080": "warden_powerful_strike_plus_mages_guild",
    "52:1154": "warden_powerful_lunge_plus_mages_guild",
  },
  barbarian: { "49:937": "barbarian_sworn_enemy" },
  rogue: { "49:940": "rogue_quick_kill" },
  shaman: { ...everyGuild(941, "shaman_heavens_fury"), "52:1107": "shaman_healers_wrath" },
  hunter: { ...everyGuild(944, "hunter_strike_first"), "49:945": "hunter_armor_piercing_arrows", "52:1108": "hunter_contempt" },
  chieftain: { ...everyGuild(947, "chieftain_proportionality"), "49:948": "chieftain_predatory_wrath" },
  death_knight: { "49:914": "death_knight_screaming_harvest" },
  necromancer: { ...everyGuild(916, "necromancer_bonds_of_damned"), "49:917": "necromancer_ruthless_extermination" },
  reaper: everyGuild(910, "reaper_bloodbath"),
};

/**
 * Свои узлы классов (кроме Мага): ветки дерева класса по подветке игры и "<дерево>:<талант>" → талант калькулятора.
 * Искатель (дерево 21): см. data/classes/seeker/talents.ts.
 */
const CLASS_NODES: Record<string, { branches: Record<number, string>; talents: Record<string, string> }> = {
  // Паладин (дерево 17): Воздаяние 0–2, Святой воин 3–5, Оплот веры 6–8
  paladin: {
    branches: {},
    talents: {
      "17:686": "paladin_cleansing_plus_holy_warrior",
      "17:682": "paladin_cleansing_plus_retribution",
      "17:683": "paladin_solar_seal_plus",
      "17:681": "paladin_harad_banner_plus_retribution",
    },
  },
  // Жрец (дерево 26): Служение свету 0–2, Инквизиция 3–5, Священный гнев 6–8
  priest: {
    branches: {},
    talents: {
      "26:647": "priest_tears_of_harad_plus_covenant",
      "26:648": "priest_tears_of_harad_plus_inquisition",
      "26:652": "priest_tears_of_harad_plus_holy_wrath",
      "26:649": "priest_retribution_plus_inquisition",
      "26:651": "priest_mystical_mark_plus_inquisition",
      "26:655": "priest_light_judgment_plus_holy_wrath",
    },
  },
  // Храмовник (дерево 13): Твердыня веры 0–2, Хранитель клятвы 3–5, Тактик 6–8
  templar: {
    branches: {},
    talents: {
      "13:696": "templar_censure_plus_oath_keeper",
      "13:692": "templar_whirlwind_plus_faith_bastion",
      "13:245": "templar_forbidden_technique_plus_faith_bastion",
      "13:246": "templar_life_particle_plus",
    },
  },
  // Разящий клинок (дерево 22): Танцующий по ветру 0–2, Безудержный натиск 3–5, Проворство пера 6–8
  blade_dancer: {
    branches: {},
    talents: {
      "22:431": "bd_sharpened_blades",
      "22:432": "bd_lightning_rend",
      "22:433": "bd_weakness_suppression",
      "22:436": "bd_virtuoso",
    },
  },
  // Рейнджер (дерево 23): Виртуозная канонада 0–2, Массивный обстрел 3–5, Аномальная неуловимость 6–8
  ranger: {
    branches: {},
    talents: {
      "23:744": "ranger_powerful_shot_plus_massive_barrage",
      "23:745": "ranger_arrow_rain_plus_massive_barrage",
    },
  },
  // Друид (дерево 27): Щедрость леса 0–2, Разгневанный источник 3–5, Разреженные небеса 6–8
  druid: {
    branches: {},
    talents: {
      "27:709": "druid_lightning_plus_minor",
      "27:711": "druid_insect_swarm_plus_minor",
      // 1 ранг — узел 708 (ряд 21); 249 (ряд 10) — 3 ранга, чисел нет
      "27:708": "druid_elemental_support_plus_minor",
      "27:441": "druid_myriads_of_forest",
    },
  },
  // Страж (дерево 18): Необузданная воля 0–2, Секира хранителя 3–5, Опаление гневом 6–8
  warden: {
    branches: {},
    talents: {
      "18:756": "warden_powerful_strike_plus_guardian_axe",
      "18:253": "warden_powerful_lunge_plus_minor",
      "18:199": "warden_inner_harmony",
    },
  },
  // Ловчий (дерево 39): Единство хранителей 0–2, Двуединый раж 3–5, Воодушевление леса 6–8
  beastmaster: {
    branches: {},
    talents: {
      "39:726": "beastmaster_moonlight_plus_forest_inspiration",
      "39:451": "beastmaster_lotus_majesty",
    },
  },
  seeker: {
    branches: { 53: "seeker_steel_whirlwind", 54: "seeker_ruthlessness", 55: "seeker_righteous_fury" },
    talents: {
      "21:241": "seeker_dangerous_strike_plus_minor",
      "21:207": "seeker_debilitating_pain",
      // Стальной смерч
      "21:659": "seeker_inner_rage_plus",
      // Беспощадность
      "21:663": "seeker_bloodlust_plus_ruthlessness",
      // Праведная ярость
      "21:667": "seeker_slash_plus_righteous_fury",
    },
  },
  // Классы Легиона: ключевые таланты веток. Узлы «Навык +» считает features/params/skill-plus.ts
  barbarian: { branches: {}, talents: { "19:366": "barbarian_execution" } },
  rogue: { branches: {}, talents: { "15:380": "rogue_blade_echo", "15:382": "rogue_technique_series" } },
  shaman: { branches: {}, talents: { "28:171": "shaman_static_discharge" } },
  hunter: { branches: {}, talents: {} },
  chieftain: {
    branches: {},
    talents: { "12:177": "chieftain_fauna_fury", "12:98": "chieftain_ground_tremor", "12:386": "chieftain_resonating_strikes", "12:387": "chieftain_consonance" },
  },
  death_knight: { branches: {}, talents: { "20:185": "death_knight_deadly_howl", "20:344": "death_knight_dark_baptism" } },
  necromancer: {
    branches: {},
    talents: { "29:186": "necromancer_pestilence", "29:362": "necromancer_unleashed_power", "29:360": "necromancer_undead_wrath" },
  },
  warlock: { branches: {}, talents: { "25:181": "warlock_darkness_scar", "25:347": "warlock_acid_tread" } },
  charmer: { branches: {}, talents: { "31:189": "charmer_face_of_death", "31:191": "charmer_dark_embrace", "31:339": "charmer_pack_power" } },
  reaper: { branches: {}, talents: { "40:353": "reaper_tearing_malice" } },
};

// ---------- Загрузка деревьев ----------

let TREES: Record<number, GameTree> | null = null;
/** Класс калькулятора → номер ячейки гильдии → талант */
let CLASS_SLOTS: Record<string, Record<string, SlotTalent>> = {};
let pending: Promise<void> | null = null;
const listeners = new Set<() => void>();

/** Деревья из уже прочитанного файла (тесты, импорт) */
export function setGameTrees(json: { trees: Record<string, GameTree>; classSlots?: Record<string, Record<string, SlotTalent>> }): void {
  TREES = Object.fromEntries(Object.values(json.trees).map((t) => [t.id, t]));
  CLASS_SLOTS = json.classSlots ?? {};
  cache.clear();
  listeners.forEach((f) => f());
}

export function loadGameTrees(): Promise<void> {
  if (TREES) return Promise.resolve();
  pending ??= fetch(`${import.meta.env.BASE_URL}game-data/trees.json`, { cache: "no-cache" })
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json();
    })
    .then(setGameTrees)
    .catch((e) => {
      pending = null;
      throw e;
    });
  return pending;
}

/** Загружает деревья и перерисовывает компонент, когда они придут; ошибка — текстом */
export function useGameTrees(): { ready: boolean; error: string | null } {
  const [, tick] = useState(0);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const f = () => tick((x) => x + 1);
    listeners.add(f);
    loadGameTrees().catch((e: unknown) => setError(String(e)));
    return () => {
      listeners.delete(f);
    };
  }, []);
  return { ready: TREES != null, error };
}

// ---------- Данные класса ----------

/** Ветки дерева класса по подветкам игры: строка выбора + 1, по три столбца вокруг узла подветки; общие таланты */
function autoBinding(classId: string, classTree: GameTree | undefined): TreeBinding {
  const subs = classTree?.subtrees ?? [];
  const own = CLASS_NODES[classId];
  const talents: Record<string, string> = { ...COMMON_TREE_NODES };
  for (const node of classTree?.nodes ?? []) {
    const id = COMMON_NODES[node.id];
    if (id) talents[`${classTree!.id}:${node.id}`] = id;
  }
  return {
    classTreeId: classTree?.id ?? -1,
    branchStartRow: subs.length ? Math.min(...subs.map((s) => s.row)) : Infinity,
    branches: subs.map((s) => ({
      id: own?.branches[s.id] ?? `branch_${s.id}`,
      name: s.name,
      cols: [s.col - 1, s.col, s.col + 1],
      subtree: s.id,
      icon: s.icon,
    })),
    guildTrees: GUILD_TREES,
    shipGraveyardTreeId: SHIP_GRAVEYARD,
    holidayTreeIds: HOLIDAY_TREES,
    talents: { ...talents, ...own?.talents, ...GUILD_SLOT_NODES[classId] },
  };
}

/** Дерево гильдии с талантами класса в ячейках; требования через ячейки — id этих талантов */
function withClassSlots(tree: GameTree, classId: string): GameTree {
  if (!tree.slots?.length) return tree;
  const own = CLASS_SLOTS[classId] ?? {};
  const pre = (list: number[]) => list.map((x) => (x < 0 ? own[-x]?.id : x)).filter((x): x is number => x != null);
  const slotNodes = tree.slots.flatMap((s) => (own[s.slot] ? [{ ...own[s.slot]!, row: s.row, col: s.col, pre: pre(s.pre) }] : []));
  return { ...tree, nodes: [...tree.nodes.map((n) => (n.pre.some((x) => x < 0) ? { ...n, pre: pre(n.pre) } : n)), ...slotNodes] };
}

const cache = new Map<string, ClassGameData>();

export function getGameData(classId: string | null): ClassGameData | null {
  const info = classId ? CLASSES[classId] : undefined;
  if (!classId || !info || info.tree == null) return null;
  const hit = cache.get(classId);
  if (hit) return hit;
  const ids = [info.tree, SHIP_GRAVEYARD, ...GUILD_TREES.map((g) => g.treeId), ...HOLIDAY_TREES];
  const trees = TREES ? ids.map((id) => TREES![id]).filter((t): t is GameTree => !!t).map((t) => withClassSlots(t, classId)) : [];
  const auto = autoBinding(classId, trees[0]);
  const binding: TreeBinding =
    classId === "mage"
      ? {
          ...MAGE_BINDING,
          branches: MAGE_BINDING.branches.map((b, i) => ({ ...b, subtree: auto.branches[i]?.subtree, icon: auto.branches[i]?.icon })),
          talents: { ...MAGE_BINDING.talents, ...GUILD_SLOT_NODES.mage },
        }
      : auto;
  const data: ClassGameData = { classId, trees, skillIcons: info.skillIcons, talentIcons: info.talentIcons, binding };
  if (TREES) cache.set(classId, data);
  return data;
}

export const iconUrl = (iconId: number | string) => `${import.meta.env.BASE_URL}game-icons/${iconId}.png`;

export const nodeKey = (tree: GameTree, node: { id: number }) => `${tree.id}:${node.id}`;

/** Описание узла с числами ранга (ранг 0 — как у первого); где чисел нет — «X» */
export function nodeText(node: GameNode, rank: number): string {
  const at = node.values?.ranks[Math.min(Math.max(rank, 1), node.values.ranks.length) - 1];
  return node.description.replace(/%(\d+)/g, (_, n: string) => {
    const i = Number(n) - 1;
    if (!at || (node.forum && !at[i])) return "X";
    const v = (at[i] ?? 0) / 10000;
    return node.values!.percent[i] ? `${Math.round(v * 10000) / 100}%` : String(Math.round(v * 100) / 100);
  });
}

export function findTree(data: ClassGameData, treeId: number): GameTree {
  const tree = data.trees.find((t) => t.id === treeId);
  if (!tree) throw new Error(`Нет дерева ${treeId}`);
  return tree;
}

/** Иконка таланта калькулятора — по первому привязанному к нему узлу */
export function talentIcon(data: ClassGameData | null, talentId: string): number | null {
  if (!data) return null;
  for (const [key, id] of Object.entries(data.binding.talents)) {
    if (id !== talentId) continue;
    const [treeId, nodeId] = key.split(":").map(Number);
    const node = data.trees.find((t) => t.id === treeId)?.nodes.find((n) => n.id === nodeId);
    if (node?.icon != null) return node.icon;
  }
  return data.talentIcons[talentId] ?? null;
}

/** id талантов калькулятора, у которых есть узел в дереве игры */
export const boundTalentIds = (data: ClassGameData) => new Set(Object.values(data.binding.talents));

/** К какой ветке/гильдии относится узел (null — общая часть дерева) */
export function areaOf(data: ClassGameData, tree: GameTree, node: GameNode): TreeArea | null {
  const b = data.binding;
  if (tree.id === b.classTreeId && node.row >= b.branchStartRow) {
    const branch = b.branches.find((x) => x.cols.includes(node.col));
    return branch ? { slot: "branch", id: branch.id } : null;
  }
  const guild = b.guildTrees.find((g) => g.treeId === tree.id);
  return guild ? { slot: "guild", id: guild.guild } : null;
}
