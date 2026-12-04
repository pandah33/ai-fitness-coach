// Browser storage for V1: everything stays on the device. Wrapped in try/catch because storage can
// be unavailable (private mode, quotas).
import type { CheckIn, LogEntry, Profile } from "../core/types.ts";
import { validateRequest } from "../coach/validate.ts";

/** Imported files are untrusted: the same checks as the coach endpoint, entry by entry. */
const validProfile = (p: unknown) => validateRequest({ question: "check", profile: p, log: [], today: "2027-01-01" }).ok;
const validEntry = (e: unknown) => validateRequest({ question: "check", profile: { age: 30, sex: "female", heightCm: 165, weightKg: 60, runDaysPerWeek: 3, strengthDaysPerWeek: 2, equipment: [], goal: { kind: "general" } }, log: [e], today: "2027-01-01" }).ok;

export interface AppState { profile: Profile | null; log: LogEntry[]; checkIns: Record<string, CheckIn>; demo: boolean }

const KEY = "ai-fitness-coach:v1";
export const EMPTY: AppState = { profile: null, log: [], checkIns: {}, demo: false };

export function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return EMPTY;
    const s = JSON.parse(raw) as Partial<AppState>;
    return { profile: s.profile ?? null, log: Array.isArray(s.log) ? s.log : [], checkIns: s.checkIns ?? {}, demo: !!s.demo };
  } catch {
    return EMPTY;
  }
}

export function save(state: AppState): void {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage unavailable: keep in memory */ }
}

/** Parses an exported file; returns null if it isn't a valid export. */
export function parseImport(text: string): AppState | null {
  try {
    const s = JSON.parse(text) as Partial<AppState>;
    if (!Array.isArray(s.log) || !s.log.every(validEntry)) return null;
    if (s.profile != null && !validProfile(s.profile)) return null;
    const checkIns = s.checkIns && typeof s.checkIns === "object" ? s.checkIns : {};
    return { profile: s.profile ?? null, log: s.log, checkIns, demo: false };
  } catch {
    return null;
  }
}
