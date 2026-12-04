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

test("AC5: pain boundaries — 1 and 3 adjust, 0 doesn't", () => {
  assert.equal(todaySession(ALEX, LOG, tempoDay, { ...ok, pain: 1 }).kind, "cross-training");
  assert.equal(todaySession(ALEX, LOG, tempoDay, { ...ok, pain: 3 }).kind, "cross-training");
  assert.equal(todaySession(ALEX, LOG, tempoDay, { ...ok, pain: 3 }).seeProfessional, false);
  assert.equal(todaySession(ALEX, LOG, tempoDay, ok).kind, "tempo");
});

test("AC4 end to end: a hard session within 48 h of another becomes easy", () => {
  const extra = [...LOG, { kind: "run" as const, date: addDays(tempoDay, -1), type: "intervals" as const, durationMin: 40, pain: 0 }];
  assert.equal(todaySession(ALEX, extra, tempoDay).kind, "easy");
});

test("adjusted sessions are never longer than planned", () => {
  for (const d of week) {
    const plain = todaySession(ALEX, LOG, d);
    const adj = todaySession(ALEX, LOG, d, { ...ok, pain: 2 });
    if (plain.minutes) assert.ok(adj.minutes <= plain.minutes, d);
  }
});
