/**
 * Сохранённые сборки в localStorage — тот же ключ и формат, что у старого сайта
 * (js/storage.js), поэтому на одном домене старые сборки видны и здесь.
 */
import { useSyncExternalStore } from "react";

const KEY = "ws_calc_builds";

export interface SavedBuild {
  id: string;
  name: string;
  data: unknown;
  savedAt: number;
}

const listeners = new Set<() => void>();
let cache: SavedBuild[] | null = null;

function read(): SavedBuild[] {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    cache = raw ? (JSON.parse(raw) as SavedBuild[]) : [];
  } catch {
    cache = [];
  }
  return cache;
}

function write(builds: SavedBuild[]) {
  localStorage.setItem(KEY, JSON.stringify(builds));
  cache = builds;
  listeners.forEach((l) => l());
}

if (typeof window !== "undefined") {
  // Изменения из другой вкладки
  window.addEventListener("storage", (e) => {
    if (e.key === KEY) {
      cache = null;
      listeners.forEach((l) => l());
    }
  });
}

export function addBuild(name: string, snapshot: unknown) {
  write([...read(), { id: "b_" + Date.now(), name, data: snapshot, savedAt: Date.now() }]);
}

export function removeBuild(id: string) {
  write(read().filter((b) => b.id !== id));
}

/** Перезаписывает данные сборки текущим состоянием (имя и id не меняются). */
export function updateBuild(id: string, snapshot: unknown) {
  write(read().map((b) => (b.id === id ? { ...b, data: snapshot, savedAt: Date.now() } : b)));
}

/** Сборки, новые сверху */
export function useBuilds(): SavedBuild[] {
  const builds = useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    read,
    read,
  );
  return [...builds].sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0));
}
