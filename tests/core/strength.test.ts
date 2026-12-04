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
