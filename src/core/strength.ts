// Strength sessions from available equipment, double progression, deloads, and a runner's
// injury-prevention block. See knowledge/strength-for-runners.md.

import type { Equipment, LogEntry, StrengthLog } from "./types.ts";

export interface Exercise { id: string; name: string; pattern: "push" | "pull" | "squat" | "hinge" | "lunge" | "core" | "prehab"; needs: Equipment[]; bodyweight?: boolean }

export const EXERCISES: Exercise[] = [
  { id: "pullup", name: "Pull-up", pattern: "pull", needs: ["pullup_bar"], bodyweight: true },
  { id: "lat_pulldown", name: "Lat pulldown", pattern: "pull", needs: ["lat_pulldown"] },
  { id: "db_row", name: "One-arm dumbbell row", pattern: "pull", needs: ["dumbbells", "bench"] },
  { id: "inverted_row", name: "Inverted row (table or low bar)", pattern: "pull", needs: [], bodyweight: true },
  { id: "prone_y_raise", name: "Prone Y-raise", pattern: "pull", needs: [], bodyweight: true },
  { id: "dip", name: "Dip", pattern: "push", needs: ["dip_station"], bodyweight: true },
  { id: "db_bench", name: "Dumbbell bench press", pattern: "push", needs: ["dumbbells", "bench"] },
  { id: "pushup", name: "Push-up", pattern: "push", needs: [], bodyweight: true },
  { id: "pike_pushup", name: "Pike push-up", pattern: "push", needs: [], bodyweight: true },
  { id: "back_squat", name: "Back squat", pattern: "squat", needs: ["barbell_rack"] },
  { id: "goblet_squat", name: "Goblet squat", pattern: "squat", needs: ["dumbbells"] },
  { id: "bw_squat", name: "Bodyweight squat", pattern: "squat", needs: [], bodyweight: true },
  { id: "rdl", name: "Romanian deadlift", pattern: "hinge", needs: ["dumbbells"] },
  { id: "hip_hinge_bw", name: "Single-leg hip hinge", pattern: "hinge", needs: [], bodyweight: true },
  { id: "split_squat", name: "Split squat", pattern: "lunge", needs: [], bodyweight: true },
  { id: "plank", name: "Side plank", pattern: "core", needs: [], bodyweight: true },
];

export const PREHAB: Exercise[] = [
  { id: "calf_raise", name: "Single-leg calf raise", pattern: "prehab", needs: [], bodyweight: true },
  { id: "glute_bridge", name: "Glute bridge", pattern: "prehab", needs: [], bodyweight: true },
  { id: "side_hip", name: "Side-lying hip abduction", pattern: "prehab", needs: [], bodyweight: true },
  { id: "tibialis", name: "Tibialis raise", pattern: "prehab", needs: [], bodyweight: true },
];

export const STRENGTH_RULES = { repLow: 8, repHigh: 12, sets: 3, deloadEvery: 4, deloadSetFactor: 0.6, loadStepKg: 2.5 } as const;

const FOCUS_PATTERNS: Record<"upper" | "lower" | "full", Exercise["pattern"][]> = {
  upper: ["pull", "push", "pull", "push", "core"],
  lower: ["squat", "hinge", "lunge", "core"],
  full: ["squat", "pull", "push", "hinge", "core"],
};

/** An unused exercise for the pattern that the equipment allows, or null (the slot is then skipped). */
function pick(pattern: Exercise["pattern"], equipment: Equipment[], used: Set<string>, light: boolean): Exercise | null {
  const options = EXERCISES.filter((e) => e.pattern === pattern && !used.has(e.id) && e.needs.every((n) => equipment.includes(n)));
  // Prefer equipment-based options (load can progress), then bodyweight; light legs prefer bodyweight.
  if (light) return options.find((e) => e.bodyweight) ?? options[0] ?? null;
  return options.find((e) => !e.bodyweight) ?? options[0] ?? null;
}

export interface Prescription { exerciseId: string; name: string; sets: number; reps: string; loadKg: number | null; note?: string }

/** Double progression: when every set of the last session reached the top of the range, add load (or reps for bodyweight). */
export function nextLoad(ex: Exercise, log: LogEntry[]): { loadKg: number | null; note?: string } {
  const last = log
    .filter((e): e is StrengthLog => e.kind === "strength")
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .flatMap((s) => s.exercises.filter((x) => x.id === ex.id))[0];
  if (!last || last.sets.length === 0) return { loadKg: null, note: "First time: pick a weight you can lift 10 times with 2 reps in reserve." };
  const load = Math.max(...last.sets.map((s) => s.loadKg));
  const allTop = last.sets.every((s) => s.reps >= STRENGTH_RULES.repHigh);
  if (ex.bodyweight && load === 0) return { loadKg: null, note: allTop ? "All sets at 12: slow the tempo or add a backpack." : "Add a rep per set when you can." };
  return allTop ? { loadKg: load + STRENGTH_RULES.loadStepKg, note: `All sets reached ${STRENGTH_RULES.repHigh}: +${STRENGTH_RULES.loadStepKg} kg.` } : { loadKg: load, note: "Same load, aim for one more rep per set." };
}

/** Load used last time for an exercise (no progression), or null. */
function lastLoad(id: string, log: LogEntry[]): number | null {
  const last = log.filter((e): e is StrengthLog => e.kind === "strength").sort((a, b) => (a.date < b.date ? 1 : -1)).flatMap((s) => s.exercises.filter((x) => x.id === id))[0];
  return last && last.sets.length ? Math.max(...last.sets.map((s) => s.loadKg)) || null : null;
}

export function strengthSession(
  focus: "upper" | "lower" | "full", equipment: Equipment[], log: LogEntry[], blockWeek: number, opts: { lightLegs?: boolean } = {},
): { deload: boolean; lightLegs: boolean; main: Prescription[]; prehab: Prescription[] } {
  const deload = blockWeek % STRENGTH_RULES.deloadEvery === STRENGTH_RULES.deloadEvery - 1;
  const sets = deload ? Math.max(1, Math.round(STRENGTH_RULES.sets * STRENGTH_RULES.deloadSetFactor)) : STRENGTH_RULES.sets;
  const lightLegs = !!opts.lightLegs;
  const used = new Set<string>();
  const main: Prescription[] = [];
  for (const p of FOCUS_PATTERNS[focus]) {
    const legs = p === "squat" || p === "hinge" || p === "lunge";
    const ex = pick(p, equipment, used, lightLegs && legs);
    if (!ex) continue;
    used.add(ex.id);
    const reps = p === "core" ? "30–45 s each side" : `${STRENGTH_RULES.repLow}–${STRENGTH_RULES.repHigh}`;
    if (lightLegs && legs) {
      main.push({ exerciseId: ex.id, name: ex.name, sets: Math.min(sets, 2), reps, loadKg: ex.bodyweight ? null : lastLoad(ex.id, log), note: "Light legs (key run tomorrow): 2 sets, stop 3 reps short of failure." });
    } else if (deload) {
      main.push({ exerciseId: ex.id, name: ex.name, sets, reps, loadKg: ex.bodyweight ? null : lastLoad(ex.id, log), note: "Deload week: same weights as last time, fewer sets." });
    } else {
      const nl = nextLoad(ex, log);
      main.push({ exerciseId: ex.id, name: ex.name, sets, reps, loadKg: nl.loadKg, note: nl.note });
    }
  }
  const prehab = PREHAB.map((ex) => ({ exerciseId: ex.id, name: ex.name, sets: 2, reps: "12–15", loadKg: null }));
  return { deload, lightLegs, main, prehab };
}
