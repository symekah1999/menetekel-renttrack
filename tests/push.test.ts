import { describe, expect, it, vi } from "vitest";
import { generateVAPIDKeys } from "web-push";
import { createECDH, randomBytes } from "crypto";
import https from "https";
import { EventEmitter } from "events";
import { notifyTeam } from "@/lib/server/push";

/** Runs the real library up to the moment it would go online. */
describe("phone alerts", () => {
  it("really sends, to approved people only, and forgets phones that are gone", async () => {
    const k = generateVAPIDKeys(), e = createECDH("prime256v1"); e.generateKeys();
    vi.stubEnv("VAPID_PUBLIC_KEY", k.publicKey); vi.stubEnv("VAPID_PRIVATE_KEY", k.privateKey);
    const keys = { p256dh: e.getPublicKey().toString("base64url"), auth: randomBytes(16).toString("base64url") };
    const calls: string[] = [], gone: string[] = [];
    vi.spyOn(https, "request").mockImplementation(((...a: unknown[]) => {
      const o = a.find((x) => typeof x === "object" && x !== null && ("path" in x || "pathname" in x)) as { path?: string; pathname?: string }, cb = a.find((x) => typeof x === "function") as (r: unknown) => void;
      const path = String(o.path ?? o.pathname); calls.push(path);
      const req = new EventEmitter() as EventEmitter & Record<string, unknown>;
      Object.assign(req, { write: () => true, setTimeout: () => req, destroy: () => req, end: () => { const r = new EventEmitter() as EventEmitter & Record<string, unknown>; r.statusCode = path.includes("old") ? 410 : 201; r.headers = {}; cb(r); r.emit("end"); return req; } });
      return req;
    }) as never);
    const sub = (id: string, who: string) => ({ endpoint: `https://fcm.googleapis.com/fcm/send/${id}`, keys, who });
    const admin = { from: (t: string) => ({
      select: () => (t === "profiles" ? { eq: () => Promise.resolve({ data: [{ id: "a", role: "owner" }, { id: "c", role: "caretaker" }] }) } : { limit: () => Promise.resolve({ data: [sub("one", "a"), sub("old", "a"), sub("care", "c"), sub("left", "z")] }) }),
      delete: () => ({ eq: (_: string, v: string) => { gone.push(v); return Promise.resolve({}); } }),
    }) } as never;
    await notifyTeam(admin, { title: "x", body: "y", url: "/" }, true);
    expect(calls.map((c) => c.split("/").pop()).sort()).toEqual(["old", "one"]);
    expect(gone).toHaveLength(1); expect(gone[0]).toContain("old");
    vi.restoreAllMocks(); vi.unstubAllEnvs();
  });
});
