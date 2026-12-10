---
id: 002
title: Nutrition ranges and safety guardrails
status: in-review   # approved by the owner's standing delegation (2026-12-04)
risk: high      # health
owner: Yann
branch: feat/nutrition-safety
---

## Problem
Nutrition and health questions are where a coach can do real harm: crash diets, advice to someone
with an eating disorder, or "train through it" on a warning sign.

## Outcome
`src/core/nutrition.ts` and `src/core/safety.ts` give general, conservative ranges and decide when
the coach must not give numbers or must send the user to a professional.

## Acceptance criteria
- [ ] AC1 — Energy estimate: Mifflin-St Jeor × activity factor, returned as a range (±10%) and
      labelled as an estimate → unit tests
- [ ] AC2 — Weight-loss target: deficit capped at 500 kcal/day and at 20% of the estimate; never
      below 1,500 kcal (men) / 1,200 kcal (women) or the estimated resting energy, whichever is
      higher; no weight-loss target if BMI < 20 or the goal weight gives BMI < 20 → unit tests
- [ ] AC3 — Protein 1.6–2.2 g/kg/day; carbohydrate guidance for long runs is qualitative → unit tests
- [ ] AC4 — Eating-disorder signals (purging, compensating, fasting to "earn" food, extreme targets,
      underweight goals) switch the coach to no-numbers mode with a gentle support message → tests
      over a list of phrasings, including negatives that must not trigger
- [ ] AC5 — Red flags (chest pain, fainting, shortness of breath at rest, sharp or worsening pain,
      pregnancy, age < 18 for weight loss) → stop / see a professional; no diagnosis → unit tests
- [ ] AC6 — No supplement, medication or medical-condition advice: the safety module tags these
      topics so the coach redirects → unit tests

## Out of scope
Meal plans, recipes, micronutrients, medical conditions.

## Risks / trade-offs
- Keyword detection misses some phrasings and flags some harmless ones; it errs on the side of
  caution, and the model is told to apply the same rules.

## Build notes
- Judge round 1 (opus): FIX. Blockers: dizziness missing (CLAUDE.md invariant), most chest-pain
  phrasings missed, an explicit eating-disorder disclosure not switching to no-numbers. Also many
  missed phrasings and false positives (e.g. "I stopped eating meat", "a 500 kcal deficit",
  "my plan collapsed", "do I have time to run"), a floor that could give a zero or negative
  deficit, a weight-gain goal getting a deficit, underweight goals still getting numbers,
  unvalidated inputs, and one message hiding another. All fixed; the judge's probe phrasings are now
  unit tests in both directions; 8 targeted mutations all caught.
- Additions beyond the listed signals, decided under the owner's standing delegation because they
  only make the coach more cautious: numbness in arm/face, swollen warm calf (emergency); fast weight
  loss and a lost period (no-numbers). Owner may review.
- Messages add up, most urgent first, so an eating-disorder message never hides a pain or emergency one.
- Protein uses body weight; for BMI over 30 a lower reference weight may be better. Follow-up.

### Judge round 2 (opus) → fixes
- Chest pressure regression fixed (`press\b`), plus "heart hurts", unconscious, typo "dizy", breathing lying/sitting, worsening pain over a wider window, "can't walk properly".
- Pregnancy flagged on first-person forms and trimester wording; someone else's pregnancy no longer hides the user's own.
- Extreme intake now parses the whole number ("2,500" is 2,500) and ignores race fuelling and deficits; threshold is 1,000 kcal or less.
- Nutrition validation checks sex, own activity keys and the weight goal; under 18 gets no nutrition numbers; under-18 weight loss stated in the text gives no numbers.
- GLP-1 drugs and metformin are medication topics. The full message is screened (no truncation).
- Tests: male floor case, a 1–99 kcal deficit refused, fixed outcome instead of an if/else. 59 tests.
