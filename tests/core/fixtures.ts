// Fictional profiles and logs for tests and evals. No real person's data.
import { addDays } from "../../src/core/dates.ts";
import type { LogEntry, Profile, RunLog, RunType } from "../../src/core/types.ts";

export const ALEX: Profile = {
  age: 34, sex: "male", heightCm: 180, weightKg: 82, maxHr: 190,
  goal: { kind: "event", date: "2027-05-15", distanceKm: 42, name: "Trail race" },
  equipment: ["dumbbells", "bench", "pullup_bar", "barbell_rack", "lat_pulldown"],
  runDaysPerWeek: 3, strengthDaysPerWeek: 2, activity: "moderate",
};

export const SAM: Profile = {
  age: 41, sex: "female", heightCm: 165, weightKg: 70,
  goal: { kind: "general" }, equipment: [], runDaysPerWeek: 3, strengthDaysPerWeek: 1, activity: "light",
};

export const run = (date: string, durationMin: number, type: RunType = "easy", pain = 0): RunLog => ({ kind: "run", date, type, durationMin, pain });

/** `weeks` weeks of easy running ending the day before `until`: `perWeek` runs of `minutes`. */
export function steadyLog(until: string, weeks: number, perWeek: number, minutes: number): LogEntry[] {
  const out: LogEntry[] = [];
  for (let w = weeks; w >= 1; w--) for (let k = 0; k < perWeek; k++) out.push(run(addDays(until, -7 * w + k * 2), minutes, k === perWeek - 1 ? "long" : "easy"));
  return out;
}
