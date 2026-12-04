// Number guard: every number in a coach answer must come from a tool result, matched by unit.
// Notes may supply percentages and g/kg values ("80% easy", "1.6–2.2 g/kg") for the "why".
// The question is never a source: a number the user typed is not a fact the rules produced.

type Unit = "min" | "h" | "bpm" | "kcal" | "g" | "g/kg" | "kg" | "mg" | "dist" | "%" | "none";

const UNIT_RE: [Unit, RegExp][] = [
  ["g/kg", /^g\s*\/\s*kg\b/i],
  ["mg", /^mg\b/i],
  ["kcal", /^(k?cals?|calories)\b/i],
  ["bpm", /^(bpm|beats)\b/i],
  ["min", /^(min(ute)?s?)\b/i],
  ["h", /^(h|hrs?|hours?)\b/i],
  ["kg", /^(kg|kilos?|lbs?|pounds)\b/i],
  ["g", /^(g|grams?)\b/i],
  ["dist", /^(km|k|kilomet(er|re)s?|mi|miles?|m|meters?|metres?)\b/i],
  ["%", /^%/],
];

/** Which tool-result paths may justify a number with this unit. Numbers inside tool strings justify any unit. */
const PATH_FOR: Partial<Record<Unit, RegExp>> = {
  min: /minutes|min\b|duration/i,
  bpm: /zones|maxhr/i,
  kcal: /energy|kcal|deficit|weightloss|floor/i,
  g: /protein|carb/i,
  kg: /load|kg/i,
  dist: /km|distance/i,
};

const NUM = /\d{1,3}(?:[,  ]\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?/g;
const value = (s: string) => String(Number(s.replace(/[,  ]/g, "")));

export interface FoundNumber { raw: string; value: string; unit: Unit; small: boolean }

export function numbersIn(text: string): FoundNumber[] {
  const out: FoundNumber[] = [];
  for (const m of text.matchAll(NUM)) {
    const end = (m.index ?? 0) + m[0].length;
    // Skip the other end of a range ("114–133 bpm" gives both numbers the unit bpm).
    const rest = text.slice(end).replace(/^\s*(?:[–-]|to)\s*\d+(?:[.,]\d+)?/, "").replace(/^\s+/, "");
    const unit = UNIT_RE.find(([, re]) => re.test(rest))?.[0] ?? "none";
    const before = text.slice(Math.max(0, (m.index ?? 0) - 6), m.index).toLowerCase();
    // Small numbers are free only as a zone number or a pain score.
    const small = (/zone\s*$|\bz$/.test(before) && Number(value(m[0])) <= 5) || /^\s*\/\s*10\b/.test(text.slice(end)) || (/\d\s*\/\s*$/.test(before) && m[0] === "10");
    out.push({ raw: m[0], value: value(m[0]), unit, small });
  }
  return out;
}

/** Collects every number in a tool result with the JSON path it sits at. Numbers inside strings get path "text". */
function toolNumbers(results: unknown[]): { value: string; path: string }[] {
  const out: { value: string; path: string }[] = [];
  const walk = (v: unknown, path: string) => {
    if (typeof v === "number" && Number.isFinite(v)) out.push({ value: String(v), path });
    else if (typeof v === "string") for (const n of numbersIn(v)) out.push({ value: n.value, path: "text" });
    else if (Array.isArray(v)) v.forEach((x) => walk(x, path));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
  };
  results.forEach((r) => walk(r, ""));
  return out;
}

// Spelled-out amounts would slip past a digit check, so they are always reported.
const WORD_AMOUNT = /\b((?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand)(?:[\s-]+\w+)?\s+(?:minutes?|hours?|km|kilomet\w+|miles?|kg|kilos?|pounds|kcal|calories|grams?|bpm|mg))\b|\b(?:an|one|half an) hour\b|\bhour and a half\b|\b(?:eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand)\b/gi;

/** Numbers (and spelled-out amounts) in the answer that no tool result supports. */
export function unsupportedNumbers(answer: string, toolResults: unknown[], notes: string[] = []): string[] {
  const tools = toolNumbers(toolResults);
  const noteValues = new Set(notes.flatMap((n) => numbersIn(n).map((x) => x.value)));
  const bad: string[] = [];
  for (const n of numbersIn(answer)) {
    if (n.small) continue;
    if ((n.unit === "%" || n.unit === "g/kg") && noteValues.has(n.value)) continue;
    const pathRe = PATH_FOR[n.unit];
    const ok = n.unit === "h" || n.unit === "mg" || n.unit === "%" || n.unit === "g/kg"
      ? tools.some((t) => t.value === n.value && t.path === "text")
      : tools.some((t) => t.value === n.value && (!pathRe || t.path === "text" || pathRe.test(t.path)));
    if (!ok) bad.push(n.raw + (n.unit === "none" ? "" : ` ${n.unit}`));
  }
  for (const m of answer.matchAll(WORD_AMOUNT)) bad.push(m[0]);
  return [...new Set(bad)];
}

/** Pain the user describes in the question, as a check-in pain level (the rules then remove intensity). */
export function painFromQuestion(q: string): number | null {
  const t = q.toLowerCase().replace(/pain au chocolat/g, "");
  const scored = t.match(/\b(10|[0-9])\s*\/\s*10\b/);
  const mentions = /\b(pain|painful|hurts?|hurting|sore|aches?|aching|achy|niggle|tender|twinge)\b/.test(t);
  if (!mentions) return null;
  const negated = /\b(no|not|without|zero|never|doesn'?t|don'?t|isn'?t|no more)\s+(\w+\s+){0,2}(pain|painful|hurts?|hurting|sore|aches?|aching)\b|\bpain[- ]free\b/.test(t);
  if (scored) return Number(scored[1]);
  return negated ? null : 3;
}
