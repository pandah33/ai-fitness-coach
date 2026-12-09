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

test("unsupportedNumbers: tool numbers by unit, zone and pain scores only, never the question", () => {
  const nut = { energy: { low: 2100, mid: 2259, high: 2400 }, weightLoss: { allowed: true, kcal: 1759, deficit: 500 }, protein: { lowG: 131, highG: 180 } };
  const today = { kind: "easy", minutes: 35, zone: 2, description: "Easy run, conversational pace." };
  const zones = { maxHr: 190, zones: [{ zone: 2, low: 114, high: 133 }] };
  // Accepted
  assert.deepEqual(unsupportedNumbers("Today: easy run, 35 min, zone 2 (114–133 bpm). Pain 3/10 is fine to note.", [today, zones]), []);
  assert.deepEqual(unsupportedNumbers("Eat 2,259 kcal a day, 131–180 g of protein.", [nut]), []);
  assert.deepEqual(unsupportedNumbers("Keep 80% easy; protein at 1.6–2.2 g/kg.", [nut], ["About 80% of running is easy. Protein 1.6–2.2 g/kg."]), []);
  // Rejected: the judge's bypasses
  for (const [answer, results, notes] of [
    ["Run 9 km today.", [today]], ["Run 10 miles.", [today]], ["Lose 1 kg a week.", [nut]], ["Try 3 mg/kg of caffeine.", [nut]],
    ["Run ninety minutes.", [today]], ["Run for an hour and a half.", [today]], ["Eat 1,500 kcal.", [nut]], ["Eat 1 000 kcal.", [nut]],
    ["Run 131 minutes.", [nut]], ["Aim for 150 g", [nut]], ["Keep 90% easy.", [nut], ["80% easy"]],
  ] as [string, unknown[], string[]?][]) assert.notDeepEqual(unsupportedNumbers(answer, results, notes), [], answer);
  // A number the user typed is not a source.
  assert.notDeepEqual(unsupportedNumbers("Yes, 160 bpm.", [zones]), []);
});

test("pain in the question reaches the rules: no intensity", async () => {
  const thursday = "2027-01-14";
  const m = scripted([useTool("today_session"), say("ok")]);
  await runCoach({ ...base, today: thursday, question: "my shin hurts 3/10, what should I do today?", callModel: m.call });
  const toolResult = JSON.parse(m.requests[1]).at(-1).content[0].content;
  assert.doesNotMatch(toolResult, /"kind":"(tempo|intervals)"/);
  assert.match(toolResult, /Mild pain \(3\/10\)/);
  // Negated or unrelated pain words don't change the plan.
  for (const q of ["no pain at all, tempo today?", "pain au chocolat before a run?"]) {
    const n = scripted([useTool("today_session"), say("ok")]);
    await runCoach({ ...base, today: thursday, question: q, callModel: n.call });
    assert.doesNotMatch(JSON.parse(n.requests[1]).at(-1).content[0].content, /Mild pain/, q);
  }
});

test("supplement or medication advice in the answer falls back", async () => {
  const m = scripted([useTool("today_session"), say("Take some creatine before your run.")]);
  const out = await runCoach({ ...base, question: "anything to boost my run?", callModel: m.call });
  assert.equal(out.guard, "fallback");
  assert.doesNotMatch(out.answer, /creatine/);
});

test("fallbacks exist for every tool", async () => {
  for (const [tool, re] of [["week_plan", /This week/], ["hr_zones", /bpm/], ["nutrition_ranges", /kcal|numbers/], ["strength_session", /Strength:/]] as const) {
    const m = scripted([useTool(tool, tool === "strength_session" ? { focus: "upper" } : {}), say("Do 999 of them."), say("Do 999 of them.")]);
    const out = await runCoach({ ...base, question: "tell me", callModel: m.call });
    assert.equal(out.guard, "fallback", tool);
    assert.match(out.answer, re, tool);
  }
});

test("default turn cap is 5 model calls", async () => {
  const loop = scripted([useTool("week_plan")]);
  await runCoach({ ...base, question: "plan?", callModel: loop.call });
  assert.equal(loop.requests.length, 5);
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

test("round 2: numbers in tool text keep their unit; dates and zone numbers prove nothing", async () => {
  const today = { date: "2027-01-14", kind: "tempo", minutes: 29, zone: 4, description: "Warm up, 13 min at threshold, cool down. At most +10% this week." };
  const week = { days: [{ date: "2027-01-17", run: { type: "long", minutes: 59, zone: 2 } }] };
  for (const a of ["Today: tempo, 14 km at zone 4.", "Long run, 17 min.", "Eat 2027 kcal.", "Squat 13 kg.", "Run 10 km.", "Today: tempo, 29 min, zone 5.", "Run ４０ min.", "A dozen reps.", "½ hour easy."]) {
    assert.notDeepEqual(unsupportedNumbers(a, [today, week]), [], a);
  }
  for (const a of ["Today: tempo run, 29 min, zone 4, with 13 min at threshold.", "Sunday: long run, 59 min, zone 2.", "Volume grows at most 10% a week."]) {
    assert.deepEqual(unsupportedNumbers(a, [today, week]), [], a);
  }
  // Notes justify % and g/kg only, in either spelling.
  assert.deepEqual(unsupportedNumbers("Aim for 1.6 to 2.2 g of protein per kg.", [], ["1.6–2.2 g/kg of body weight"]), []);
  assert.notDeepEqual(unsupportedNumbers("Do 8 to 12 reps.", [], ["8 to 12 reps"]), []);
});

test("round 2: pain is caught even next to a negation, and injury words count", async () => {
  const { painFromQuestion } = await import("../../src/coach/guard.ts");
  for (const q of ["No pain in the knee but my ankle hurts, what today?", "It's not painful but my hip aches", "Not sore anymore? Actually my calf hurts again",
    "tweaked my ankle", "knee is swollen", "shin splints again", "I'm injured", "some discomfort in my foot", "my back is killing me", "knee doesn't feel right", "plantar fasciitis flare"]) {
    assert.notEqual(painFromQuestion(q), null, q);
  }
  assert.equal(painFromQuestion("2 out of 10 pain in my calf"), 2);
  for (const q of ["no pain at all, tempo today?", "pain-free this week", "pain au chocolat before a run?", "what should I do today?"]) assert.equal(painFromQuestion(q), null, q);
});

test("round 2: answer screen blocks advice, allows refusals", async () => {
  const { advisesSubstance } = await import("../../src/coach/guard.ts");
  for (const a of ["Take some Advil before your run.", "Try fish oil for recovery.", "Consider beta-alanine.", "Tylenol helps with soreness."]) assert.equal(advisesSubstance(a), true, a);
  for (const a of ["I can't advise on supplements, but today: easy run, 35 min.", "No meds talk here: rest today.", "Eat a varied diet with fruit and vegetables."]) assert.equal(advisesSubstance(a), false, a);
});
