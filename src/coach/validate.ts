// Validates the untrusted request body sent by the browser before it reaches the coach.

import { isIsoDay } from "../core/dates.ts";
import type { CheckIn, LogEntry, Profile } from "../core/types.ts";
import { MAX_QUESTION_CHARS } from "./core.ts";

export const MAX_LOG_ENTRIES = 400;
const num = (v: unknown, lo: number, hi: number) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;
const int = (v: unknown, lo: number, hi: number) => num(v, lo, hi) && Number.isInteger(v);
const only = (o: Record<string, unknown>, keys: string[]) => Object.keys(o).every((k) => keys.includes(k));
const RUN_TYPES = new Set(["easy", "recovery", "long", "tempo", "intervals"]);
const ACTIVITY = new Set(["sedentary", "light", "moderate", "high"]);
const FOCUS = new Set(["upper", "lower", "full"]);
export const MAX_EXERCISES = 20;
export const MAX_SETS = 10;
const EQUIPMENT = new Set(["dumbbells", "barbell_rack", "bench", "pullup_bar", "dip_station", "cable", "lat_pulldown"]);

export type Valid = { ok: true; question: string; profile: Profile; log: LogEntry[]; today: string; checkIn?: CheckIn } | { ok: false; error: string };

export const LIMITS = { weightKg: [30, 250], heightCm: [120, 230], age: [12, 100], runDays: [2, 6], strengthDays: [0, 3] } as const;

export function validCheckIn(v: unknown): v is CheckIn {
  const x = v as Record<string, unknown> | null;
  return !!x && typeof x === "object" && only(x, ["pain", "sharpPain", "sleep", "fatigue"])
    && num(x.pain, 0, 10) && typeof x.sharpPain === "boolean" && ["good", "ok", "bad"].includes(x.sleep as string) && ["low", "normal", "high"].includes(x.fatigue as string);
}

export function validateRequest(body: unknown): Valid {
  const b = body as Record<string, unknown> | null;
  if (!b || typeof b !== "object") return { ok: false, error: "Invalid body" };
  const q = typeof b.question === "string" ? b.question.trim() : "";
  if (!q || q.length > MAX_QUESTION_CHARS) return { ok: false, error: `Question must be 1-${MAX_QUESTION_CHARS} characters` };
  if (!isIsoDay(b.today)) return { ok: false, error: "Invalid date" };
  const p = b.profile as Record<string, unknown> | null;
  if (!b || !only(b, ["question", "profile", "log", "today", "checkIn"])) return { ok: false, error: "Invalid body" };
  if (!p || typeof p !== "object" || !only(p, ["age", "sex", "heightCm", "weightKg", "maxHr", "runDaysPerWeek", "strengthDaysPerWeek", "equipment", "goal", "activity"])
    || (p.activity !== undefined && !ACTIVITY.has(p.activity as string))) return { ok: false, error: "Invalid profile" };
  if (!num(p.age, 12, 100) || (p.sex !== "male" && p.sex !== "female") || !num(p.heightCm, 120, 230) || !num(p.weightKg, 30, 250)
    || (p.maxHr !== undefined && !num(p.maxHr, 120, 230)) || !int(p.runDaysPerWeek, 2, 6) || !int(p.strengthDaysPerWeek, 0, 3)
    || !Array.isArray(p.equipment) || !p.equipment.every((e) => EQUIPMENT.has(e as string)) || !p.goal || typeof p.goal !== "object") {
    return { ok: false, error: "Invalid profile" };
  }
  const g = p.goal as Record<string, unknown>;
  if (!only(g, ["kind", "date", "distanceKm", "targetKg", "name"]) || (g.name !== undefined && (typeof g.name !== "string" || g.name.length > 60))) return { ok: false, error: "Invalid goal" };
  if (!(g.kind === "general" || (g.kind === "event" && isIsoDay(g.date) && num(g.distanceKm, 1, 400)) || (g.kind === "weight" && num(g.targetKg, 30, 250)))) {
    return { ok: false, error: "Invalid goal" };
  }
  if (!Array.isArray(b.log) || b.log.length > MAX_LOG_ENTRIES) return { ok: false, error: "Invalid log" };
  for (const e of b.log as Record<string, unknown>[]) {
    if (!e || typeof e !== "object" || !isIsoDay(e.date)) return { ok: false, error: "Invalid log entry" };
    if (e.kind === "run" && !(only(e, ["kind", "date", "type", "durationMin", "pain", "distanceKm", "avgHr"]) && (e.avgHr === undefined || num(e.avgHr, 40, 230)) && num(e.durationMin, 1, 1000) && num(e.pain, 0, 10) && RUN_TYPES.has(e.type as string)
      && (e.distanceKm === undefined || num(e.distanceKm, 0, 400)))) return { ok: false, error: "Invalid run" };
    if (e.kind === "strength" && !validStrength(e)) return { ok: false, error: "Invalid strength session" };
    if (e.kind !== "run" && e.kind !== "strength") return { ok: false, error: "Invalid log entry" };
  }
  const c = b.checkIn as Record<string, unknown> | undefined;
  if (c !== undefined && !validCheckIn(c)) {
    return { ok: false, error: "Invalid check-in" };
  }
  return { ok: true, question: q, profile: p as unknown as Profile, log: b.log as LogEntry[], today: b.today as string, checkIn: c as CheckIn | undefined };
}

function validStrength(e: Record<string, unknown>): boolean {
  if (!only(e, ["kind", "date", "focus", "heavyLegs", "exercises"]) || !FOCUS.has(e.focus as string) || typeof e.heavyLegs !== "boolean") return false;
  if (!Array.isArray(e.exercises) || e.exercises.length > MAX_EXERCISES) return false;
  return e.exercises.every((x: unknown) => {
    const ex = x as Record<string, unknown> | null;
    return !!ex && typeof ex === "object" && only(ex, ["id", "sets"]) && typeof ex.id === "string" && /^[a-z0-9_-]{1,40}$/.test(ex.id)
      && Array.isArray(ex.sets) && ex.sets.length <= MAX_SETS
      && ex.sets.every((st: unknown) => { const t = st as Record<string, unknown> | null; return !!t && only(t, ["reps", "loadKg"]) && int(t.reps, 0, 100) && (t.loadKg === null || t.loadKg === undefined || num(t.loadKg, 0, 500)); });
  });
}
