import { PGlite } from "@electric-sql/pglite";
import type { SupabaseClient } from "@supabase/supabase-js";
import { readFileSync } from "fs";

/** The project's own SQL files on a real Postgres. */
export async function realDb(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(`create role authenticated; create schema auth; create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to authenticated; alter default privileges in schema public grant all on tables to authenticated;`);
  for (const f of ["setup", "mpesa", "payments", "expenses", "release-2", "release-3", "release-3"]) await db.exec(readFileSync(`supabase-${f}.sql`, "utf8"));
  return db;
}

/** Just enough of the Supabase client, with the server's full access, for the server code to run against that database. */
export function adminOn(db: PGlite): SupabaseClient {
  const from = (table: string) => {
    const where: string[] = [], args: unknown[] = [];
    let op: "select" | "insert" | "update" | "delete" = "select", cols = "*", body: Record<string, unknown> = {}, tail = "", conflict = "", head = false, one: "" | "maybe" | "must" = "", back = false, limit = "";
    const add = (v: unknown) => { args.push(v !== null && typeof v === "object" ? JSON.stringify(v) : v); return `$${args.length}`; };
    const cond = (c: string, o: string) => (v: unknown) => { where.push(`${c} ${o} ${add(v)}`); return q; };
    const run = async () => {
      const w = () => (where.length ? ` where ${where.join(" and ")}` : "");
      try {
        let sql: string;
        if (op === "insert") { const k = Object.keys(body); sql = `insert into ${table} (${k.join(", ")}) values (${k.map((x) => add(body[x])).join(", ")})${conflict} returning *`; }
        else if (op === "update") sql = `update ${table} set ${Object.keys(body).map((k) => `${k} = ${add(body[k])}`).join(", ")}${w()} returning *`;
        else if (op === "delete") sql = `delete from ${table}${w()} returning *`;
        else sql = head ? `select count(*)::int as n from ${table}${w()}` : `select ${cols} from ${table}${w()}${tail}${limit}`;
        const r = await db.query<Record<string, unknown>>(sql, args);
        if (head) return { data: null, count: r.rows[0].n, error: null };
        const rows = r.rows.map((x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v instanceof Date ? v.toISOString() : v])));
        if (one) return { data: rows[0] ?? null, error: null };
        return { data: op === "select" || back ? rows : null, error: null };
      } catch (e) { return { data: null, count: null, error: { message: (e as Error).message, code: (e as { code?: string }).code } }; }
    };
    const q: Record<string, unknown> = {
      select: (c = "*", o?: { head?: boolean }) => { if (op === "select") { cols = c; head = !!o?.head; } else back = true; return q; },
      insert: (b: Record<string, unknown>) => { op = "insert"; body = b; return q; },
      upsert: (b: Record<string, unknown>, o: { onConflict: string; ignoreDuplicates?: boolean }) => {
        op = "insert"; body = b;
        const pred = o.onConflict === "checkout_id" && table === "payments" ? " where checkout_id is not null" : "";
        conflict = ` on conflict (${o.onConflict})${pred} do ${o.ignoreDuplicates ? "nothing" : `update set ${Object.keys(b).map((k) => `${k} = excluded.${k}`).join(", ")}`}`; return q;
      },
      update: (b: Record<string, unknown>) => { op = "update"; body = b; return q; }, delete: () => { op = "delete"; return q; },
      eq: (c: string, v: unknown) => cond(c, "=")(v), neq: (c: string, v: unknown) => cond(c, "<>")(v), gte: (c: string, v: unknown) => cond(c, ">=")(v), gt: (c: string, v: unknown) => cond(c, ">")(v),
      is: (c: string) => { where.push(`${c} is null`); return q; }, in: (c: string, v: unknown[]) => { where.push(`${c} in (${v.map(add).join(", ")})`); return q; },
      match: (m: Record<string, unknown>) => { for (const [k, v] of Object.entries(m)) cond(k, "=")(v); return q; },
      order: (c: string, o?: { ascending?: boolean }) => { tail += `${tail ? "," : " order by"} ${c}${o?.ascending === false ? " desc" : ""}`; return q; },
      limit: (n: number) => { limit = ` limit ${n}`; return q; }, range: (a: number, b: number) => { limit = ` limit ${b - a + 1} offset ${a}`; return q; },
      maybeSingle: () => { one = "maybe"; return q; }, single: () => { one = "must"; return q; },
      then: (ok: (v: unknown) => unknown, no?: (e: unknown) => unknown) => run().then(ok, no),
    };
    return q;
  };
  return { from } as unknown as SupabaseClient;
}
