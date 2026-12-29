"use client";

import { CloudRow, cloudTable } from "./cloudTable";
import { readSetting } from "./settingsStore";

export interface WaterPrice { perUnit: number; fixed: number }
export const waterPrice = () => readSetting<WaterPrice>("water", { perUnit: 0, fixed: 0 });

export interface Reading extends CloudRow {
  year: number; month: number; floor: number; unit: string;
  prev: number; now: number; charge: number; createdAt: string; hasPhoto?: boolean;
}
export const readingsTable = cloudTable<Reading>("meter_readings", {
  columns: "id, year, month, floor, unit, prev, now, charge, created_at", order: "created_at", addOnly: true, signed: true,
  toRow: (x) => ({ id: x.id, year: x.year, month: x.month, floor: x.floor, unit: x.unit, prev: x.prev, now: x.now, charge: x.charge, created_at: x.createdAt }),
  fromRow: (r) => ({
    id: String(r.id), year: Number(r.year), month: Number(r.month), floor: Number(r.floor), unit: String(r.unit),
    prev: Number(r.prev), now: Number(r.now), charge: Number(r.charge), createdAt: String(r.created_at),
  }),
});

/** Units used, times the price, plus the fixed part. Whole shillings. */
export function waterCharge(prev: number, now: number, p: WaterPrice): number {
  return Math.max(0, Math.round((now - prev) * p.perUnit + p.fixed));
}

/** The latest reading for a unit in a month, and the one that ended the month before it. */
export function readingsFor(all: Reading[], floor: number, unit: string, year: number, month: number): { here: Reading | null; before: Reading | null } {
  const mine = all.filter((r) => r.floor === floor && r.unit === unit)
    .sort((a, b) => a.year * 12 + a.month - (b.year * 12 + b.month) || a.createdAt.localeCompare(b.createdAt));
  const at = year * 12 + month;
  const last = (l: Reading[]) => l[l.length - 1] ?? null;
  return { here: last(mine.filter((r) => r.year * 12 + r.month === at)), before: last(mine.filter((r) => r.year * 12 + r.month < at)) };
}

/** Why a reading can't be right, or null. */
export function readingProblem(prev: number, now: number, usual: number | null): string | null {
  if (!Number.isFinite(prev) || !Number.isFinite(now) || prev < 0 || now < 0) return "Enter both readings as numbers.";
  if (now < prev) return "The new reading is lower than the last one. Check the figures, or if the meter was replaced, start the previous reading at 0.";
  if (usual !== null && usual > 0 && now - prev > usual * 3 && now - prev > 10) return `That is ${(now - prev).toLocaleString()} units, over three times the usual ${Math.round(usual).toLocaleString()}. Check it before saving.`;
  return null;
}

export function usualUse(all: Reading[], floor: number, unit: string, year: number, month: number): number | null {
  const byMonth = new Map<number, number>();
  for (const r of [...all].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    if (r.floor === floor && r.unit === unit && r.year * 12 + r.month < year * 12 + month) byMonth.set(r.year * 12 + r.month, r.now - r.prev);
  }
  const u = [...byMonth.values()].slice(-6);
  return u.length >= 2 ? u.reduce((s, x) => s + x, 0) / u.length : null;
}
