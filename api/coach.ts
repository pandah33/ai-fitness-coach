// Serverless endpoint for the coach (Vercel). NOT deployed yet: a public endpoint that calls a paid
// model must be protected first. It requires COACH_ACCESS_TOKEN (shared invite token) and refuses
// every request when that variable is unset.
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

export async function POST(request: Request): Promise<Response> {
  const token = process.env.COACH_ACCESS_TOKEN;
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!token || !apiKey) return json({ error: "Coach is not configured" }, 503);
  if (request.headers.get("authorization") !== `Bearer ${token}`) return json({ error: "Unauthorized" }, 401);
  const v = validateRequest(await request.json().catch(() => null));
  if (!v.ok) return json({ error: v.error }, 400);
  try {
    const out = await runCoach({ ...v, chunks: KNOWLEDGE, callModel: anthropic(apiKey, process.env.COACH_MODEL ?? "claude-haiku-5-5") });
    return json({ answer: out.answer, guard: out.guard, sources: out.sources });
  } catch {
    return json({ error: "The coach is unavailable right now." }, 500);
  }
}
