"use client";

import { useEffect, useState } from "react";

export type Role = "owner" | "member" | "caretaker";
export const ROLE_LABEL: Record<Role, string> = { owner: "Owner", member: "Manager", caretaker: "Caretaker" };
export const ROLE_EVENT = "menetekel:role";

/** Pages a caretaker can open. The database enforces the same limits; this only keeps the screens tidy. */
export const CARETAKER_PAGES = ["/dashboard", "/collect", "/water", "/repairs", "/settings"];

export const isManager = (r: Role) => r !== "caretaker";
export const mayOpen = (r: Role, path: string) => isManager(r) || CARETAKER_PAGES.some((p) => path === p || path.startsWith(`${p}/`));
export const asRole = (v: unknown): Role => (v === "owner" || v === "caretaker" ? v : "member");

// Without cloud accounts there is one user, who owns everything.
let current: Role = "owner";
export const getRole = () => current;
export function setRole(r: Role): void {
  if (r === current) return;
  current = r;
  if (typeof window !== "undefined") window.dispatchEvent(new Event(ROLE_EVENT));
}
export function useRole(): Role {
  const [r, set] = useState<Role>(current);
  useEffect(() => {
    const read = () => set(current);
    read();
    window.addEventListener(ROLE_EVENT, read);
    return () => window.removeEventListener(ROLE_EVENT, read);
  }, []);
  return r;
}
