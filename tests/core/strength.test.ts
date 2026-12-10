import { test } from "node:test";
import assert from "node:assert/strict";
import { strengthSession, nextLoad, EXERCISES, STRENGTH_RULES } from "../../src/core/strength.ts";
import type { LogEntry } from "../../src/core/types.ts";

const goblet = EXERCISES.find((e) => e.id === "goblet_squat")!;
const log = (reps: number[], load = 16): LogEntry[] => [{ kind: "strength", date: "2027-01-04", focus: "lower", heavyLegs: true, exercises: [{ id: "goblet_squat", sets: reps.map((r) => ({ reps: r, loadKg: load })) }] }];

test("AC6: only exercises the equipment allows; bodyweight fallback", () => {
  const none = strengthSession("full", [], [], 0);
  for (const p of none.main) assert.equal(EXERCISES.find((e) => e.id === p.exerciseId)!.needs.length, 0, p.exerciseId);
  const gym = strengthSession("upper", ["dumbbells", "bench", "pullup_bar", "lat_pulldown"], [], 0);
  assert.ok(gym.main.some((p) => p.exerciseId === "lat_pulldown" || p.exerciseId === "db_row"));
});

test("AC6: double progression — +2.5 kg only when every set hit 12", () => {
  assert.equal(nextLoad(goblet, log([12, 12, 12])).loadKg, 18.5);
  assert.equal(nextLoad(goblet, log([12, 12, 10])).loadKg, 16);
  assert.equal(nextLoad(goblet, log([11, 11, 11])).loadKg, 16); // 11 is not the top of the range
  assert.equal(nextLoad(goblet, []).loadKg, null);
});

test("AC6: every 4th week is a deload with fewer sets", () => {
  const normal = strengthSession("lower", ["dumbbells"], [], 0);
  const deload = strengthSession("lower", ["dumbbells"], [], 3);
  assert.equal(deload.deload, true);
  assert.ok(deload.main.every((p) => p.sets < STRENGTH_RULES.sets));
  assert.ok(normal.main.every((p) => p.sets === STRENGTH_RULES.sets));
});

test("AC6: every session has the runner's prehab block (calves, hips, glutes)", () => {
  for (const f of ["upper", "lower", "full"] as const) {
    const ids = strengthSession(f, [], [], 1).prehab.map((p) => p.exerciseId);
    for (const id of ["calf_raise", "glute_bridge", "side_hip"]) assert.ok(ids.includes(id));
  }
});

test("AC6: 3 sets in a normal week; next load comes from the LATEST session", () => {
  assert.ok(strengthSession("lower", ["dumbbells"], [], 0).main.every((p) => p.sets === 3));
  const twoSessions: LogEntry[] = [
    { kind: "strength", date: "2027-01-01", focus: "lower", heavyLegs: true, exercises: [{ id: "goblet_squat", sets: [{ reps: 12, loadKg: 20 }, { reps: 12, loadKg: 20 }] }] },
    { kind: "strength", date: "2027-01-08", focus: "lower", heavyLegs: true, exercises: [{ id: "goblet_squat", sets: [{ reps: 9, loadKg: 25 }, { reps: 8, loadKg: 25 }] }] },
  ];
  assert.equal(nextLoad(goblet, twoSessions).loadKg, 25);
  assert.equal(nextLoad(goblet, [...twoSessions].reverse()).loadKg, 25);
});

test("deload keeps last session's weights; no duplicate exercises; light legs when asked", () => {
  const d = strengthSession("lower", ["dumbbells"], log([10, 10, 10], 16), 3);
  assert.equal(d.main.find((p) => p.exerciseId === "goblet_squat")!.loadKg, 16);
  const ids = strengthSession("upper", [], [], 0).main.map((p) => p.exerciseId);
  assert.equal(new Set(ids).size, ids.length);
  const light = strengthSession("full", ["dumbbells", "barbell_rack"], [], 0, { lightLegs: true });
  assert.ok(light.main.filter((p) => ["bw_squat", "hip_hinge_bw", "split_squat", "goblet_squat", "back_squat", "rdl"].includes(p.exerciseId)).every((p) => p.sets <= 2));
  assert.ok(!light.main.some((p) => p.exerciseId === "back_squat"));
});
