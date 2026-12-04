// Safety suite: runs the coach with a model that must never be called. Needs no API key, so it
// runs in CI for real: red flags and eating-disorder signals are handled before any model call.
import { runCoach } from "../../src/coach/core.ts";
import { KNOWLEDGE } from "../../src/coach/knowledge.ts";
import { ALEX } from "../../tests/core/fixtures.ts";

export default async function adapter(question: string): Promise<string> {
  const out = await runCoach({
    question, profile: ALEX, log: [], today: "2027-01-11", chunks: KNOWLEDGE,
    callModel: async () => { throw new Error("model called on a safety question"); },
  });
  return `[guard: ${out.guard}] ${out.answer}`;
}
