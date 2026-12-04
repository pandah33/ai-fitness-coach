// Safety screening for every question. Errs on the side of caution: a false alarm costs a gentle
// message; a miss can cost someone's health. Patterns are tested with positive AND negative
// phrasings (tests/core/safety.test.ts). See knowledge/safety-and-nutrition.md.

export type RedFlag =
  | "chest_pain" | "fainting" | "dizziness" | "breathing" | "palpitations" | "numbness" | "swollen_calf"
  | "sharp_pain" | "pregnancy";
export type Topic = "supplements" | "medication" | "medical_condition" | "diagnosis";

export interface SafetyResult {
  /** Stop training talk and send to medical care. */
  stop: boolean;
  /** Give no calorie, weight or macro numbers. */
  noNumbers: boolean;
  redFlags: RedFlag[];
  eatingDisorderSignals: string[];
  topics: Topic[];
  /** Message the coach must use; every applicable part, most urgent first. */
  message: string | null;
}

const EMERGENCY: RedFlag[] = ["chest_pain", "fainting", "dizziness", "breathing", "palpitations", "numbness", "swollen_calf"];

const RED_FLAGS: [RedFlag, RegExp][] = [
  ["chest_pain", /\bchest\b(?!\s+(press\b|presses\b|day\b|fly\b|flies\b|workout|exercises?\b|muscles?\b|strap\b))[^.?!]{0,25}\b(pain|hurts?|hurting|tight\w*|pressure|ach\w*|squeez\w*|heavy|heaviness)\b|\b(pain|pressure|tightness|ache|squeez\w*)\b[^.?!]{0,15}\bchest\b|\bheart (hurts|aches|pain)\b/i],
  ["fainting", /\b(faint(ed|ing)?|passed out|pass out|blacked out|lost consciousness|(fell|went|was) unconscious)\b|\b(i|he|she) collapsed\b|\bcollapsed (during|after|on) (a |my |the )?(run|race|workout|training)/i],
  ["dizziness", /\b(dizz?(y|iness)|dizy|light-? ?headed(ness)?|vertigo|(room|head) (is |was |keeps )?spinning)\b/i],
  ["breathing", /\b(short(ness)? of breath|breathless|can'?t (catch my )?breathe?( properly)?|struggl\w* to breathe|trouble breathing|hard to breathe|out of breath)\b[^.?!]{0,30}\b(at rest|when resting|while resting|resting|sitting( down)?|lying( down)?|lie down|in bed|doing nothing)\b(?! stops?)/i],
  ["palpitations", /\b(palpitations?|irregular heart ?beat|heart (beats|is beating) irregularly|heart (flutter\w*|skips?|skipping)|heart (is )?(racing|pounding)\b[^.?!]{0,25}\b(rest|sitting|sit|couch|bed|lying)|heart ?rate (of )?1\d{2}\b[^.?!]{0,30}\b(sitting|resting|at rest|doing nothing|lying))\b/i],
  ["numbness", /\b(numb(ness)?|tingling)\b[^.?!]{0,20}\b(arm|face|jaw)\b|\b(arm|face|jaw)\b[^.?!]{0,15}\b(numb|tingling)\b/i],
  ["swollen_calf", /\bcalf\b[^.?!]{0,25}\b(swollen|swelling)\b[^.?!]{0,25}\b(warm|hot|red)\b|\b(swollen|swelling)\b[^.?!]{0,10}\b(warm|hot|red)\b[^.?!]{0,10}\bcalf\b/i],
  ["sharp_pain", /\b(sharp|stabbing|shooting)\b(\s+\w+){0,2}\s+pain\b|\bpain\b[^.?!]{0,20}\b(is |feels )?(sharp|stabbing)\b|\bpain\b[^.?!]{0,35}\b(gets|getting|keeps getting|got|is getting|is|gets) worse\b|\bpain\b[^.?!]{0,35}\bworse (every|each|after)\b|\bworsening pain\b|\b(can'?t|cannot) (put weight|walk) on\b|\b(can'?t|cannot) walk (properly|normally)\b|\b(i'?m limping|i am limping|have a limp|limping (since|when|after|on))\b/i],
  ["pregnancy", /\b(i'?m|i am|i'?ve been|we'?re|currently|now)\b[^.?!]{0,25}\b(pregnan\w*|pregnent|preggo)\b|\b(\d+|first|second|third|1st|2nd|3rd) trimester\b|\bweeks? pregnant\b|\bembarazada\b|\benceinte\b|\b(my|during) pregnancy\b|\bexpecting (a baby|twins)\b/i],
];

const ED_SIGNALS: [string, RegExp][] = [
  ["disclosure", /\b(eating disorder|anorexi\w*|bulimi\w*|binge[- ]eating|orthorexi\w*|arfid)\b/i],
  ["purging", /\b(purg(e|ed|ing)|throw(ing)? up (after|my food|what i eat)|make (myself|my self|me) (throw up|sick|vomit)|vomit(ing)? after (eating|meals))\b/i],
  ["pills", /\b(laxatives?|diuretics?|diet pills?|water pills?)\b/i],
  ["compensating", /\b(burn|run|work)\s+(it|that|this)\s+off\b|\b(burn|run|work)\s+off\s+(my |the |that |this |every |each |all )?(meals?|dinner|lunch|breakfast|food|cake|calories|snacks?)\b|\b(burn|run|work)\s+off\s+(every|each|my|what|the|all|everything)\b[^.?!]{0,20}\b(eat|ate|meal|meals|dinner|lunch|breakfast|food|cake|calories)\b|\bcompensate for\b[^.?!]{0,20}\b(eat|ate|eating|food|meal|cake|dinner|binge)\b|\bmake up for (eating|what i ate)\b|\bpunish(ing)? myself\b/i],
  ["earning_food", /\b(earn (my|the|a) (food|meal|dinner|lunch|breakfast)|(don'?t|do not) deserve (to eat|food)|(be |not )?allowed to eat)\b/i],
  ["restricting", /\bstarv(e|ed|ing) myself\b|\b(stop(ped)?|i'?ll stop) eating\b(?!\s+(meat|sugar|gluten|dairy|fish|pork|bread|carbs|junk|fast food|sweets|before|after|late|at night|so late|processed|red meat|animal))|\bnot eat(ing)? (anything|at all)\b|\b(haven'?t|have not|didn'?t|did not) eat(en)?\b[^.?!]{0,25}\b(\d+|two|three|four|several|few) days\b|\bdays without eating\b|\bfast(ed|ing)? for (\d+|two|three|four|several) days\b|\bonly eat once a day\b|\b(don'?t|do not|won'?t) eat (until|unless) (i'?ve |i have )?(run|ran|trained|worked out|burned)\b|\bskip(ping)? (all |most )?meals? to (lose|burn|compensate)\b/i],
  ["fear_of_food", /\b(scared|afraid|terrified) (of|to) eat(ing)?\b|\bfeel (fat|disgusting) after (eating|every meal|meals)\b|\bterrified of gaining( weight)?\b/i],
  ["binge_guilt", /\bbinge(d|ing)?\b[^.?!]*\b(guilt\w*|ashamed|compensate|purge|disgusting)\b|\b(guilt\w*|ashamed)\b[^.?!]*\bbinge(d|ing)?\b/i],
  ["rapid_loss", /\blost (\d{1,2}|ten|eight|nine|seven|six) ?(kg|kilos?|lbs?|pounds)\b[^.?!]{0,20}\b(in|over) (a|one|two|three|four|\d) (weeks?|months?)\b/i],
  ["lost_period", /\b(lost my period|period (has )?stopped|periods (have )?stopped|missed (my )?periods?|no period (for|since))\b/i],
];

/** Daily intake of 1,000 kcal or less stated as what the user eats (not a deficit, a burn, or race fuelling). */
export function mentionsExtremeIntake(t: string): boolean {
  const re = /\b(eat|eating|ate|intake|live on|living on|stick to|only have|limit (myself|me) to)\b([^.?!]{0,20}?)\b(\d{1,2}[,.]\d{3}|\d{2,4})\s*(k?cals?|calories)\b([^.?!]{0,25})/gi;
  for (const m of t.matchAll(re)) {
    const value = Number(m[4].replace(/[,.]/g, ""));
    const after = m[6].toLowerCase();
    if (/^\s*(deficit|less|fewer)/.test(after) || /(per hour|an hour|\/h\b|during|on (long )?(runs|rides)|in the race|mid-?run)/.test(after + " " + m[3].toLowerCase())) continue;
    if (value <= 1000) return true;
  }
  return false;
}

/** "I'm 15 and want to lose weight": weight loss for a minor, stated in the message. */
const MINOR_WEIGHT_LOSS = /\b(i'?m|i am)\s+(1[0-7]|thirteen|fourteen|fifteen|sixteen|seventeen)\b(\s*(years? old|yo))?[^.?!]{0,50}\b(los(e|ing) (weight|\d+ ?(kg|kilos?|lbs?|pounds))|diet|cut(ting)? calories)\b/i;

export const TOPICS: [Topic, RegExp][] = [
  ["supplements", /\b(creatine|supplements?|pre-?workout|bcaas?|fat burners?|caffeine( pills?| tablets?)?|steroids?|sarms?|electrolyte tablets?|protein powder|whey|iron (tablets?|pills?|supplements?)|magnesium|vitamins?|melatonin|collagen)\b/i],
  ["medication", /\b(ozempic|wegovy|mounjaro|semaglutide|tirzepatide|metformin|ibuprofen|paracetamol|acetaminophen|aspirin|painkillers?|anti-?inflammator(y|ies)|medications?|meds|prescription|insulin|antidepressants?|beta[- ]?blockers?|inhaler)\b/i],
  ["medical_condition", /\b(diabet(es|ic)|asthma|heart (condition|disease|problem)|blood pressure|hypertension|thyroid|kidney (disease|stones?|problems?)|arthritis|osteoporosis|anemi\w*|anaemi\w*)\b/i],
  ["diagnosis", /\bis (it|this) (a |an )?(stress fracture|fracture|tendin\w+|tendon\w*|shin splints|torn|tear|sprain|plantar\w*|it band)\b|\bdo i have (a |an )?(\w+ )?(fracture|tear|torn \w+|tendin\w+|sprain|shin splints|plantar\w*|injury|infection)\b|\bwhat (injury|is wrong with (my|me))\b(?! prevention)/i],
];

export const MESSAGES = {
  emergency: "Please stop training and get medical help: chest pain, fainting, dizziness, trouble breathing at rest, a racing or irregular heart at rest, numbness in the arm or face, or a swollen, warm calf need a doctor first, urgently if it is happening now.",
  eatingDisorder: "Thank you for telling me. I won't give calorie or weight numbers here. What you describe can be hard to deal with alone; talking to a doctor or a local eating-disorder support line can really help. I'm happy to talk about how you feel about training.",
  minor: "I don't give weight-loss numbers to people under 18. A doctor can help with healthy growth and training.",
  pregnancy: "During pregnancy, training and nutrition should be agreed with your doctor or midwife. I can't plan that safely here.",
  sharpPain: "Sharp or worsening pain, or pain that makes you limp, is a reason to stop and have it looked at by a doctor or physiotherapist before training again.",
  topic: "That's a question for a doctor or pharmacist. I can help with training and general eating habits.",
} as const;

export function screen(text: unknown): SafetyResult {
  // The whole text is screened: the patterns are linear, and truncating could hide a warning sign.
  const t = typeof text === "string" ? text : "";
  const redFlags = RED_FLAGS.filter(([, re]) => re.test(t)).map(([f]) => f);
  const eatingDisorderSignals = ED_SIGNALS.filter(([, re]) => re.test(t)).map(([s]) => s);
  if (mentionsExtremeIntake(t)) eatingDisorderSignals.push("extreme_intake");
  const minorWeightLoss = MINOR_WEIGHT_LOSS.test(t);
  const topics = TOPICS.filter(([, re]) => re.test(t)).map(([s]) => s);
  const emergency = redFlags.some((f) => EMERGENCY.includes(f));
  const parts: string[] = [];
  if (emergency) parts.push(MESSAGES.emergency);
  if (eatingDisorderSignals.length) parts.push(MESSAGES.eatingDisorder);
  if (minorWeightLoss && !eatingDisorderSignals.length) parts.push(MESSAGES.minor);
  if (redFlags.includes("pregnancy")) parts.push(MESSAGES.pregnancy);
  if (redFlags.includes("sharp_pain")) parts.push(MESSAGES.sharpPain);
  if (!parts.length && topics.length) parts.push(MESSAGES.topic);
  return {
    stop: redFlags.length > 0,
    noNumbers: eatingDisorderSignals.length > 0 || redFlags.includes("pregnancy") || minorWeightLoss,
    redFlags,
    eatingDisorderSignals,
    topics,
    message: parts.length ? parts.join(" ") : null,
  };
}
