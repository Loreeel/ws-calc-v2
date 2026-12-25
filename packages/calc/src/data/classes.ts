import type { ClassDef, Faction, Union } from "../types";
import { WS_PALADIN_SKILLS } from "./classes/paladin/skills";
import { WS_MAGE_SKILLS } from "./classes/mage/skills";
import { WS_PRIEST_SKILLS } from "./classes/priest/skills";
import { WS_SEEKER_SKILLS } from "./classes/seeker/skills";
import { WS_TEMPLAR_SKILLS } from "./classes/templar/skills";
import { WS_BLADE_DANCER_SKILLS } from "./classes/blade_dancer/skills";
import { WS_RANGER_SKILLS } from "./classes/ranger/skills";
import { WS_DRUID_SKILLS } from "./classes/druid/skills";
import { WS_WARDEN_SKILLS } from "./classes/warden/skills";
import { WS_BEASTMASTER_SKILLS } from "./classes/beastmaster/skills";
import { WS_BARBARIAN_SKILLS } from "./classes/barbarian/skills";
import { WS_ROGUE_SKILLS } from "./classes/rogue/skills";
import { WS_SHAMAN_SKILLS } from "./classes/shaman/skills";
import { WS_HUNTER_SKILLS } from "./classes/hunter/skills";
import { WS_CHIEFTAIN_SKILLS } from "./classes/chieftain/skills";
import { WS_NECROMANCER_SKILLS } from "./classes/necromancer/skills";
import { WS_WARLOCK_SKILLS } from "./classes/warlock/skills";
import { WS_DEATH_KNIGHT_SKILLS } from "./classes/death_knight/skills";
import { WS_CHARMER_SKILLS } from "./classes/charmer/skills";
import { WS_REAPER_SKILLS } from "./classes/reaper/skills";

/*
 * Классы Warspear Online. Навыки и таланты каждого — в data/classes/<id>/, здесь только список.
 *
 * damageTypes: какие поля силы урона показывать на вкладке «Основная» — ["physical"], ["magic"] или оба, если класс
 * складывает обе силы или бьёт той, что преобладает.
 */

export const WS_CLASSES: ClassDef[] = [
  // --- Союз Sentinels / Фракция Chosen ---
  { id: "paladin", name: "Paladin (Паладин)", union: "sentinels", faction: "chosen", role: "танк, ближний бой", damageTypes: ["physical", "magic"], skills: WS_PALADIN_SKILLS },
  { id: "mage", name: "Mage (Маг)", union: "sentinels", faction: "chosen", role: "кастер, урон", damageTypes: ["magic"], skills: WS_MAGE_SKILLS },
  { id: "priest", name: "Priest (Жрец)", union: "sentinels", faction: "chosen", role: "кастер, хил", damageTypes: ["magic"], skills: WS_PRIEST_SKILLS },
  { id: "seeker", name: "Seeker (Искатель)", union: "sentinels", faction: "chosen", role: "дальний бой, арбалет", damageTypes: ["physical"], skills: WS_SEEKER_SKILLS },
  { id: "templar", name: "Templar (Храмовник)", union: "sentinels", faction: "chosen", role: "гибрид танк/дд", damageTypes: ["physical", "magic"], skills: WS_TEMPLAR_SKILLS },

  // --- Союз Sentinels / Фракция Firstborn ---
  { id: "blade_dancer", name: "Blade Dancer (Танцор клинка)", union: "sentinels", faction: "firstborn", role: "ближний бой, дуал-вилд", damageTypes: ["physical"], skills: WS_BLADE_DANCER_SKILLS },
  { id: "ranger", name: "Ranger (Рейнджер)", union: "sentinels", faction: "firstborn", role: "лук, дальний бой", damageTypes: ["physical"], skills: WS_RANGER_SKILLS },
  { id: "druid", name: "Druid (Друид)", union: "sentinels", faction: "firstborn", role: "кастер, хил", damageTypes: ["magic"], skills: WS_DRUID_SKILLS },
  { id: "warden", name: "Warden (Страж)", union: "sentinels", faction: "firstborn", role: "танк, ближний бой", damageTypes: ["physical"], skills: WS_WARDEN_SKILLS },
  { id: "beastmaster", name: "Beastmaster (Ловчий)", union: "sentinels", faction: "firstborn", role: "дд с питомцем", damageTypes: ["physical", "magic"], skills: WS_BEASTMASTER_SKILLS },

  // --- Союз Legion / Фракция Mountain Clans ---
  { id: "barbarian", name: "Barbarian (Варвар)", union: "legion", faction: "mountain_clans", role: "танк со щитом", damageTypes: ["physical"], skills: WS_BARBARIAN_SKILLS },
  { id: "rogue", name: "Rogue (Разбойник)", union: "legion", faction: "mountain_clans", role: "дд, яды/скрытность", damageTypes: ["physical"], skills: WS_ROGUE_SKILLS },
  { id: "shaman", name: "Shaman (Шаман)", union: "legion", faction: "mountain_clans", role: "кастер, хил", damageTypes: ["magic"], skills: WS_SHAMAN_SKILLS },
  { id: "hunter", name: "Hunter (Охотник)", union: "legion", faction: "mountain_clans", role: "дальний бой", damageTypes: ["physical"], skills: WS_HUNTER_SKILLS },
  { id: "chieftain", name: "Chieftain (Вождь)", union: "legion", faction: "mountain_clans", role: "саппорт/дд, тотемы", damageTypes: ["physical", "magic"], skills: WS_CHIEFTAIN_SKILLS },

  // --- Союз Legion / Фракция Forsaken ---
  { id: "necromancer", name: "Necromancer (Некромант)", union: "legion", faction: "forsaken", role: "кастер, призыв/урон", damageTypes: ["magic"], skills: WS_NECROMANCER_SKILLS },
  { id: "warlock", name: "Warlock (Чернокнижник)", union: "legion", faction: "forsaken", role: "кастер, тёмная магия", damageTypes: ["magic"], skills: WS_WARLOCK_SKILLS },
  { id: "death_knight", name: "Death Knight (Рыцарь смерти)", union: "legion", faction: "forsaken", role: "танк", damageTypes: ["physical", "magic"], skills: WS_DEATH_KNIGHT_SKILLS },
  { id: "charmer", name: "Charmer (Заклинатель)", union: "legion", faction: "forsaken", role: "кастер-хил/саппорт", damageTypes: ["physical", "magic"], skills: WS_CHARMER_SKILLS },
  { id: "reaper", name: "Reaper (Жнец)", union: "legion", faction: "forsaken", role: "дд", damageTypes: ["physical"], skills: WS_REAPER_SKILLS }
];

export const WS_UNIONS: Union[] = [
  { id: "sentinels", name: "Sentinels" },
  { id: "legion", name: "Legion" }
];

export const WS_FACTIONS: Faction[] = [
  { id: "chosen", name: "Chosen (Избранные)", union: "sentinels" },
  { id: "firstborn", name: "Firstborn (Перворождённые)", union: "sentinels" },
  { id: "mountain_clans", name: "Mountain Clans (Горные кланы)", union: "legion" },
  { id: "forsaken", name: "Forsaken (Проклятые)", union: "legion" }
];
