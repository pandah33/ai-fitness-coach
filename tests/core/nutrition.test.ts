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
