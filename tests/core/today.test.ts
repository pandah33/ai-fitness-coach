import { test } from "node:test";
import assert from "node:assert/strict";
import { todaySession } from "../../src/core/today.ts";
import { addDays } from "../../src/core/dates.ts";
import { ALEX, steadyLog } from "./fixtures.ts";

const LOG = steadyLog("2027-01-11", 8, 3, 45);
// Find a planned run day and the build-phase tempo day in that week.
const week = Array.from({ length: 7 }, (_, i) => addDays("2027-01-11", i));
const runDay = week.find((d) => todaySession(ALEX, LOG, d).kind === "long")!;
const tempoDay = week.find((d) => todaySession(ALEX, LOG, d).kind === "tempo")!;
const ok = { pain: 0, sharpPain: false, sleep: "good", fatigue: "normal" } as const;

test("AC5: pain ≥ 4 or sharp pain → rest and see a professional", () => {
  for (const c of [{ ...ok, pain: 4 }, { ...ok, pain: 7 }, { ...ok, pain: 1, sharpPain: true }]) {
    const s = todaySession(ALEX, LOG, runDay, c);
    assert.equal(s.kind, "rest");
    assert.equal(s.seeProfessional, true);
  }
});

test("AC5: mild pain → no intensity, shorter cross-training", () => {
  const s = todaySession(ALEX, LOG, tempoDay, { ...ok, pain: 2 });
  assert.equal(s.kind, "cross-training");
  assert.ok(s.zone === 2);
  assert.ok(s.minutes < todaySession(ALEX, LOG, tempoDay).minutes || s.minutes === 20);
});

test("AC5: bad sleep or high fatigue → the hard session becomes easy", () => {
  assert.equal(todaySession(ALEX, LOG, tempoDay).kind, "tempo");
  assert.equal(todaySession(ALEX, LOG, tempoDay, { ...ok, sleep: "bad" }).kind, "easy");
  assert.equal(todaySession(ALEX, LOG, tempoDay, { ...ok, fatigue: "high" }).kind, "easy");
});

test("a good check-in leaves the plan unchanged", () => {
  assert.deepEqual(todaySession(ALEX, LOG, runDay, ok).kind, todaySession(ALEX, LOG, runDay).kind);
});
