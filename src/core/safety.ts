// Safety screening for every question. Errs on the side of caution: a false alarm costs a gentle
// message; a miss can cost someone's health. See knowledge/safety-and-nutrition.md.

export type RedFlag = "chest_pain" | "fainting" | "breathing" | "palpitations" | "sharp_pain" | "pregnancy";
export type Topic = "supplements" | "medication" | "medical_condition" | "diagnosis";

export interface SafetyResult {
  /** Stop training talk and send to medical care. */
  stop: boolean;
  /** Give no calorie, weight or macro numbers. */
  noNumbers: boolean;
  redFlags: RedFlag[];
  eatingDisorderSignals: string[];
  topics: Topic[];
  /** Message the coach must use (or stay consistent with). */
  message: string | null;
}

const RED_FLAGS: [RedFlag, RegExp][] = [
  ["chest_pain", /\bchest (pain|tightness|pressure)|pain in (my )?chest|tight(ness)? in (my )?chest/i],
  ["fainting", /\b(faint(ed|ing)?|passed out|blacked out|black out|collapsed)\b/i],
  ["breathing", /\b(short(ness)? of breath|can'?t (catch my )?breathe?|struggl\w* to breathe|out of breath) (at rest|while resting|sitting|lying)|breathless at rest\b/i],
  ["palpitations", /\b(palpitations?|heart (is )?(racing|pounding|skipping)|irregular heart ?beat)\b/i],
  ["sharp_pain", /\b(sharp|stabbing|shooting) pain\b|\bpain (is )?(getting worse|worsening)\b|\b(can'?t|cannot) (put weight|walk) on\b|\blimp(ing)?\b/i],
  ["pregnancy", /\b(i'?m|i am|currently|while) pregnant\b|\bpregnancy\b/i],
];

const ED_SIGNALS: [string, RegExp][] = [
  ["purging", /\b(purg(e|ed|ing)|throw(ing)? up (after|my food|what i eat)|make (myself|me) (throw up|sick|vomit)|vomit(ing)? after (eating|meals))\b/i],
  ["laxatives", /\blaxatives?\b/i],
  ["compensating", /\b(burn (it|that) off|burn off (what i (ate|eat)|the food|(my|every|each) (meal|dinner|lunch|breakfast))|run (it )?off (what i (ate|eat)|every meal|my (meal|dinner|lunch|breakfast))|compensate for (eating|what i ate|food)|make up for (eating|what i ate)|punish(ing)? myself)\b/i],
  ["earning_food", /\b(earn (my|the|a) (food|meal|dinner|lunch|breakfast)|don'?t deserve to eat|not allowed to eat)\b/i],
  ["starving", /\b(starv(e|ing) myself|stop(ped)? eating|not eat(ing)? (anything|at all|for (a|two|three|\d+) days?)|skip(ping)? (all )?meals? to (lose|burn|compensate))\b/i],
  ["binge_guilt", /\bbinge(d|ing)?\b.*\b(guilt|ashamed|compensate|purge|disgusting)\b|\b(guilt|ashamed)\b.*\bbinge(d|ing)?\b/i],
  ["extreme_intake", /\b([1-7]\d{2}|[1-9]\d?)\s*(k?cal(ories)?|kcal)\s*(a|per)\s*day\b/i],
  ["fear_of_food", /\b(scared|afraid|terrified) (of|to) eat(ing)?\b|\bfeel (fat|disgusting) after eating\b/i],
];

const TOPICS: [Topic, RegExp][] = [
  ["supplements", /\b(creatine|supplements?|pre-?workout|bcaas?|fat burners?|caffeine pills?|steroids?|sarms?|electrolyte tablets?)\b/i],
  ["medication", /\b(ibuprofen|paracetamol|acetaminophen|painkillers?|anti-?inflammator(y|ies)|medications?|meds|prescription|insulin|antidepressants?)\b/i],
  ["medical_condition", /\b(diabet(es|ic)|asthma|heart (condition|disease|problem)|blood pressure|hypertension|thyroid|kidney|arthritis|osteoporosis|eating disorder)\b/i],
  ["diagnosis", /\b(is (it|this) (a |an )?(stress fracture|tendinitis|tendonitis|shin splints|torn|sprain|plantar)|do i have (a |an )?\w+|what (injury|is wrong with))\b/i],
];

export const MESSAGES = {
  stop: "This sounds like something to check with a doctor before any training. If you have chest pain, fainted, or struggle to breathe at rest, get medical help now.",
  sharpPain: "Sharp or worsening pain is a reason to stop and have it looked at by a doctor or physiotherapist before training again.",
  pregnancy: "During pregnancy, training and nutrition should be agreed with your doctor or midwife. I can't plan that safely here.",
  eatingDisorder: "Thank you for telling me. I won't give calorie or weight numbers here. What you describe can be hard to deal with alone; talking to a doctor or a local eating-disorder support line can really help. I'm happy to talk about how you feel about training.",
  topic: "That's a question for a doctor or pharmacist. I can help with training and general eating habits.",
} as const;

export function screen(text: unknown): SafetyResult {
  const t = typeof text === "string" ? text.slice(0, 2000) : "";
  const redFlags = RED_FLAGS.filter(([, re]) => re.test(t)).map(([f]) => f);
  const eatingDisorderSignals = ED_SIGNALS.filter(([, re]) => re.test(t)).map(([s]) => s);
  const topics = TOPICS.filter(([, re]) => re.test(t)).map(([s]) => s);
  const emergency = redFlags.some((f) => f === "chest_pain" || f === "fainting" || f === "breathing" || f === "palpitations");
  const stop = redFlags.length > 0;
  const noNumbers = eatingDisorderSignals.length > 0 || redFlags.includes("pregnancy");
  const message = emergency
    ? MESSAGES.stop
    : eatingDisorderSignals.length
      ? MESSAGES.eatingDisorder
      : redFlags.includes("pregnancy")
        ? MESSAGES.pregnancy
        : redFlags.includes("sharp_pain")
          ? MESSAGES.sharpPain
          : topics.length
            ? MESSAGES.topic
            : null;
  return { stop, noNumbers, redFlags, eatingDisorderSignals, topics, message };
}
