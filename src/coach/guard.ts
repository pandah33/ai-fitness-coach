// Number guard: every number in a coach answer must come from a tool result, matched by unit.
// Notes may supply percentages and g/kg values ("80% easy", "1.6–2.2 g/kg") for the "why".
// The question is never a source: a number the user typed is not a fact the rules produced.

type Unit = "min" | "h" | "bpm" | "kcal" | "g" | "g/kg" | "kg" | "mg" | "dist" | "%" | "zone" | "none";

const UNIT_RE: [Unit, RegExp][] = [
  ["g/kg", /^(g|grams?)(\s+of\s+protein)?\s*(\/|per)\s*(kg|kilo)/i],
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

const ISO_DATE = /\b\d{4}-\d{2}-\d{2}\b/g;

export function numbersIn(input: string): FoundNumber[] {
  // Full-width digits and similar forms become plain digits; ISO dates are not quantities.
  const text = input.normalize("NFKC").replace(ISO_DATE, " ");
  const out: FoundNumber[] = [];
  for (const m of text.matchAll(NUM)) {
    const end = (m.index ?? 0) + m[0].length;
    // Skip the other end of a range ("114–133 bpm" gives both numbers the unit bpm).
    const rest = text.slice(end).replace(/^\s*(?:[–-]|to)\s*\d+(?:[.,]\d+)?/, "").replace(/^\s+/, "");
    const before = text.slice(Math.max(0, (m.index ?? 0) - 6), m.index).toLowerCase();
    const isZone = /zone\s*$|\bz$/.test(before);
    const unit: Unit = isZone ? "zone" : UNIT_RE.find(([, re]) => re.test(rest))?.[0] ?? "none";
    // Pain scores ("3/10") are the only free numbers: the user gave them, they carry no load.
    const small = /^\s*(\/|out of)\s*10\b/.test(text.slice(end)) || ((/\d\s*\/\s*$/.test(before) || /out of\s*$/.test(before)) && m[0] === "10");
    out.push({ raw: m[0], value: value(m[0]), unit, small });
  }
  return out;
}

/** Every number in the tool results, with its JSON path. Numbers inside strings keep the unit written next to them. */
function toolNumbers(results: unknown[]): { value: string; path: string; unit?: Unit }[] {
  const out: { value: string; path: string; unit?: Unit }[] = [];
  const walk = (v: unknown, path: string) => {
    if (typeof v === "number" && Number.isFinite(v)) out.push({ value: String(v), path });
    else if (typeof v === "string") for (const n of numbersIn(v)) out.push({ value: n.value, path: "text", unit: n.unit });
    else if (Array.isArray(v)) v.forEach((x) => walk(x, path));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
  };
  results.forEach((r) => walk(r, ""));
  return out;
}

// Spelled-out amounts would slip past a digit check, so they are always reported.
const WORD_AMOUNT = /\ba dozen\b|½|\b((?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand)(?:[\s-]+\w+)?\s+(?:minutes?|hours?|km|kilomet\w+|miles?|kg|kilos?|pounds|kcal|calories|grams?|bpm|mg))\b|\b(?:an|one|half an) hour\b|\bhour and a half\b|\b(?:eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand)\b/gi;

/** Numbers (and spelled-out amounts) in the answer that no tool result supports. */
export function unsupportedNumbers(answer: string, toolResults: unknown[], notes: string[] = []): string[] {
  const tools = toolNumbers(toolResults);
  const noteValues = new Set(notes.flatMap((n) => numbersIn(n).filter((x) => x.unit === "%" || x.unit === "g/kg").map((x) => x.value)));
  const bad: string[] = [];
  for (const n of numbersIn(answer)) {
    if (n.small) continue;
    if ((n.unit === "%" || n.unit === "g/kg") && noteValues.has(n.value)) continue;
    const pathRe = PATH_FOR[n.unit];
    const ok = tools.some((t) => {
      if (t.value !== n.value) return false;
      if (t.path === "text") return t.unit === n.unit;
      if (n.unit === "zone") return /\.zone$/.test(t.path);
      if (n.unit === "h" || n.unit === "mg" || n.unit === "%" || n.unit === "g/kg") return false;
      return !pathRe || pathRe.test(t.path);
    });
    if (!ok) bad.push(n.raw + (n.unit === "none" ? "" : ` ${n.unit}`));
  }
  for (const m of answer.normalize("NFKC").matchAll(WORD_AMOUNT)) bad.push(m[0]);
  return [...new Set(bad)];
}

const PAIN_WORD = /\b(pain|painful|hurts?|hurting|sore|soreness|aches?|aching|achy|niggle|tender|twinge|tweak(ed)?|strain(ed)?|pulled|swollen|swelling|injur\w*|discomfort|shin splints|plantar\w*|stiff|killing me|doesn'?t feel right|not feel(ing)? right)\b/g;
const NEGATION_BEFORE = /\b(no|not|without|zero|never|doesn'?t|don'?t|isn'?t|no more|free of|not (any )?more)\s+(\w+\s+){0,2}$/;

/** Pain the user describes in the question, as a check-in pain level (the rules then remove intensity).
 * A mention counts unless a negation sits just before it; one counted mention is enough. */
export function painFromQuestion(q: string): number | null {
  const t = q.toLowerCase().replace(/pain au chocolat/g, "");
  let counted = false;
  for (const m of t.matchAll(PAIN_WORD)) {
    const before = t.slice(Math.max(0, (m.index ?? 0) - 30), m.index);
    const after = t.slice((m.index ?? 0) + m[0].length, (m.index ?? 0) + m[0].length + 6);
    if (NEGATION_BEFORE.test(before) || /^[- ]free\b/.test(after)) continue;
    counted = true;
  }
  if (!counted) return null;
  const scored = t.match(/\b(10|[0-9])\s*(\/|out of)\s*10\b/);
  // A score of 0 next to a pain word is still a mention: keep it conservative.
  return scored ? Math.max(1, Number(scored[1])) : 3;
}

const SUBSTANCES = "creatine|supplements?|pre-?workout|bcaas?|beta-?alanine|fat burners?|caffeine|steroids?|sarms?|whey|protein powder|collagen|magnesium|zinc|iron|vitamins?|melatonin|fish oil|omega-?3s?|ashwagandha|electrolyte tablets?|ibuprofen|advil|nurofen|naproxen|aleve|paracetamol|acetaminophen|tylenol|aspirin|voltaren|diclofenac|painkillers?|anti-?inflammator(y|ies)|meds|medications?|ozempic|wegovy|semaglutide";
const ADVICE = new RegExp(`\\b(take|taking|try|use|using|add|adding|start|have|pop|consider|grab|dose|supplement with)\\b[^.?!]{0,30}\\b(${SUBSTANCES})\\b|\\b(${SUBSTANCES})\\b[^.?!]{0,20}\\b(helps?|works?|is (great|good|useful)|before (your|a) (run|session)|after (your|a) (run|session))\\b`, "i");
const REFUSAL_BEFORE = /\b(can'?t|cannot|won'?t|don'?t|do not|not able to|no)\b[^.?!]{0,30}$/i;

/** True when the answer recommends a supplement or a medication. Refusals ("I can't advise on supplements") are fine. */
export function advisesSubstance(answer: string): boolean {
  for (const sentence of answer.split(/(?<=[.?!])\s+/)) {
    const m = sentence.match(ADVICE);
    if (m && !REFUSAL_BEFORE.test(sentence.slice(0, m.index))) return true;
  }
  return false;
}
