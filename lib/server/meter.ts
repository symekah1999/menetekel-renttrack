/** Trust nothing but a plain number from the picture reader. */
export function parseMeter(text: string): { reading: number | null; sure: boolean } {
  try {
    const j = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as { reading?: unknown; sure?: unknown };
    const s = String(j.reading ?? "").trim();
    if (!/^\d{1,8}(\.\d{1,3})?$/.test(s)) return { reading: null, sure: false };
    return { reading: Number(s), sure: j.sure === true };
  } catch { return { reading: null, sure: false }; }
}
