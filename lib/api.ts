"use client";

import { getSupabase } from "./supabase";

/** Call one of the app's own server routes as the signed-in person. */
export async function api<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const token = (await getSupabase()?.auth.getSession())?.data.session?.access_token;
  if (!token) return { ok: false, error: "Sign in to use this." };
  try {
    const res = await fetch(path, { method: init.method ?? "GET", headers: { Authorization: `Bearer ${token}`, ...(init.body ? { "Content-Type": "application/json" } : {}) }, body: init.body ? JSON.stringify(init.body) : undefined });
    const j = await res.json().catch(() => ({}));
    return res.ok ? { ok: true, data: j as T } : { ok: false, error: (j as { error?: string }).error ?? "That did not work. Try again." };
  } catch { return { ok: false, error: "No connection. Try again when you are online." }; }
}

let ai: Promise<boolean> | null = null;
/** Is the paid AI helper switched on for this building? */
export function aiAvailable(): Promise<boolean> {
  ai ??= getSupabase() ? fetch("/api/ask").then((r) => r.json()).then((j) => !!j.ai).catch(() => { ai = null; return false; }) : Promise.resolve(false);
  return ai;
}
