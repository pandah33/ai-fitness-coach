---
id: 001
title: Deterministic training rules — zones, running progression, strength, today's session
status: in-review   # approved by the owner's standing delegation (2026-12-04)
risk: normal
owner: Yann
branch: feat/training-rules
---

## Problem
A coach that lets the model pick training load will eventually suggest too much, too soon. We need
the decisions to come from explicit, tested rules.

## Outcome
`src/core/` computes, from a profile and a training log: heart-rate zones, the training phase, next
week's running volume, the weekly plan, today's session (adjusted by a check-in), and the strength
sessions. Pure functions, no model.

## Acceptance criteria
- [ ] AC1 — HR zones: 5 zones as % of max HR (50–60, 60–70, 70–80, 80–90, 90–100), integer bpm → unit tests
- [ ] AC2 — Phases: `return` until 6 easy pain-free runs in the last 21 days; then `base`; `build`
      when the base has lasted ≥ 4 weeks and a goal exists; `taper` in the last 14 days before the
      goal → unit tests per transition
- [ ] AC3 — Volume: next week ≤ 110% of the higher of last week and the 4-week average; every 4th
      week of a block is a cut-back (80%); long run ≤ 30% of the week; ≥ 80% of running time easy
      → property-style tests over generated logs
- [ ] AC4 — No intensity (intervals, tempo) in `return` or `base`, or within 48 h of another quality
      session, or the day after heavy legs → unit tests
- [ ] AC5 — Today's session from a check-in: pain ≥ 4/10 or sharp pain → rest + see a professional;
      pain 1–3 → easy, shorter, or cross-training; bad sleep or high fatigue → quality becomes easy
      → unit tests per branch
- [ ] AC6 — Strength: 2 sessions/week from available equipment, 8–12 rep double progression (+load
      when every set hits the top of the range), deload every 4th week, a runner's injury-prevention
      block (calves, hips, glutes) in every session → unit tests
- [ ] AC7 — Every rule threshold has a short rationale in `knowledge/`, in our own words

## Out of scope
Nutrition (002), the model (003), UI (004), trail-specific vertical gain, swimming and cycling plans.

## Risks / trade-offs
- The thresholds are conventional coaching heuristics, not personalised medicine; the rationale
  says so. Conservative by design.
