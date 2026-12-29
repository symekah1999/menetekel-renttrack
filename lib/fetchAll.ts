/** Supabase returns at most this many rows for one request. */
export const PAGE = 1000;

type Page = PromiseLike<{ data: Record<string, unknown>[] | null; error: { message: string } | null }>;

/**
 * Read a whole table page by page. Asking once would silently stop at 1,000
 * rows, which the ledger passes after about two years. Null if any page fails.
 */
export async function fetchAll(
  page: (from: number, to: number) => Page,
  onError?: (message: string) => void
): Promise<Record<string, unknown>[] | null> {
  const out: Record<string, unknown>[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await page(from, from + PAGE - 1);
    if (error || !data) { if (error) onError?.(error.message); return null; }
    out.push(...data);
    if (data.length < PAGE) return out;
  }
}
