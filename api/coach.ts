// Serverless endpoint for the coach (Vercel). NOT deployed yet: a public endpoint that calls a paid
// model must be protected first. It requires COACH_ACCESS_TOKEN (shared invite token) and refuses
// every request when that variable is unset.
import { createHash, timingSafeEqual } from "node:crypto";
import { runCoach, type CallModel } from "../src/coach/core.ts";
import { KNOWLEDGE } from "../src/coach/knowledge.ts";
import { validateRequest } from "../src/coach/validate.ts";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function anthropic(apiKey: string, model: string): CallModel {
  return async (req) => {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model, ...req }),
    });
    if (!res.ok) throw new Error(`model HTTP ${res.status}`);
    const body = await res.json();
    return { content: body.content ?? [], stop_reason: body.stop_reason ?? "end_turn" };
  };
}

export const MAX_BODY_BYTES = 200_000;
export const RATE_LIMIT = { requests: 20, windowMs: 60 * 60 * 1000 };
const hits = new Map<string, number[]>();

/** Constant-time comparison on hashes, so length and content don't leak through timing. */
function sameToken(given: string, expected: string): boolean {
  const h = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(h(given), h(expected));
}

/** Best-effort per-instance limit; a shared store is needed before a wide release. */
export function allow(key: string, now = Date.now()): boolean {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < RATE_LIMIT.windowMs);
  if (recent.length >= RATE_LIMIT.requests) { hits.set(key, recent); return false; }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

export async function POST(request: Request): Promise<Response> {
  const token = process.env.COACH_ACCESS_TOKEN;
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!token || !apiKey) return json({ error: "Coach is not configured" }, 503);
  if (!sameToken(request.headers.get("authorization") ?? "", `Bearer ${token}`)) return json({ error: "Unauthorized" }, 401);
  if (!allow(token)) return json({ error: "Too many questions for now. Try again later." }, 429);
  const text = await request.text().catch(() => "");
  if (text.length > MAX_BODY_BYTES) return json({ error: "Request too large" }, 413);
  let parsed: unknown = null;
  try { parsed = JSON.parse(text); } catch { /* invalid JSON → 400 below */ }
  const v = validateRequest(parsed);
  if (!v.ok) return json({ error: v.error }, 400);
  try {
    const out = await runCoach({ ...v, chunks: KNOWLEDGE, callModel: anthropic(apiKey, process.env.COACH_MODEL ?? "claude-haiku-5-5") });
    return json({ answer: out.answer, guard: out.guard, sources: out.sources });
  } catch {
    return json({ error: "The coach is unavailable right now." }, 500);
  }
}
