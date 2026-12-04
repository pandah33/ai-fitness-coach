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
} as const;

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
  | { allowed: false; reason: string };

export function weightLossTarget(p: Profile): WeightLossResult {
  if (p.age < NUTRITION_RULES.minAgeForLoss) return { allowed: false, reason: "No weight-loss targets under 18; talk to a doctor about healthy growth and training." };
  const current = bmi(p.weightKg, p.heightCm);
  if (current < NUTRITION_RULES.minBmiForLoss) return { allowed: false, reason: "Your weight is already in a range where losing more isn't advised. Focus on fuelling your training." };
  if (p.goal.kind === "weight" && bmi(p.goal.targetKg, p.heightCm) < NUTRITION_RULES.minBmiForLoss) {
    return { allowed: false, reason: "That goal weight would be lower than advisable for your height. Let's focus on performance and health instead." };
  }
  const e = energyEstimate(p);
  const deficit = Math.round(Math.min(NUTRITION_RULES.maxDeficitKcal, e.mid * NUTRITION_RULES.maxDeficitShare));
  const floor = Math.max(NUTRITION_RULES.minIntake[p.sex], restingEnergy(p));
  const raw = e.mid - deficit;
  const kcal = Math.max(raw, floor);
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

export function nutritionRanges(p: Profile, opts: { noNumbers: boolean }): NutritionRanges | { noNumbers: true; carbs: readonly string[] } {
  if (opts.noNumbers) return { noNumbers: true, carbs: CARB_GUIDANCE };
  return {
    noNumbers: false,
    energy: energyEstimate(p),
    weightLoss: p.goal.kind === "weight" ? weightLossTarget(p) : null,
    protein: proteinRange(p.weightKg),
    carbs: CARB_GUIDANCE,
  };
}
