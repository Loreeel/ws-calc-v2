/*
 * Справочник экипировки из игры (tools/import-equipment.mjs → public/game-data/equipment.json).
 * Файл большой (≈1.4 МБ), поэтому грузится по запросу, один раз, а не входит в сборку. no-cache: браузер сверяет его
 * с сервером (ETag), чтобы после обновления справочника не показывать старый из кэша.
 */
import { useEffect, useState } from "react";
import { indexEquipment, type EquipmentData, type EquipmentIndex } from "@wscalc/calc";

let pending: Promise<EquipmentIndex> | null = null;

export function loadEquipment(): Promise<EquipmentIndex> {
  pending ??= fetch(`${import.meta.env.BASE_URL}game-data/equipment.json`, { cache: "no-cache" })
    .then((r) => {
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return r.json() as Promise<EquipmentData>;
    })
    .then(indexEquipment)
    .catch((e) => {
      pending = null;
      throw e;
    });
  return pending;
}

export function useEquipment(): { idx: EquipmentIndex | null; error: string | null } {
  const [idx, setIdx] = useState<EquipmentIndex | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    loadEquipment()
      .then((x) => alive && setIdx(x))
      .catch((e: unknown) => alive && setError(String(e)));
    return () => {
      alive = false;
    };
  }, []);
  return { idx, error };
}

/** Значение бонуса как в игре: проценты с десятыми, остальное целым (игра отбрасывает дробную часть) */
export function formatBonus(idx: EquipmentIndex, bonus: number, value: number): string {
  const percent = idx.data.bonuses[bonus]?.[1];
  if (percent) return `${Math.round(value * 100) / 100}%`;
  return String(Math.floor(value + 1e-9));
}

export const bonusName = (idx: EquipmentIndex, bonus: number) => idx.data.bonuses[bonus]?.[0] ?? `Бонус ${bonus}`;
