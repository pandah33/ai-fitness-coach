// Calendar-day helpers on ISO strings (YYYY-MM-DD), computed in UTC so results never depend on
// the machine's time zone.

const DAY = 86_400_000;
const toMs = (d: string) => Date.parse(d + "T00:00:00Z");
const fromMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const addDays = (d: string, n: number) => fromMs(toMs(d) + n * DAY);
export const daysBetween = (from: string, to: string) => Math.round((toMs(to) - toMs(from)) / DAY);
/** Monday of the ISO week containing d. */
export function weekStart(d: string): string {
  const dow = (new Date(toMs(d)).getUTCDay() + 6) % 7; // Monday = 0
  return addDays(d, -dow);
}
/** 0 = Monday … 6 = Sunday */
export const dayOfWeek = (d: string) => (new Date(toMs(d)).getUTCDay() + 6) % 7;
export const isIsoDay = (d: unknown): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(toMs(d));
