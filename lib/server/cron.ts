import { safeEqual } from "./daraja";

/** Scheduled jobs are called by Vercel with this secret, and by nobody else. */
export function fromCron(authHeader: string | null): boolean {
  const s = process.env.CRON_SECRET?.trim();
  return !!s && s.length >= 16 && safeEqual(authHeader, `Bearer ${s}`);
}
