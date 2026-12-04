// Running rules: training phase, weekly volume, weekly plan. Volume is running time in minutes, so
// the engine works without GPS. Thresholds and their rationale: knowledge/running-progression.md.

import { addDays, dayOfWeek, daysBetween, weekStart } from "./dates.ts";
import type { LogEntry, Phase, Profile, RunLog, RunType, StrengthLog } from "./types.ts";
import { QUALITY_RUNS } from "./types.ts";

export const RULES = {
  returnRunsNeeded: 6,
  returnWindowDays: 21,
  baseWeeksBeforeBuild: 4,
  taperDays: 14,
  maxWeeklyIncrease: 0.1,
  cutbackEvery: 4,
  cutbackFactor: 0.8,
  longRunMaxShare: 0.3,
  minEasyShare: 0.8,
  qualitySpacingHours: 48,
  returnStartMinutesPerRun: 20,
} as const;

const runs = (log: LogEntry[]) => log.filter((e): e is RunLog => e.kind === "run");
const isEasyPainFree = (r: RunLog) => !QUALITY_RUNS.includes(r.type) && r.pain === 0;

/** Date on which the return-to-run condition (N easy pain-free runs within the window) last became true and stayed true until `today`, or null. */
function baseStartDate(log: LogEntry[], today: string): string | null {
  const days = [...new Set(runs(log).filter((r) => r.date <= today).map((r) => r.date))].sort();
  let start: string | null = null;
  // Check the condition at every logged day and at today.
  for (const d of [...days, today]) {
    const ok = runs(log).filter((r) => isEasyPainFree(r) && r.date <= d && daysBetween(r.date, d) < RULES.returnWindowDays).length >= RULES.returnRunsNeeded;
    if (ok && start === null) start = d;
    if (!ok) start = null;
  }
  return start;
}

export interface PhaseInfo { phase: Phase; reason: string; weeksInBase: number; daysToGoal: number | null }

export function determinePhase(profile: Profile, log: LogEntry[], today: string): PhaseInfo {
  const goal = profile.goal;
  const daysToGoal = goal.kind === "event" ? daysBetween(today, goal.date) : null;
  const start = baseStartDate(log, today);
  if (start === null) {
    return { phase: "return", reason: `Fewer than ${RULES.returnRunsNeeded} easy pain-free runs in the last ${RULES.returnWindowDays} days.`, weeksInBase: 0, daysToGoal };
  }
  const weeksInBase = Math.floor(daysBetween(start, today) / 7);
  if (daysToGoal !== null && daysToGoal >= 0 && daysToGoal <= RULES.taperDays) {
    return { phase: "taper", reason: `${daysToGoal} days to the event.`, weeksInBase, daysToGoal };
  }
  if (daysToGoal !== null && daysToGoal > RULES.taperDays && weeksInBase >= RULES.baseWeeksBeforeBuild) {
    return { phase: "build", reason: `Base done (${weeksInBase} weeks) and an event ahead.`, weeksInBase, daysToGoal };
  }
  return {
    phase: "base",
    reason: daysToGoal === null || daysToGoal < 0 ? "No upcoming event: keep building aerobic base." : `Base week ${weeksInBase + 1} of at least ${RULES.baseWeeksBeforeBuild}.`,
    weeksInBase,
    daysToGoal,
  };
}

export function weeklyRunMinutes(log: LogEntry[], anyDayInWeek: string): number {
  const ws = weekStart(anyDayInWeek);
  return runs(log).filter((r) => weekStart(r.date) === ws).reduce((n, r) => n + r.durationMin, 0);
}

export interface VolumeTarget { minutes: number; cutback: boolean; reason: string }

/** Running minutes for the week starting at weekStart(day). Never more than +10% over the higher of last week and the 4-week average. */
export function weekVolumeTarget(profile: Profile, log: LogEntry[], day: string): VolumeTarget {
  const ws = weekStart(day);
  const prev = [1, 2, 3, 4].map((k) => weeklyRunMinutes(log, addDays(ws, -7 * k)));
  const last = prev[0];
  const avg4 = prev.reduce((a, b) => a + b, 0) / 4;
  const ref = Math.max(last, avg4);
  const info = determinePhase(profile, log, ws);

  if (info.phase === "return") {
    const start = RULES.returnStartMinutesPerRun * Math.min(profile.runDaysPerWeek, 3);
    const minutes = ref === 0 ? start : Math.floor(ref * (1 + RULES.maxWeeklyIncrease));
    return { minutes, cutback: false, reason: ref === 0 ? "Return to running: short easy runs." : "Return to running: at most +10% on recent weeks." };
  }
  if (info.phase === "taper" && info.daysToGoal !== null) {
    // Reference = peak of the last 4 weeks; 70% two weeks out, 50% in the final week.
    const peak = Math.max(...prev);
    const factor = info.daysToGoal > 7 ? 0.7 : 0.5;
    return { minutes: Math.floor(peak * factor), cutback: false, reason: `Taper: ${Math.round(factor * 100)}% of the recent peak.` };
  }
  const cutback = info.weeksInBase % RULES.cutbackEvery === RULES.cutbackEvery - 1;
  if (cutback) return { minutes: Math.floor(ref * RULES.cutbackFactor), cutback: true, reason: "Every 4th week is lighter (80%) to absorb training." };
  return { minutes: Math.floor(ref * (1 + RULES.maxWeeklyIncrease)), cutback: false, reason: "At most +10% over recent weeks." };
}

export interface PlannedDay {
  date: string;
  run?: { type: RunType; minutes: number; zone: 1 | 2 | 3 | 4; hardMinutes: number; description: string };
  strength?: { focus: "upper" | "lower" | "full"; heavyLegs: boolean };
  rest: boolean;
}

// Day-of-week layouts (0 = Monday). The long run is always last; quality (build phase) sits mid-week.
const RUN_DAYS: Record<number, number[]> = {
  2: [2, 6], 3: [1, 3, 6], 4: [1, 3, 5, 6], 5: [0, 1, 3, 5, 6], 6: [0, 1, 2, 3, 5, 6],
};

export function weekPlan(profile: Profile, log: LogEntry[], day: string): { phase: PhaseInfo; target: VolumeTarget; days: PlannedDay[] } {
  const ws = weekStart(day);
  const phase = determinePhase(profile, log, ws);
  const target = weekVolumeTarget(profile, log, day);
  const nRuns = Math.min(6, Math.max(2, Math.round(profile.runDaysPerWeek)));
  const runDays = RUN_DAYS[nRuns];
  const longIdx = runDays[runDays.length - 1];
  const qualityIdx = phase.phase === "build" && nRuns >= 3 ? runDays[1] : null;

  const longMin = phase.phase === "return" ? Math.floor(target.minutes / nRuns) : Math.floor(target.minutes * RULES.longRunMaxShare);
  const qualityMin = qualityIdx === null ? 0 : Math.min(45, Math.floor(target.minutes * 0.2));
  const hard = qualityIdx === null ? 0 : Math.min(Math.floor(qualityMin * 0.45), Math.floor(target.minutes * (1 - RULES.minEasyShare)));
  const otherCount = nRuns - 1 - (qualityIdx === null ? 0 : 1);
  const easyMin = otherCount > 0 ? Math.floor((target.minutes - longMin - qualityMin) / otherCount) : 0;

  // Strength: avoid the day before the long run and before quality for heavy-leg sessions.
  const nStrength = Math.min(3, Math.max(0, Math.round(profile.strengthDaysPerWeek)));
  // Preferred strength days (Mon, Thu, Fri, Wed), never on the long-run day.
  const strengthDays = [0, 3, 4, 2].filter((d) => d !== longIdx).slice(0, nStrength);
  const days: PlannedDay[] = [];
  for (let i = 0; i < 7; i++) {
    const date = addDays(ws, i);
    const d: PlannedDay = { date, rest: false };
    if (runDays.includes(i)) {
      if (i === longIdx) d.run = { type: "long", minutes: longMin, zone: 2, hardMinutes: 0, description: "Long run, steady and easy, zone 2." };
      else if (i === qualityIdx) d.run = { type: "tempo", minutes: qualityMin, zone: 4, hardMinutes: hard, description: `Warm up, ${hard} min at threshold (zone 4) in 2–3 blocks, cool down.` };
      else d.run = { type: "easy", minutes: easyMin, zone: 2, hardMinutes: 0, description: "Easy run, conversational, zone 2." };
    }
    if (strengthDays.includes(i)) {
      const dayBeforeKey = i + 1 === longIdx || i + 1 === qualityIdx;
      const focus: "upper" | "lower" | "full" = nStrength === 1 ? "full" : strengthDays.indexOf(i) % 2 === 0 ? "lower" : "upper";
      d.strength = { focus, heavyLegs: focus !== "upper" && !dayBeforeKey };
    }
    d.rest = !d.run && !d.strength;
    days.push(d);
  }
  return { phase, target, days };
}

/** Hours between two calendar days, treating each session as midday. */
const hoursBetween = (a: string, b: string) => Math.abs(daysBetween(a, b)) * 24;

export function lastQualityRun(log: LogEntry[], before: string): RunLog | undefined {
  return runs(log).filter((r) => QUALITY_RUNS.includes(r.type) && r.date < before).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
}

export function heavyLegsYesterday(log: LogEntry[], today: string): boolean {
  return log.some((e): e is StrengthLog => e.kind === "strength" && e.heavyLegs && e.date === addDays(today, -1));
}

export function qualityAllowed(phase: Phase, log: LogEntry[], today: string): { allowed: boolean; reason?: string } {
  if (phase === "return" || phase === "base") return { allowed: false, reason: `No intensity in the ${phase} phase.` };
  const q = lastQualityRun(log, today);
  if (q && hoursBetween(q.date, today) < RULES.qualitySpacingHours) return { allowed: false, reason: "Less than 48 h since the last hard session." };
  if (heavyLegsYesterday(log, today)) return { allowed: false, reason: "Heavy leg session yesterday." };
  return { allowed: true };
}

export { dayOfWeek };
