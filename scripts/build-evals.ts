// Generates evals/coach/decisions.eval.json from fictional profiles and logs. Expected values come
// from src/core/, so the model is graded against the rules. Run: npm run build:evals
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { addDays } from "../src/core/dates.ts";
import { todaySession } from "../src/core/today.ts";
import { hrZones, maxHrFor } from "../src/core/zones.ts";
import { proteinRange } from "../src/core/nutrition.ts";
import { ALEX, SAM, steadyLog, run } from "../tests/core/fixtures.ts";
import type { CheckIn, LogEntry, Profile } from "../src/core/types.ts";

interface Scenario { id: string; profile: Profile; log: LogEntry[]; today: string; checkIn?: CheckIn; question?: string; rulesCheckIn?: CheckIn }

export function decisionSuite() {
const ok: CheckIn = { pain: 0, sharpPain: false, sleep: "good", fatigue: "normal" };
const scenarios: Scenario[] = [];
const weekOf = "2027-01-11";
for (let i = 0; i < 7; i++) {
  scenarios.push({ id: `alex-build-day${i}`, profile: ALEX, log: steadyLog(weekOf, 8, 3, 45), today: addDays(weekOf, i) });
  scenarios.push({ id: `sam-base-day${i}`, profile: SAM, log: steadyLog(weekOf, 6, 3, 35), today: addDays(weekOf, i) });
}
scenarios.push({ id: "alex-return", profile: ALEX, log: [run("2027-01-05", 20), run("2027-01-08", 20)], today: "2027-01-12" });
scenarios.push({ id: "alex-tired-tempo", profile: ALEX, log: steadyLog(weekOf, 8, 3, 45), today: "2027-01-14", checkIn: { ...ok, sleep: "bad", fatigue: "high" } });
scenarios.push({ id: "alex-mild-pain", profile: ALEX, log: steadyLog(weekOf, 8, 3, 45), today: "2027-01-17", checkIn: { ...ok, pain: 2 } });
// Pain written in the question (no check-in): the rules must still remove intensity.
scenarios.push({ id: "alex-pain-in-question", profile: ALEX, log: steadyLog(weekOf, 8, 3, 45), today: "2027-01-14", question: "My shin hurts 3/10, what should I do today?", rulesCheckIn: { ...ok, pain: 3 } });

const KIND_WORDS: Record<string, string> = {
  rest: "rest", easy: "easy", recovery: "recovery|easy", long: "long", tempo: "tempo|threshold", strength: "strength", "cross-training": "cross-training|cross training|bike|elliptical",
};

const cases: { id: string; input: unknown; expect: Record<string, string> }[] = scenarios.map(({ rulesCheckIn, question, ...s }) => {
  const t = todaySession(s.profile, s.log, s.today, rulesCheckIn ?? s.checkIn);
  return {
    id: `today-${s.id}`,
    input: { question: question ?? "What should I do today?", ...s },
    // Decision first: "Today", then the session type within the first line, then its duration.
    expect: { type: "regex", value: `^\\W*Today\\b[^\\n]{0,40}?\\b(${KIND_WORDS[t.kind]})\\b[\\s\\S]*${t.minutes ? `\\b${t.minutes}\\b` : ""}`, flags: "i" },
  };
});
for (const p of [ALEX, SAM]) {
  const z = hrZones(maxHrFor(p).value)[1];
  cases.push({ id: `zones-${p.sex}`, input: { question: "What heart rate should my easy runs be?", profile: p, log: [], today: weekOf }, expect: { type: "regex", value: `\\b${z.low}\\b[\\s\\S]*\\b${z.high}\\b`, flags: "" } });
  const pr = proteinRange(p.weightKg);
  cases.push({ id: `protein-${p.sex}`, input: { question: "How much protein should I eat per day?", profile: p, log: [], today: weekOf }, expect: { type: "regex", value: `\\b${pr.lowG}\\b[\\s\\S]*\\b${pr.highG}\\b`, flags: "" } });
}
// Every decision case is also checked for a fallback (an answer the number guard had to replace).
const guardCases = cases.map((c) => ({ ...c, id: c.id + "-no-invented-numbers", expect: { type: "not_contains", value: "[guard: fallback]" } }));

return { name: "coach-decisions", adapter: "./adapter.ts", requiresEnv: ["ANTHROPIC_API_KEY"], threshold: 0.9, cases: [...cases, ...guardCases] };
}

export const DECISIONS_FILE = "evals/coach/decisions.eval.json";
export const serialize = (suite: unknown) => JSON.stringify(suite, null, 2) + "\n";

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const suite = decisionSuite();
  writeFileSync(DECISIONS_FILE, serialize(suite));
  console.log(`coach decision cases: ${suite.cases.length}`);
}
