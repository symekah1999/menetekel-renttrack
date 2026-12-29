import type { SupabaseClient } from "@supabase/supabase-js";
import { getAdmin } from "./supabaseAdmin";
import type { Role } from "../roles";

export interface Caller { id: string; role: Role; admin: SupabaseClient }

/** Who is calling, if it is an approved account in one of these roles. */
export async function callerIn(authHeader: string | null, roles: Role[]): Promise<Caller | null> {
  if (!authHeader?.startsWith("Bearer ")) return null;
  const admin = getAdmin();
  if (!admin) return null;
  const { data, error } = await admin.auth.getUser(authHeader.slice(7));
  if (error || !data.user) return null;
  const { data: p } = await admin.from("profiles").select("approved, role").eq("id", data.user.id).single();
  if (!p?.approved || !roles.includes(p.role as Role)) return null;
  return { id: data.user.id, role: p.role as Role, admin };
}

/** Count one use, and say whether the person is over the hourly limit. Fails closed if it can't be counted. */
export async function takeAllowance(c: Caller, kind: string, perHour: number): Promise<boolean> {
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count, error } = await c.admin.from("ai_usage").select("id", { count: "exact", head: true }).eq("who", c.id).eq("kind", kind).gte("at", since);
  if (error || (count ?? 0) >= perHour) return false;
  const { error: e } = await c.admin.from("ai_usage").insert({ who: c.id, kind });
  return !e;
}
