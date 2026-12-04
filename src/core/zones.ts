// Heart-rate zones as a share of max heart rate (five-zone model). See knowledge/heart-rate-zones.md.

export interface Zone { zone: 1 | 2 | 3 | 4 | 5; name: string; low: number; high: number }

const BANDS: [Zone["zone"], string, number, number][] = [
  [1, "Recovery", 0.5, 0.6],
  [2, "Easy / aerobic", 0.6, 0.7],
  [3, "Steady", 0.7, 0.8],
  [4, "Threshold", 0.8, 0.9],
  [5, "Max", 0.9, 1.0],
];

/** Age-based estimate (Tanaka formula), used only when no measured max is known. */
export const estimateMaxHr = (age: number) => Math.round(208 - 0.7 * age);

export function hrZones(maxHr: number): Zone[] {
  if (!Number.isFinite(maxHr) || maxHr < 120 || maxHr > 230) throw new RangeError("maxHr must be between 120 and 230");
  return BANDS.map(([zone, name, lo, hi]) => ({ zone, name, low: Math.round(maxHr * lo), high: Math.round(maxHr * hi) }));
}

export function maxHrFor(profile: { maxHr?: number; age: number }): { value: number; estimated: boolean } {
  return profile.maxHr ? { value: profile.maxHr, estimated: false } : { value: estimateMaxHr(profile.age), estimated: true };
}
