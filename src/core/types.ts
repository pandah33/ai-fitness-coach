// Shared types for the deterministic training engine. Dates are ISO calendar days (YYYY-MM-DD).

export type Sex = "male" | "female";
export type Equipment =
  | "dumbbells" | "barbell_rack" | "bench" | "pullup_bar" | "dip_station" | "cable" | "lat_pulldown";

export type Goal =
  | { kind: "event"; date: string; distanceKm: number; name?: string }
  | { kind: "weight"; targetKg: number }
  | { kind: "general" };

export interface Profile {
  age: number;
  sex: Sex;
  heightCm: number;
  weightKg: number;
  /** Measured max heart rate; estimated from age when missing. */
  maxHr?: number;
  goal: Goal;
  equipment: Equipment[];
  /** 2–6 */
  runDaysPerWeek: number;
  /** 0–3 */
  strengthDaysPerWeek: number;
  activity?: "sedentary" | "light" | "moderate" | "high";
}

export type RunType = "easy" | "recovery" | "long" | "tempo" | "intervals";
export const QUALITY_RUNS: RunType[] = ["tempo", "intervals"];

export interface RunLog {
  kind: "run";
  date: string;
  type: RunType;
  durationMin: number;
  distanceKm?: number;
  avgHr?: number;
  /** 0 = none, 10 = worst */
  pain: number;
}

export interface StrengthSet { reps: number; loadKg: number }
export interface StrengthLog {
  kind: "strength";
  date: string;
  focus: "upper" | "lower" | "full";
  heavyLegs: boolean;
  exercises: { id: string; sets: StrengthSet[] }[];
}

export type LogEntry = RunLog | StrengthLog;

export interface CheckIn {
  pain: number;
  sharpPain: boolean;
  sleep: "good" | "ok" | "bad";
  fatigue: "low" | "normal" | "high";
}

export type Phase = "return" | "base" | "build" | "taper";
