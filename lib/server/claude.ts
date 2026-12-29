/** A small client for Anthropic's Messages API. Off until ANTHROPIC_API_KEY is set. */
const MODEL = () => process.env.ANTHROPIC_MODEL?.trim() || "claude-haiku-5-5";
export const aiOn = () => !!process.env.ANTHROPIC_API_KEY?.trim();

export type Part = { type: "text"; text: string } | { type: "image"; source: { type: "base64"; media_type: string; data: string } };
export interface Msg { role: "user" | "assistant"; content: string | Part[] }

export async function askClaude(system: string, messages: Msg[], maxTokens: number): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 40_000);
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST", signal: ctl.signal, cache: "no-store",
      headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY!.trim(), "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: MODEL(), max_tokens: maxTokens, system, messages }),
    });
    const j = (await res.json().catch(() => null)) as { content?: { type: string; text?: string }[]; error?: { type?: string } } | null;
    if (!res.ok) {
      // Say what the owner can act on, without passing the provider's raw message to the screen.
      return { ok: false, error: res.status === 401 ? "The AI key is not valid." : res.status === 429 ? "The AI service is busy. Try again in a minute." : `The AI service refused the request (${j?.error?.type ?? res.status}).` };
    }
    const text = (j?.content ?? []).filter((c) => c.type === "text").map((c) => c.text ?? "").join("").trim();
    return text ? { ok: true, text } : { ok: false, error: "No answer came back. Try asking another way." };
  } catch { return { ok: false, error: "The AI service could not be reached." }; }
  finally { clearTimeout(t); }
}
