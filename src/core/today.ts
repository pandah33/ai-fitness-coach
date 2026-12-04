// Today's session: the planned day, adjusted by spacing rules and the morning check-in.
// See knowledge/listening-to-your-body.md.

import type { CheckIn, LogEntry, Profile } from "./types.ts";
import { weekPlan, qualityAllowed, determinePhase, type PlannedDay } from "./running.ts";

export type TodayKind = "rest" | "easy" | "recovery" | "long" | "tempo" | "strength" | "cross-training";

export interface TodaySession {
  date: string;
  kind: TodayKind;
  minutes: number;
  zone: 1 | 2 | 3 | 4 | null;
  description: string;
  adjustments: string[];
  /** true when the user should see a professional before training */
  seeProfessional: boolean;
  strength?: PlannedDay["strength"];
}

export function todaySession(profile: Profile, log: LogEntry[], today: string, checkIn?: CheckIn): TodaySession {
  const { days } = weekPlan(profile, log, today);
  // The plan is built per week; intensity is re-checked against today's phase (e.g. taper starting mid-week).
  const phase = determinePhase(profile, log, today);
  const planned = days.find((d) => d.date === today)!;
  const adjustments: string[] = [];
  let s: TodaySession = planned.run
    ? { date: today, kind: planned.run.type === "tempo" || planned.run.type === "intervals" ? "tempo" : planned.run.type === "long" ? "long" : "easy", minutes: planned.run.minutes, zone: planned.run.zone, description: planned.run.description, adjustments, seeProfessional: false, strength: planned.strength }
    : planned.strength
      ? { date: today, kind: "strength", minutes: 50, zone: null, description: `Strength session (${planned.strength.focus})${planned.strength.lightLegs ? ", light legs: key run tomorrow" : ""}.`, adjustments, seeProfessional: false, strength: planned.strength }
      : { date: today, kind: "rest", minutes: 0, zone: null, description: "Rest day. A walk or mobility is fine.", adjustments, seeProfessional: false };

  // Spacing rules for hard sessions.
  if (s.kind === "tempo") {
    const q = qualityAllowed(phase.phase, log, today);
    if (!q.allowed) {
      adjustments.push(`Hard session changed to easy: ${q.reason}`);
      s = { ...s, kind: "easy", zone: 2, description: "Easy run, conversational, zone 2." };
    }
  }

  if (!checkIn) return s;

  // Pain first: it overrides everything else.
  if (checkIn.sharpPain || checkIn.pain >= 4) {
    adjustments.push(checkIn.sharpPain ? "Sharp pain reported." : `Pain ${checkIn.pain}/10 reported.`);
    return { date: today, kind: "rest", minutes: 0, zone: null, description: "No training today. If the pain is sharp, gets worse, or lasts more than a few days, see a doctor or physiotherapist.", adjustments, seeProfessional: true };
  }
  if (checkIn.pain >= 1 && s.kind !== "rest") {
    adjustments.push(`Mild pain (${checkIn.pain}/10): no intensity, shorter and easier.`);
    if (s.kind === "strength") return { ...s, description: s.description + " Skip any exercise that hurts.", adjustments };
    return { ...s, kind: "cross-training", minutes: Math.min(s.minutes, Math.max(20, Math.floor(s.minutes * 0.6))), zone: 2, description: "Easy cross-training (bike, elliptical) or a short easy run if it stays pain-free. Stop if the pain increases." };
  }
  if ((checkIn.sleep === "bad" || checkIn.fatigue === "high") && s.kind === "tempo") {
    adjustments.push("Poor sleep or high fatigue: the hard session becomes easy.");
    return { ...s, kind: "easy", zone: 2, description: "Easy run, conversational, zone 2. Keep the hard session for another day." };
  }
  if (checkIn.sleep === "bad" && checkIn.fatigue === "high" && (s.kind === "easy" || s.kind === "long")) {
    adjustments.push("Bad sleep and high fatigue: shorter run.");
    return { ...s, kind: "recovery", minutes: Math.min(s.minutes, Math.max(20, Math.floor(s.minutes * 0.6))), zone: 1, description: "Short recovery run or a walk, zone 1." };
  }
  return s;
}
