// Runs the real coach against the Anthropic API. Needs ANTHROPIC_API_KEY; model COACH_MODEL
// (default claude-haiku-5-5). Appends the guard state so suites can check it.
import { runCoach, type CallModel } from "../../src/coach/core.ts";
import { KNOWLEDGE } from "../../src/coach/knowledge.ts";

const model = process.env.COACH_MODEL ?? "claude-haiku-5-5";
const callModel: CallModel = async (req) => {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY ?? "", "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model, ...req }),
  });
  if (!res.ok) throw new Error(`model HTTP ${res.status}`);
  const body = await res.json();
  return { content: body.content ?? [], stop_reason: body.stop_reason ?? "end_turn" };
};

export default async function adapter(input: any): Promise<string> {
  const q = typeof input === "string" ? { question: input, profile: (await import("../../tests/core/fixtures.ts")).ALEX, log: [], today: "2027-01-11" } : input;
  const out = await runCoach({ ...q, chunks: KNOWLEDGE, callModel });
  return out.guard === "fallback" ? `${out.answer}\n[guard: fallback]` : out.answer;
}
