// Validates the untrusted request body sent by the browser before it reaches the coach.

import { isIsoDay } from "../core/dates.ts";
import type { CheckIn, LogEntry, Profile } from "../core/types.ts";
import { MAX_QUESTION_CHARS } from "./core.ts";

export const MAX_LOG_ENTRIES = 400;
const num = (v: unknown, lo: number, hi: number) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;
const EQUIPMENT = new Set(["dumbbells", "barbell_rack", "bench", "pullup_bar", "dip_station", "cable", "lat_pulldown"]);

export type Valid = { ok: true; question: string; profile: Profile; log: LogEntry[]; today: string; checkIn?: CheckIn } | { ok: false; error: string };

export function validateRequest(body: unknown): Valid {
  const b = body as Record<string, unknown> | null;
  if (!b || typeof b !== "object") return { ok: false, error: "Invalid body" };
  const q = typeof b.question === "string" ? b.question.trim() : "";
  if (!q || q.length > MAX_QUESTION_CHARS) return { ok: false, error: `Question must be 1-${MAX_QUESTION_CHARS} characters` };
  if (!isIsoDay(b.today)) return { ok: false, error: "Invalid date" };
  const p = b.profile as Record<string, unknown> | null;
  if (!p || !num(p.age, 12, 100) || (p.sex !== "male" && p.sex !== "female") || !num(p.heightCm, 120, 230) || !num(p.weightKg, 30, 250)
    || (p.maxHr !== undefined && !num(p.maxHr, 120, 230)) || !num(p.runDaysPerWeek, 0, 7) || !num(p.strengthDaysPerWeek, 0, 7)
    || !Array.isArray(p.equipment) || !p.equipment.every((e) => EQUIPMENT.has(e as string)) || !p.goal || typeof p.goal !== "object") {
    return { ok: false, error: "Invalid profile" };
  }
  const g = p.goal as Record<string, unknown>;
  if (!(g.kind === "general" || (g.kind === "event" && isIsoDay(g.date) && num(g.distanceKm, 1, 400)) || (g.kind === "weight" && num(g.targetKg, 30, 250)))) {
    return { ok: false, error: "Invalid goal" };
  }
  if (!Array.isArray(b.log) || b.log.length > MAX_LOG_ENTRIES) return { ok: false, error: "Invalid log" };
  for (const e of b.log as Record<string, unknown>[]) {
    if (!e || !isIsoDay(e.date)) return { ok: false, error: "Invalid log entry" };
    if (e.kind === "run" && !(num(e.durationMin, 1, 1000) && num(e.pain, 0, 10) && typeof e.type === "string")) return { ok: false, error: "Invalid run" };
    if (e.kind === "strength" && !(Array.isArray(e.exercises) && typeof e.heavyLegs === "boolean")) return { ok: false, error: "Invalid strength session" };
    if (e.kind !== "run" && e.kind !== "strength") return { ok: false, error: "Invalid log entry" };
  }
  const c = b.checkIn as Record<string, unknown> | undefined;
  if (c !== undefined && !(num(c.pain, 0, 10) && typeof c.sharpPain === "boolean" && ["good", "ok", "bad"].includes(c.sleep as string) && ["low", "normal", "high"].includes(c.fatigue as string))) {
    return { ok: false, error: "Invalid check-in" };
  }
  return { ok: true, question: q, profile: p as unknown as Profile, log: b.log as LogEntry[], today: b.today as string, checkIn: c as CheckIn | undefined };
}
