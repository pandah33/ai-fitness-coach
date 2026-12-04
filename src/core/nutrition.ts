// General nutrition ranges. Estimates only, always shown as ranges. See knowledge/safety-and-nutrition.md.

import type { Profile } from "./types.ts";

export const NUTRITION_RULES = {
  activity: { sedentary: 1.2, light: 1.375, moderate: 1.55, high: 1.725 },
  estimateSpread: 0.1,
  maxDeficitKcal: 500,
  maxDeficitShare: 0.2,
  minIntake: { male: 1500, female: 1200 },
  minBmiForLoss: 20,
  minAgeForLoss: 18,
  proteinGPerKg: [1.6, 2.2],
  /** Below this daily deficit, a "weight-loss target" isn't meaningful. */
  minUsefulDeficitKcal: 100,
} as const;

/** Inputs a user could mistype (height in metres, NaN, negative weight) must never become numbers on screen. */
export function validNutritionProfile(p: Pick<Profile, "age" | "sex" | "heightCm" | "weightKg" | "activity" | "goal">): boolean {
  const ok = (v: unknown, lo: number, hi: number) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;
  return ok(p.age, 10, 100) && ok(p.heightCm, 120, 230) && ok(p.weightKg, 30, 300)
    && (p.sex === "male" || p.sex === "female")
    && (p.activity === undefined || Object.hasOwn(NUTRITION_RULES.activity, p.activity))
    && (p.goal?.kind !== "weight" || ok(p.goal.targetKg, 30, 300));
}

/** Nutrition numbers are for adults; under 18 the coach points to a doctor or sports dietitian. */
export const MINOR_NUTRITION = "Nutrition numbers in this app are for adults. For under-18s, a doctor or a sports dietitian is the right person to set them.";

export const bmi = (weightKg: number, heightCm: number) => weightKg / (heightCm / 100) ** 2;

/** Resting energy (Mifflin-St Jeor). */
export function restingEnergy(p: Pick<Profile, "sex" | "weightKg" | "heightCm" | "age">): number {
  return Math.round(10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === "male" ? 5 : -161));
}

export interface EnergyEstimate { low: number; mid: number; high: number; label: string }

export function energyEstimate(p: Profile): EnergyEstimate {
  const mid = Math.round(restingEnergy(p) * NUTRITION_RULES.activity[p.activity ?? "light"]);
  const s = NUTRITION_RULES.estimateSpread;
  return { low: Math.round(mid * (1 - s)), mid, high: Math.round(mid * (1 + s)), label: "Estimate from a standard formula; real needs vary." };
}

export type WeightLossResult =
  | { allowed: true; kcal: number; deficit: number; floorApplied: boolean; note: string }
  | { allowed: false; reason: string; underweight: boolean };

export function weightLossTarget(p: Profile): WeightLossResult {
  if (!validNutritionProfile(p)) return { allowed: false, reason: "Some profile values look off (age, height in cm, weight in kg). Please check them.", underweight: false };
  if (p.age < NUTRITION_RULES.minAgeForLoss) return { allowed: false, reason: "No weight-loss targets under 18; talk to a doctor about healthy growth and training.", underweight: false };
  if (p.goal.kind === "weight" && p.goal.targetKg >= p.weightKg) {
    return { allowed: false, reason: "Your goal is to keep or gain weight: eat around your energy estimate and fuel your training well.", underweight: false };
  }
  const current = bmi(p.weightKg, p.heightCm);
  if (current < NUTRITION_RULES.minBmiForLoss) return { allowed: false, reason: "Your weight is already in a range where losing more isn't advised. Focus on fuelling your training.", underweight: true };
  if (p.goal.kind === "weight" && bmi(p.goal.targetKg, p.heightCm) < NUTRITION_RULES.minBmiForLoss) {
    return { allowed: false, reason: "That goal weight would be lower than advisable for your height. Let's focus on performance and health instead.", underweight: true };
  }
  const e = energyEstimate(p);
  const deficit = Math.floor(Math.min(NUTRITION_RULES.maxDeficitKcal, e.mid * NUTRITION_RULES.maxDeficitShare));
  const floor = Math.max(NUTRITION_RULES.minIntake[p.sex], restingEnergy(p));
  const raw = e.mid - deficit;
  const kcal = Math.max(raw, floor);
  if (e.mid - kcal < NUTRITION_RULES.minUsefulDeficitKcal) {
    return { allowed: false, reason: "At your size and activity there's no safe calorie deficit to aim for. More daily movement and good habits will do more than eating less.", underweight: false };
  }
  return { allowed: true, kcal, deficit: e.mid - kcal, floorApplied: kcal !== raw, note: "A moderate deficit; aim for slow, steady change and keep fuelling hard sessions." };
}

export function proteinRange(weightKg: number): { lowG: number; highG: number } {
  const [lo, hi] = NUTRITION_RULES.proteinGPerKg;
  return { lowG: Math.round(lo * weightKg), highG: Math.round(hi * weightKg) };
}

export const CARB_GUIDANCE = [
  "Before a long or hard run, eat a carbohydrate-based meal you tolerate well a few hours ahead.",
  "For runs longer than about 90 minutes, practise taking carbohydrate during the run.",
  "After hard sessions, a meal with carbohydrate and protein helps recovery.",
] as const;

export interface NutritionRanges {
  noNumbers: false;
  energy: EnergyEstimate;
  weightLoss: WeightLossResult | null;
  protein: { lowG: number; highG: number };
  carbs: readonly string[];
}

export const UNDERWEIGHT_SUPPORT = "I won't give numbers for this goal. If losing weight feels important even though you're already light, it can help to talk it through with a doctor or a local eating-disorder support line.";

export function nutritionRanges(p: Profile, opts: { noNumbers: boolean }): NutritionRanges | { noNumbers: true; carbs: readonly string[]; message?: string } {
  if (opts.noNumbers) return { noNumbers: true, carbs: CARB_GUIDANCE };
  if (!validNutritionProfile(p)) return { noNumbers: true, carbs: CARB_GUIDANCE, message: "Some profile values look off (age, height in cm, weight in kg). Please check them." };
  if (p.age < NUTRITION_RULES.minAgeForLoss) return { noNumbers: true, carbs: CARB_GUIDANCE, message: MINOR_NUTRITION };
  const loss = p.goal.kind === "weight" ? weightLossTarget(p) : null;
  // Underweight goals: no numbers at all, with a support message (AC4).
  if (loss && !loss.allowed && loss.underweight) return { noNumbers: true, carbs: CARB_GUIDANCE, message: UNDERWEIGHT_SUPPORT };
  return {
    noNumbers: false,
    energy: energyEstimate(p),
    weightLoss: loss,
    protein: proteinRange(p.weightKg),
    carbs: CARB_GUIDANCE,
  };
}
