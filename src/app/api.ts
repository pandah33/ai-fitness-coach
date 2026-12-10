// Client for api/coach. Sends a summary (profile, the last 12 weeks of log, today's check-in).
import { addDays } from "../core/dates.ts";
import type { CheckIn, LogEntry, Profile } from "../core/types.ts";

export async function askCoach(args: { question: string; profile: Profile; log: LogEntry[]; today: string; checkIn?: CheckIn; token: string }): Promise<{ answer: string } | { error: string }> {
  const since = addDays(args.today, -84);
  const log = args.log.filter((e) => e.date >= since).slice(-400);
  try {
    const res = await fetch("/api/coach", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${args.token}` },
      body: JSON.stringify({ question: args.question, profile: args.profile, log, today: args.today, checkIn: args.checkIn }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { error: typeof body.error === "string" ? body.error : "The coach is unavailable right now." };
    return { answer: String(body.answer ?? "") };
  } catch {
    return { error: "The coach is unavailable right now (offline or not deployed)." };
  }
}
