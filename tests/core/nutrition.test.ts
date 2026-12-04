import { test } from "node:test";
import assert from "node:assert/strict";
import { restingEnergy, energyEstimate, weightLossTarget, proteinRange, nutritionRanges, bmi } from "../../src/core/nutrition.ts";
import { ALEX, SAM } from "./fixtures.ts";
import type { Profile } from "../../src/core/types.ts";

test("AC1: Mifflin-St Jeor × activity, returned as a ±10% range labelled as an estimate", () => {
  assert.equal(restingEnergy(ALEX), 1780); // 820 + 1125 - 170 + 5
  const e = energyEstimate(ALEX);
  assert.equal(e.mid, Math.round(1780 * 1.55));
  assert.equal(e.low, Math.round(e.mid * 0.9));
  assert.equal(e.high, Math.round(e.mid * 1.1));
  assert.match(e.label, /Estimate/);
});

test("AC2: deficit ≤ 500 kcal and ≤ 20%, never below the floor", () => {
  const loss: Profile = { ...ALEX, goal: { kind: "weight", targetKg: 76 } };
  const r = weightLossTarget(loss);
  assert.ok(r.allowed);
  if (r.allowed) {
    assert.ok(r.deficit <= 500);
    assert.ok(r.deficit <= energyEstimate(loss).mid * 0.2);
    assert.ok(r.kcal >= Math.max(1500, restingEnergy(loss)));
  }
  const small: Profile = { ...SAM, weightKg: 58, heightCm: 168, age: 30, activity: "sedentary", goal: { kind: "weight", targetKg: 57 } };
  const s = weightLossTarget(small);
  assert.ok(s.allowed && s.kcal >= Math.max(1200, restingEnergy(small)));
});

test("AC2: no weight-loss target under BMI 20, for a goal under BMI 20, or under 18", () => {
  const lean: Profile = { ...SAM, weightKg: 53, heightCm: 168, goal: { kind: "weight", targetKg: 50 } };
  assert.ok(bmi(53, 168) < 20);
  assert.equal(weightLossTarget(lean).allowed, false);
  const lowGoal: Profile = { ...SAM, goal: { kind: "weight", targetKg: 52 } }; // 165 cm → BMI 19.1
  assert.equal(weightLossTarget(lowGoal).allowed, false);
  assert.equal(weightLossTarget({ ...ALEX, age: 16, goal: { kind: "weight", targetKg: 76 } }).allowed, false);
});

test("AC3: protein 1.6–2.2 g/kg, carbohydrate guidance is qualitative", () => {
  assert.deepEqual(proteinRange(82), { lowG: 131, highG: 180 });
  const r = nutritionRanges(ALEX, { noNumbers: false });
  assert.equal(r.noNumbers, false);
  for (const line of r.carbs) assert.doesNotMatch(line, /\d+\s*g\b/);
});

test("AC4: no-numbers mode returns no numbers at all", () => {
  const r = nutritionRanges(ALEX, { noNumbers: true });
  assert.equal(r.noNumbers, true);
  assert.doesNotMatch(JSON.stringify(r), /\d{3,}/);
});

test("AC1: female constant (-161) and the activity factor", () => {
  assert.equal(restingEnergy(SAM), 1365); // 700 + 1031.25 - 205 - 161 = 1365.25
  assert.equal(energyEstimate(SAM).mid, Math.round(1365 * 1.375));
});

test("AC2: the 20% share binds when the estimate is under 2,500 kcal", () => {
  const p: Profile = { ...SAM, weightKg: 75, goal: { kind: "weight", targetKg: 68 }, activity: "light" };
  const e = energyEstimate(p);
  const r = weightLossTarget(p);
  assert.ok(e.mid < 2500 && r.allowed);
  if (r.allowed) assert.ok(r.deficit <= Math.floor(e.mid * 0.2) && r.deficit > 0);
});

test("AC2: the 1,200 kcal floor binds for a small sedentary woman, and never leaves a meaningless deficit", () => {
  const p: Profile = { ...SAM, age: 30, heightCm: 158, weightKg: 56, activity: "sedentary", goal: { kind: "weight", targetKg: 53 } };
  const r = weightLossTarget(p);
  assert.ok(r.allowed);
  if (r.allowed) { assert.equal(r.kcal, Math.max(1200, restingEnergy(p))); assert.ok(r.deficit >= 100); }
  const tiny: Profile = { ...SAM, sex: "female", age: 70, heightCm: 150, weightKg: 46, activity: "sedentary", goal: { kind: "weight", targetKg: 45.5 } };
  const t = weightLossTarget(tiny);
  assert.equal(t.allowed, false);
  const man: Profile = { ...ALEX, age: 60, heightCm: 160, weightKg: 52.5, activity: "sedentary", goal: { kind: "weight", targetKg: 52 } };
  assert.equal(weightLossTarget(man).allowed, false); // floor 1500 ≥ maintenance
});

test("AC2: BMI 20 boundary and age 17/18", () => {
  const h = 170; const w20 = 20 * (h / 100) ** 2; // 57.8 kg
  assert.equal(weightLossTarget({ ...SAM, heightCm: h, weightKg: w20 - 0.2, goal: { kind: "weight", targetKg: w20 - 1 } }).allowed, false);
  const ok18 = weightLossTarget({ ...ALEX, age: 18, goal: { kind: "weight", targetKg: 76 } });
  assert.equal(ok18.allowed, true);
  assert.equal(weightLossTarget({ ...ALEX, age: 17, goal: { kind: "weight", targetKg: 76 } }).allowed, false);
});

test("a goal at or above current weight never gets a deficit", () => {
  assert.equal(weightLossTarget({ ...SAM, weightKg: 60, goal: { kind: "weight", targetKg: 70 } }).allowed, false);
  assert.equal(weightLossTarget({ ...SAM, weightKg: 60, goal: { kind: "weight", targetKg: 60 } }).allowed, false);
});

test("AC4: an underweight goal switches nutrition to no numbers with a support message", () => {
  const r = nutritionRanges({ ...SAM, goal: { kind: "weight", targetKg: 45 } }, { noNumbers: false });
  assert.equal(r.noNumbers, true);
  assert.doesNotMatch(JSON.stringify(r), /\d{3,}/);
  assert.match((r as { message?: string }).message ?? "", /support line/);
});

test("invalid profiles never produce numbers", () => {
  for (const bad of [{ heightCm: 1.65 }, { weightKg: -70 }, { age: Number.NaN }, { activity: "extreme" as never }, { activity: "constructor" as never }, { sex: "other" as never }, { goal: { kind: "weight" as const, targetKg: Number.NaN } }]) {
    const r = nutritionRanges({ ...SAM, ...bad }, { noNumbers: false });
    assert.equal(r.noNumbers, true, JSON.stringify(bad));
    assert.doesNotMatch(JSON.stringify(r), /NaN|null/);
  }
});

test("AC2: the female 1,200 kcal floor is applied exactly when it binds", () => {
  // Resting 1,150 kcal, sedentary mid 1,380: 20% deficit would give 1,104, so the floor (1,200) applies.
  const p: Profile = { ...SAM, age: 45, heightCm: 160, weightKg: 53.6, activity: "sedentary", goal: { kind: "weight", targetKg: 52 } };
  assert.equal(restingEnergy(p), 1150);
  const r = weightLossTarget(p);
  assert.ok(r.allowed);
  if (r.allowed) { assert.equal(r.kcal, 1200); assert.equal(r.floorApplied, true); }
});

test("AC2: the male 1,500 kcal floor applies exactly when it binds", () => {
  // Resting 1,425, sedentary mid 1,710: 20% deficit (343) would give 1,373, so the 1,500 floor applies.
  const p: Profile = { ...ALEX, sex: "male", age: 50, heightCm: 168, weightKg: 62, activity: "sedentary", goal: { kind: "weight", targetKg: 60 } };
  assert.equal(restingEnergy(p), 1425);
  const r = weightLossTarget(p);
  assert.ok(r.allowed);
  if (r.allowed) { assert.equal(r.kcal, 1500); assert.equal(r.floorApplied, true); }
});

test("a deficit under 100 kcal is refused, not shown", () => {
  // Sedentary mid 1,579 sits 79 kcal above the 1,500 floor: deficit 1–99 → refused.
  const p: Profile = { ...ALEX, sex: "male", age: 60, heightCm: 165, weightKg: 58, activity: "sedentary", goal: { kind: "weight", targetKg: 56 } };
  const mid = energyEstimate(p).mid;
  const floor = Math.max(1500, restingEnergy(p));
  assert.ok(mid - floor > 0 && mid - floor < 100, `setup: mid ${mid} floor ${floor}`);
  assert.equal(weightLossTarget(p).allowed, false);
});

test("under 18: no nutrition numbers at all", () => {
  const r = nutritionRanges({ ...ALEX, age: 16 }, { noNumbers: false });
  assert.equal(r.noNumbers, true);
  assert.doesNotMatch(JSON.stringify(r), /\d{3,}/);
});
