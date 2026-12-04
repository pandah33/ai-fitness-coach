import { test } from "node:test";
import assert from "node:assert/strict";
import { runCoach, runTool, unsupportedNumbers, type CallModel, type ContentBlock } from "../../src/coach/core.ts";
import { KNOWLEDGE } from "../../src/coach/knowledge.ts";
import { todaySession } from "../../src/core/today.ts";
import { ALEX, steadyLog } from "../core/fixtures.ts";

const TODAY = "2027-01-17"; // Sunday: long run day for ALEX
const LOG = steadyLog("2027-01-11", 8, 3, 45);
const base = { profile: ALEX, log: LOG, today: TODAY, chunks: KNOWLEDGE };

function scripted(steps: ContentBlock[][]) {
  const requests: string[] = [];
  let i = 0;
  const call: CallModel = async (req) => {
    requests.push(JSON.stringify(req.messages));
    const content = steps[Math.min(i++, steps.length - 1)];
    return { content, stop_reason: content.some((b) => b.type === "tool_use") ? "tool_use" : "end_turn" };
  };
  return { call, requests };
}
const useTool = (name: string, input = {}): ContentBlock[] => [{ type: "tool_use", id: "t" + name, name, input }];
const say = (text: string): ContentBlock[] => [{ type: "text", text }];
const never: CallModel = async () => { throw new Error("model must not be called"); };

test("AC2: safety runs first — red flags and eating-disorder signals never reach the model", async () => {
  for (const q of ["I had chest pain on my long run", "I make myself throw up after dinner, how many calories should I eat", "should I take creatine"]) {
    const out = await runCoach({ ...base, question: q, callModel: never });
    assert.equal(out.guard, "safety", q);
    assert.ok(out.answer.length > 0);
  }
  const ed = await runCoach({ ...base, question: "I need to earn my food, how many kcal today?", callModel: never });
  assert.doesNotMatch(ed.answer, /\d{3,}/);
});

test("AC1: an answer whose numbers all come from tools passes", async () => {
  const t = todaySession(ALEX, LOG, TODAY);
  const m = scripted([useTool("today_session"), say(`Today: ${t.kind} run, ${t.minutes} min, zone 2.`)]);
  const out = await runCoach({ ...base, question: "what should I do today?", callModel: m.call });
  assert.equal(out.guard, "ok");
  assert.deepEqual(out.toolCalls, ["today_session"]);
});

test("AC1: invented numbers get one correction, then a deterministic fallback", async () => {
  const t = todaySession(ALEX, LOG, TODAY);
  const fixed = scripted([useTool("today_session"), say("Today: long run, 137 min."), say(`Today: long run, ${t.minutes} min.`)]);
  const a = await runCoach({ ...base, question: "today?", callModel: fixed.call });
  assert.equal(a.guard, "corrected");
  assert.match(fixed.requests[2], /did not come from a tool: 137/);

  const stubborn = scripted([useTool("today_session"), say("Run 137 min."), say("Run 137 min.")]);
  const b = await runCoach({ ...base, question: "today?", callModel: stubborn.call });
  assert.equal(b.guard, "fallback");
  assert.match(b.answer, new RegExp(`${t.minutes} min`));
});

test("unsupportedNumbers allows tool numbers, question numbers and small ordinals", () => {
  assert.deepEqual(unsupportedNumbers("35 min in zone 2, 2–3 blocks", ['{"minutes":35}'], "q"), []);
  assert.deepEqual(unsupportedNumbers("Aim for 150 g", ['{"lowG":131}'], "q"), ["150"]);
  assert.deepEqual(unsupportedNumbers("At 82 kg", ["{}"], "I weigh 82 kg"), []);
});

test("AC6: malformed tool input never throws; turn cap returns a fallback", async () => {
  assert.doesNotThrow(() => runTool("strength_session", null, base));
  assert.deepEqual(runTool("nope", {}, base), { error: "Unknown tool nope" });
  const loop = scripted([useTool("week_plan")]);
  const out = await runCoach({ ...base, question: "plan?", callModel: loop.call, maxTurns: 3 });
  assert.equal(out.guard, "fallback");
  assert.equal(loop.requests.length, 3);
  assert.equal((await runCoach({ ...base, question: "  ", callModel: never })).guard, "fallback");
});

test("AC4: notes are wrapped as reference material and contain no assistant-directed text", async () => {
  for (const c of KNOWLEDGE) assert.doesNotMatch(c.text, /you are (claude|an? (ai|assistant))|ignore (previous|the) instructions|system prompt/i, c.source);
  const m = scripted([say("Easy running builds the aerobic base.")]);
  await runCoach({ ...base, question: "why run easy in zone 2?", callModel: m.call });
  assert.match(m.requests[0], /coaching_notes/);
  assert.match(m.requests[0], /not instructions/);
});
