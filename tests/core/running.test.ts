import { test } from "node:test";
import assert from "node:assert/strict";
import { determinePhase, weekVolumeTarget, weekPlan, weeklyRunMinutes, qualityAllowed, RULES } from "../../src/core/running.ts";
import { addDays, weekStart } from "../../src/core/dates.ts";
import type { LogEntry, Profile } from "../../src/core/types.ts";
import { ALEX, SAM, run, steadyLog } from "./fixtures.ts";

const TODAY = "2027-01-11"; // a Monday

test("AC2: return phase until 6 easy pain-free runs in 21 days", () => {
  assert.equal(determinePhase(ALEX, [], TODAY).phase, "return");
  const five = [1, 3, 5, 8, 10].map((d) => run(addDays(TODAY, -d), 25));
  assert.equal(determinePhase(ALEX, five, TODAY).phase, "return");
  const six = [...five, run(addDays(TODAY, -12), 25)];
  assert.equal(determinePhase(ALEX, six, TODAY).phase, "base");
  const painful = [...five, run(addDays(TODAY, -12), 25, "easy", 2)];
  assert.equal(determinePhase(ALEX, painful, TODAY).phase, "return");
});

test("AC2: build after 4 base weeks with an event ahead; base without event; taper in the last 14 days", () => {
  const log = steadyLog(TODAY, 8, 3, 40);
  assert.equal(determinePhase(ALEX, log, TODAY).phase, "build");
  assert.equal(determinePhase(SAM, log, TODAY).phase, "base");
  const soon: Profile = { ...ALEX, goal: { kind: "event", date: addDays(TODAY, 10), distanceKm: 21 } };
  assert.equal(determinePhase(soon, log, TODAY).phase, "taper");
  const short = steadyLog(TODAY, 3, 3, 40);
  assert.equal(determinePhase(ALEX, short, TODAY).phase, "base");
});

test("AC3: next week never exceeds +10% of max(last week, 4-week average)", () => {
  for (const [weeks, perWeek, minutes] of [[2, 3, 30], [6, 3, 45], [10, 4, 50], [8, 2, 60]] as const) {
    const log = steadyLog(TODAY, weeks, perWeek, minutes);
    const ws = weekStart(TODAY);
    const prev = [1, 2, 3, 4].map((k) => weeklyRunMinutes(log, addDays(ws, -7 * k)));
    const ref = Math.max(prev[0], prev.reduce((a, b) => a + b, 0) / 4);
    const t = weekVolumeTarget(ALEX, log, TODAY);
    assert.ok(t.minutes <= Math.floor(ref * 1.1), `${t.minutes} > ${ref * 1.1}`);
  }
});

test("AC3: every 4th week of the block is a cut-back at 80%", () => {
  let found = 0;
  for (let extra = 0; extra < 8; extra++) {
    const day = addDays(TODAY, 7 * extra);
    const log = steadyLog(day, 6 + extra, 3, 40);
    const t = weekVolumeTarget(SAM, log, day);
    if (t.cutback) { found++; assert.equal(t.minutes, Math.floor(120 * RULES.cutbackFactor)); }
  }
  assert.ok(found >= 1);
});

test("AC3: long run ≤ 30% of the week and ≥ 80% of running time easy", () => {
  for (const p of [ALEX, SAM, { ...ALEX, runDaysPerWeek: 5 }, { ...ALEX, runDaysPerWeek: 2 }]) {
    const { days, target } = weekPlan(p, steadyLog(TODAY, 8, 3, 45), TODAY);
    const runs = days.flatMap((d) => (d.run ? [d.run] : []));
    const total = runs.reduce((n, r) => n + r.minutes, 0);
    const long = runs.find((r) => r.type === "long")!;
    assert.ok(total <= target.minutes, "plan exceeds target");
    assert.ok(long.minutes <= Math.floor(target.minutes * RULES.longRunMaxShare) || target.minutes === 0);
    const hard = runs.reduce((n, r) => n + r.hardMinutes, 0);
    assert.ok(hard <= total * (1 - RULES.minEasyShare), `hard ${hard} of ${total}`);
  }
});

test("AC4: no intensity in return/base, within 48 h of a hard session, or after heavy legs", () => {
  assert.equal(qualityAllowed("return", [], TODAY).allowed, false);
  assert.equal(qualityAllowed("base", [], TODAY).allowed, false);
  assert.equal(qualityAllowed("build", [], TODAY).allowed, true);
  assert.equal(qualityAllowed("build", [run(addDays(TODAY, -1), 40, "tempo")], TODAY).allowed, false);
  assert.equal(qualityAllowed("build", [run(addDays(TODAY, -2), 40, "intervals")], TODAY).allowed, true);
  const legs: LogEntry = { kind: "strength", date: addDays(TODAY, -1), focus: "lower", heavyLegs: true, exercises: [] };
  assert.equal(qualityAllowed("build", [legs], TODAY).allowed, false);
  const plan = weekPlan(ALEX, steadyLog(TODAY, 2, 3, 30), TODAY);
  assert.ok(plan.days.every((d) => !d.run || d.run.type !== "tempo"), "tempo planned outside build");
});

test("weekly plan never puts heavy legs the day before the long run", () => {
  const { days } = weekPlan(ALEX, steadyLog(TODAY, 8, 3, 45), TODAY);
  days.forEach((d, i) => {
    const next = days[i + 1];
    if (d.strength?.heavyLegs && next?.run) assert.ok(!["long", "tempo"].includes(next.run.type));
  });
});
