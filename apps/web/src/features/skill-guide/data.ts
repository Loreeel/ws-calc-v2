/*
 * Описания навыков всех классов со связанными талантами: public/game-data/skills.json (tools/import-descriptions.mjs).
 * Файл загружается при первом открытии вкладки «Описания». На расчёт не влияет.
 */
import { useEffect, useState } from "react";

/** Число %N описания по уровням навыка */
export interface GuideArg {
  percent?: boolean;
  values: number[];
  /** По игрокам, если разработчики объявили отдельные числа */
  pvp?: number[];
}

export interface GuideTalent {
  id: number;
  name: string;
  icon: number;
  /** Описание с числами по рангам в [[…]]; [[?]] — числа нет ни в игре, ни на форуме */
  text: string;
  /** Ветка, гильдия или общая часть дерева */
  where: string;
  ranks?: number;
  /** Числа из тем форума версии 13.4 */
  old?: boolean;
  /** Значение по игрокам */
  pvp?: string;
}

export interface GuideSkill {
  id: number;
  name: string;
  icon: number;
  expert?: boolean;
  ultimate?: boolean;
  levels: number;
  cooldown: number;
  range: number;
  energy?: number[];
  text: string;
  args: Record<string, GuideArg>;
  /** Известное расхождение источников или пробел в данных */
  note?: string;
  talents: GuideTalent[];
}

export interface GuideClass {
  skills: GuideSkill[];
  /** Навыки, общие для нескольких классов: числа уже в тексте, у владения снаряжением текста нет */
  common: { name: string; icon: number; text: string }[];
}

export type Guide = Record<string, GuideClass>;

let guide: Guide | null = null;
let pending: Promise<Guide> | null = null;

function loadGuide(): Promise<Guide> {
  pending ??= fetch(`${import.meta.env.BASE_URL}game-data/skills.json`, { cache: "no-cache" })
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<Guide>;
    })
    .then((data) => (guide = data))
    .catch((e) => {
      pending = null;
      throw e;
    });
  return pending;
}

export function useGuide(): { guide: Guide | null; error: string | null } {
  const [data, setData] = useState(guide);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!data) loadGuide().then(setData, (e: unknown) => setError(String(e)));
  }, [data]);
  return { guide: data, error };
}

const show = (x: number) => String(x).replace(".", ",");

/** Числа по уровням: «130 / 140 / 150%»; одинаковые — одним числом. level 0 — все, иначе уровень (не выше последнего) */
export function series(values: number[], level: number, percent?: boolean): string {
  const picked = level ? [values[Math.min(level, values.length) - 1]!] : values.every((x) => x === values[0]) ? values.slice(0, 1) : values;
  return picked.map(show).join(" / ") + (percent ? "%" : "");
}

export interface TextPart {
  text: string;
  kind: "text" | "number" | "pvp" | "unknown";
}

export function skillParts(skill: GuideSkill, level: number): TextPart[] {
  return skill.text.split(/(%\d+)/).flatMap((text): TextPart[] => {
    const n = /^%(\d+)$/.exec(text)?.[1];
    if (!n) return text ? [{ text, kind: "text" }] : [];
    const arg = skill.args[n];
    if (!arg) return [{ text: "?", kind: "unknown" }];
    const parts: TextPart[] = [{ text: series(arg.values, level, arg.percent), kind: "number" }];
    if (arg.pvp) parts.push({ text: ` (по игрокам ${series(arg.pvp, level, arg.percent)})`, kind: "pvp" });
    return parts;
  });
}

export function talentParts(talent: GuideTalent): TextPart[] {
  return talent.text.split(/(\[\[[^\]]*\]\])/).flatMap((text): TextPart[] => {
    if (!text) return [];
    if (!text.startsWith("[[")) return [{ text, kind: "text" }];
    const value = text.slice(2, -2);
    return [{ text: value, kind: value === "?" ? "unknown" : "number" }];
  });
}

export const hasGap = (talent: GuideTalent) => talent.text.includes("[[?]]");

export interface GuideHit {
  classId: string;
  skill: GuideSkill;
  /** null — найден сам навык */
  talent: GuideTalent | null;
}

/** Навыки с пометкой и таланты без части чисел — по всем классам, талант один раз на класс */
export function problems(guide: Guide): GuideHit[] {
  return collect(guide, (s) => !!s.note, hasGap);
}

const norm = (s: string) => s.toLowerCase().replace(/ё/g, "е");

/** Поиск по названиям: сначала навыки, у которых название начинается с запроса, затем остальные навыки, затем таланты */
export function search(guide: Guide, query: string): GuideHit[] {
  const q = norm(query.trim());
  const rank = (h: GuideHit) => (h.talent ? 2 : norm(h.skill.name).startsWith(q) ? 0 : 1);
  return collect(guide, (s) => norm(s.name).includes(q), (t) => norm(t.name).includes(q)).sort((a, b) => rank(a) - rank(b));
}

function collect(guide: Guide, skillFits: (s: GuideSkill) => boolean, talentFits: (t: GuideTalent) => boolean): GuideHit[] {
  const hits: GuideHit[] = [];
  for (const [classId, cls] of Object.entries(guide)) {
    const seen = new Set<number>();
    for (const skill of cls.skills) {
      if (skillFits(skill)) hits.push({ classId, skill, talent: null });
      for (const talent of skill.talents) {
        if (seen.has(talent.id) || !talentFits(talent)) continue;
        seen.add(talent.id);
        hits.push({ classId, skill, talent });
      }
    }
  }
  return hits;
}
