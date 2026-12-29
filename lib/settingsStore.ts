"use client";

import { CloudRow, cloudTable } from "./cloudTable";

interface Setting extends CloudRow { value: unknown }
export const settingsTable = cloudTable<Setting>("settings", {
  columns: "id, value, updated_at", order: "id",
  toRow: (x) => ({ id: x.id, value: x.value, updated_at: new Date(Math.floor(Date.now() / 60_000) * 60_000).toISOString() }),
  fromRow: (r) => ({ id: String(r.id), value: r.value }),
});

export function readSetting<T>(id: string, fallback: T): T {
  const s = settingsTable.load().find((x) => x.id === id);
  return s && s.value !== null && s.value !== undefined ? (s.value as T) : fallback;
}
export const writeSetting = (id: string, value: unknown) => settingsTable.put({ id, value });
