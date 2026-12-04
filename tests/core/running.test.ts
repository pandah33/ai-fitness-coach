import { test } from "node:test";
import assert from "node:assert/strict";
import { determinePhase, weekVolumeTarget, weekPlan, qualityAllowed, blockWeek, weeklyRunMinutes } from "../../src/core/running.ts";
import { addDays, weekStart } from "../../src/core/dates.ts";
import type { LogEntry, Profile } from "../../src/core/types.ts";
import { ALEX, SAM, run, steadyLog } from "./fixtures.ts";

const TODAY = "2027-01-11"; // a Monday
const daysAgo = (n: number) => addDays(TODAY, -n);
/** One run of `m` minutes on the Wednesday of the week `k` weeks before TODAY's week. */
const weekly = (mins: number[]): LogEntry[] => mins.flatMap((m, i) => (m ? [run(addDays(TODAY, -7 * (mins.length - i) + 2), m)] : []));

test("AC2: return until 6 easy pain-free runs within 21 days (window boundary)", () => {
  assert.equal(determinePhase(ALEX, [], TODAY).phase, "return");
  const five = [1, 3, 5, 8, 10].map((d) => run(daysAgo(d), 25));
  assert.equal(determinePhase(ALEX, five, TODAY).phase, "return");
  assert.equal(determinePhase(ALEX, [...five, run(daysAgo(20), 25)], TODAY).phase, "base"); // 6th run inside 21 days
  assert.equal(determinePhase(ALEX, [...five, run(daysAgo(21), 25)], TODAY).phase, "return"); // 6th run just outside
  assert.equal(determinePhase(ALEX, [...five, run(daysAgo(12), 25, "easy", 2)], TODAY).phase, "return"); // painful
  assert.equal(determinePhase(ALEX, [...five, run(daysAgo(12), 25, "tempo")], TODAY).phase, "return"); // quality doesn't count
});

test("AC2: the return condition expires between runs (a gap sends you back)", () => {
  const old = [30, 32, 34, 36, 38, 40].map((d) => run(daysAgo(d), 25));
  assert.equal(determinePhase(ALEX, old, TODAY).phase, "return");
});

test("AC2: build after exactly 4 base weeks with an event ahead", () => {
  // Base starts on the 6th easy run; build needs weeksInBase >= 4.
  const start = (weeksAgo: number) => [0, 1, 2, 3, 4, 5].map((k) => run(addDays(daysAgo(7 * weeksAgo), -5 + k), 30));
  const keepGoing = (from: number) => Array.from({ length: from * 3 }, (_, k) => run(daysAgo(1 + 2 * k), 30)).filter((r) => r.date < TODAY);
  assert.equal(determinePhase(ALEX, [...start(3), ...keepGoing(3)], TODAY).phase, "base");
  assert.equal(determinePhase(ALEX, [...start(4), ...keepGoing(4)], TODAY).phase, "build");
  assert.equal(determinePhase(SAM, [...start(8), ...keepGoing(8)], TODAY).phase, "base"); // no event
});

test("AC2: taper in the last 14 days only", () => {
  const log = steadyLog(TODAY, 8, 3, 40);
  const at = (d: number): Profile => ({ ...ALEX, goal: { kind: "event", date: addDays(TODAY, d), distanceKm: 21 } });
  assert.equal(determinePhase(at(14), log, TODAY).phase, "taper");
  assert.equal(determinePhase(at(15), log, TODAY).phase, "build");
  assert.equal(determinePhase(at(0), log, TODAY).phase, "taper");
  assert.equal(determinePhase(at(-1), log, TODAY).phase, "base"); // event passed
});

test("AC3: +10% over the HIGHER of last week and the 4-week average", () => {
  const six = [1, 3, 5, 8, 10, 12].map((d) => run(daysAgo(d), 1)); // keeps the phase out of "return"
  for (const mins of [[100, 100, 100, 200], [160, 120, 120, 60]]) {
    const log = [...weekly(mins), ...six];
    const prev = [1, 2, 3, 4].map((k) => weeklyRunMinutes(log, addDays(TODAY, -7 * k)));
    const ref = Math.max(prev[0], (prev[0] + prev[1] + prev[2] + prev[3]) / 4);
    const t = weekVolumeTarget(SAM, log, TODAY);
    assert.equal(t.cutback, false);
    assert.equal(t.minutes, Math.floor(ref * 1.1), JSON.stringify({ mins, prev }));
  }
});

test("AC3: cut-back every 4th block week at exactly 80%", () => {
  const results = [0, 1, 2, 3, 4, 5, 6, 7].map((extra) => {
    const day = addDays(TODAY, 7 * extra);
    const t = weekVolumeTarget(SAM, steadyLog(day, 6 + extra, 3, 40), day);
    return { week: blockWeek(SAM, steadyLog(day, 6 + extra, 3, 40), day), t };
  });
  for (const { week, t } of results) {
    assert.equal(t.cutback, week === 3, `block week ${week}`);
    if (t.cutback) assert.equal(t.minutes, 96); // 120 * 0.8
    else assert.equal(t.minutes, 132); // 120 * 1.1
  }
  assert.ok(results.some((r) => r.t.cutback));
});

test("AC3: taper never jumps more than +10% even after an uneven month", () => {
  const p: Profile = { ...ALEX, goal: { kind: "event", date: addDays(TODAY, 12), distanceKm: 21 } };
  const six = [1, 3, 5, 8, 10, 12].map((d) => run(daysAgo(d), 1));
  const log = [...weekly([300, 20, 20, 20]), ...six];
  assert.equal(determinePhase(p, log, TODAY).phase, "taper");
  const prev = [1, 2, 3, 4].map((k) => weeklyRunMinutes(log, addDays(TODAY, -7 * k)));
  const ref = Math.max(prev[0], (prev[0] + prev[1] + prev[2] + prev[3]) / 4);
  const t = weekVolumeTarget(p, log, TODAY);
  assert.equal(t.minutes, Math.floor(ref * 1.1)); // 70% of the 300-min peak would be a jump
  assert.ok(t.minutes < 0.7 * 300);
});

test("AC3: taper volumes are 70% then 50% of the recent peak (when under the +10% cap)", () => {
  const log = steadyLog(TODAY, 8, 3, 40); // 120 min/week
  const at = (d: number): Profile => ({ ...ALEX, goal: { kind: "event", date: addDays(TODAY, d), distanceKm: 21 } });
  assert.equal(weekVolumeTarget(at(13), log, TODAY).minutes, 84);
  assert.equal(weekVolumeTarget(at(6), log, TODAY).minutes, 60);
});

test("AC3: the long run is the longest run, ≤ 30% from 3 runs a week; ≥ 80% easy", () => {
  for (const n of [3, 4, 5, 6]) {
    const p = { ...ALEX, runDaysPerWeek: n };
    const { days, target } = weekPlan(p, steadyLog(TODAY, 8, 3, 50), TODAY);
    const runs = days.flatMap((d) => (d.run ? [d.run] : []));
    const total = runs.reduce((s, r) => s + r.minutes, 0);
    const long = runs.find((r) => r.type === "long")!;
    assert.ok(total <= target.minutes, `n=${n} total ${total} > ${target.minutes}`);
    assert.ok(long.minutes <= Math.floor(target.minutes * 0.3), `n=${n}`);
    for (const r of runs) assert.ok(r.minutes <= long.minutes, `n=${n} ${r.type} ${r.minutes} > long ${long.minutes}`);
    const hard = runs.reduce((s, r) => s + r.hardMinutes, 0);
    assert.ok(hard <= total * 0.2, `n=${n} hard ${hard} of ${total}`);
  }
  const two = weekPlan({ ...ALEX, runDaysPerWeek: 2 }, steadyLog(TODAY, 8, 2, 50), TODAY).days.flatMap((d) => (d.run ? [d.run.minutes] : []));
  assert.equal(two[0], two[1]); // two runs split evenly
});

test("AC4: no intensity in return/base, within 48 h, or after heavy legs — also end to end", () => {
  assert.equal(qualityAllowed("return", [], TODAY).allowed, false);
  assert.equal(qualityAllowed("base", [], TODAY).allowed, false);
  assert.equal(qualityAllowed("build", [], TODAY).allowed, true);
  assert.equal(qualityAllowed("build", [run(daysAgo(1), 40, "tempo")], TODAY).allowed, false);
  assert.equal(qualityAllowed("build", [run(daysAgo(2), 40, "intervals")], TODAY).allowed, true);
  const legs: LogEntry = { kind: "strength", date: daysAgo(1), focus: "lower", heavyLegs: true, exercises: [] };
  assert.equal(qualityAllowed("build", [legs], TODAY).allowed, false);
  assert.ok(weekPlan(ALEX, steadyLog(TODAY, 2, 3, 30), TODAY).days.every((d) => d.run?.type !== "tempo"));
});

test("never heavy legs the day before the long run or a hard run (3 to 6 run days)", () => {
  for (const n of [3, 4, 5, 6]) for (const s of [1, 2, 3]) {
    const { days } = weekPlan({ ...ALEX, runDaysPerWeek: n, strengthDaysPerWeek: s }, steadyLog(TODAY, 8, 3, 45), TODAY);
    days.forEach((d, i) => {
      const next = days[i + 1];
      if (next?.run && ["long", "tempo"].includes(next.run.type) && d.strength) {
        assert.equal(d.strength.heavyLegs, false, `n=${n} s=${s} day ${i}`);
        assert.notEqual(d.strength.focus, "lower", `n=${n} s=${s} day ${i}`);
      }
    });
  }
});

test("bad inputs fail clearly; long logs stay fast", () => {
  assert.throws(() => weekPlan(ALEX, [], "2027-13-45"), /Invalid date/);
  assert.throws(() => weekPlan({ ...ALEX, runDaysPerWeek: Number.NaN }, [], TODAY), /runDaysPerWeek/);
  const big = Array.from({ length: 3000 }, (_, k) => run(daysAgo(1 + k), 30));
  const t0 = performance.now();
  weekPlan(ALEX, big, TODAY);
  assert.ok(performance.now() - t0 < 500, "weekPlan on 3,000 runs took too long");
  assert.equal(weekStart(TODAY), TODAY);
});
