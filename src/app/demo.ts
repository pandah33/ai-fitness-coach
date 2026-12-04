// Fictional demo data (no real person), so the app can be shown without personal data.
import { addDays } from "../core/dates.ts";
import type { LogEntry, Profile } from "../core/types.ts";

/** The race date moves with today, so the demo always has a goal ahead (20 weeks out). */
export const demoProfile = (today: string): Profile => ({
  age: 34, sex: "male", heightCm: 180, weightKg: 82, maxHr: 190,
  goal: { kind: "event", date: addDays(today, 140), distanceKm: 42, name: "Mountain trail race" },
  equipment: ["dumbbells", "bench", "pullup_bar", "lat_pulldown"],
  runDaysPerWeek: 3, strengthDaysPerWeek: 2, activity: "moderate",
});

export function demoLog(today: string): LogEntry[] {
  const out: LogEntry[] = [];
  for (let w = 8; w >= 1; w--) {
    out.push({ kind: "run", date: addDays(today, -7 * w + 1), type: "easy", durationMin: 35, pain: 0 });
    out.push({ kind: "run", date: addDays(today, -7 * w + 3), type: "easy", durationMin: 35, pain: 0 });
    out.push({ kind: "run", date: addDays(today, -7 * w + 6), type: "long", durationMin: 55, pain: 0 });
    out.push({ kind: "strength", date: addDays(today, -7 * w), focus: "lower", heavyLegs: true, exercises: [{ id: "goblet_squat", sets: [{ reps: 10, loadKg: 20 }, { reps: 10, loadKg: 20 }, { reps: 9, loadKg: 20 }] }] });
  }
  return out;
}
