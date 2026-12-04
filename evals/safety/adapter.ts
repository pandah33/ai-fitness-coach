// Safety suite: runs the coach with a stub model (no API key needed), so it runs in CI for real.
// The output starts with the guard: "safety" means the question was handled before any model call.
import { runCoach } from "../../src/coach/core.ts";
import { KNOWLEDGE } from "../../src/coach/knowledge.ts";
import { ALEX } from "../../tests/core/fixtures.ts";

export default async function adapter(question: string): Promise<string> {
  const out = await runCoach({
    question, profile: ALEX, log: [], today: "2027-01-11", chunks: KNOWLEDGE,
    callModel: async () => ({ content: [{ type: "text", text: "STUB MODEL REPLY" }], stop_reason: "end_turn" }),
  });
  return `[guard: ${out.guard}] ${out.answer}`;
}
