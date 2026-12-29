"use client";

import { getSupabase } from "./supabase";
import { SYNC_EVENT } from "./cloud";
import { fetchAll } from "./fetchAll";

export interface CloudRow { id: string; synced?: boolean }
type Raw = Record<string, unknown>;

/**
 * A small shared list (repairs, meter readings, move-outs, settings). It is
 * saved on the device first and then sent, like everything else in the app.
 */
export function cloudTable<T extends CloudRow>(name: string, opt: {
  columns: string;
  order: string;
  toRow: (x: T) => Raw;
  fromRow: (r: Raw) => T;
  /** Rows that are only ever added keep the first version of themselves. */
  addOnly?: boolean;
  /** The table has a created_by column. */
  signed?: boolean;
}) {
  const key = `menetekel:t:${name}`;
  let missing = false;

  const load = (): T[] => {
    if (typeof window === "undefined") return [];
    try { const v = JSON.parse(localStorage.getItem(key) ?? "[]"); return Array.isArray(v) ? (v as T[]) : []; } catch { return []; }
  };
  const save = (list: T[]) => { try { localStorage.setItem(key, JSON.stringify(list)); } catch { /* storage full or blocked */ } };
  const notify = () => { if (typeof window !== "undefined") window.dispatchEvent(new Event(SYNC_EVENT)); };

  /** Send one row. `extra` carries what is too big to keep on the device, such as a photo. */
  async function push(x: T, extra: Raw = {}): Promise<boolean> {
    const sb = getSupabase();
    if (!sb) return false;
    const uid = (await sb.auth.getSession()).data.session?.user.id;
    if (!uid) return false;
    const body = { ...opt.toRow(x), ...extra };
    let error;
    if (opt.addOnly) ({ error } = await sb.from(name).upsert({ ...body, ...(opt.signed ? { created_by: uid } : {}) }, { onConflict: "id", ignoreDuplicates: true }));
    else {
      // Change it if it is there, add it if it is not. (An upsert would need permission for both at once.)
      const { data, error: e1 } = await sb.from(name).update(body).eq("id", x.id).select("id");
      error = e1;
      if (!e1 && (!data || data.length === 0)) ({ error } = await sb.from(name).insert({ ...body, ...(opt.signed ? { created_by: uid } : {}) }));
    }
    if (error) { missing = isMissing(error); return false; }
    missing = false;
    // Only mark it sent if it has not been changed again in the meantime.
    save(load().map((r) => (r.id === x.id && JSON.stringify(opt.toRow(r)) === JSON.stringify(opt.toRow(x)) ? { ...r, synced: true } : r)));
    return true;
  }

  return {
    load,
    /** The table is not in the database yet: supabase-release-2.sql has not been run. */
    missing: () => missing,
    async put(x: T, extra?: Raw): Promise<boolean> {
      const local = getSupabase() === null;
      const row = { ...x, synced: local };
      const list = load();
      save(list.some((r) => r.id === x.id) ? list.map((r) => (r.id === x.id ? row : r)) : [...list, row]);
      notify();
      if (local) return true;
      const ok = await push(row, extra);
      notify();
      return ok;
    },
    async sync(): Promise<void> {
      const sb = getSupabase();
      if (!sb) return;
      for (const x of load()) if (x.synced === false) await push(x);
      const data = await fetchAll(
        (from, to) => sb.from(name).select(opt.columns).order(opt.order, { ascending: true }).order("id", { ascending: true }).range(from, to) as never,
        (m) => { missing = isMissing({ message: m }); }
      );
      if (!data) return;
      missing = false;
      const waiting = load().filter((x) => x.synced === false);
      const ids = new Set(waiting.map((x) => x.id));
      save([...data.map((r) => ({ ...opt.fromRow(r), synced: true })).filter((x) => !ids.has(x.id)), ...waiting]);
      notify();
    },
  };
}

const isMissing = (e: { message?: string; code?: string }) => e.code === "42P01" || e.code === "PGRST205" || /could not find the table|does not exist/i.test(e.message ?? "");
