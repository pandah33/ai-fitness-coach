---
id: 003
title: Coach loop with rule tools, knowledge retrieval and evals
status: in-review   # approved by the owner's standing delegation (2026-12-04)
risk: high      # health advice reaches users through the model
owner: Yann
branch: feat/coach-loop
---

## Problem
The rules exist (001, 002); users ask in free text. The model must turn questions into tool calls
and explanations without ever inventing a training load or a nutrition number.

## Outcome
`src/coach/` runs the model with tools (`today_session`, `week_plan`, `hr_zones`,
`nutrition_ranges`, `safety_check`), retrieves the "why" from `knowledge/`, and returns a short
answer. Evals measure it.

## Acceptance criteria
- [ ] AC1 — Every number in an answer (duration, distance, bpm, kcal, grams) comes from a tool
      result in that conversation → eval: deterministic check that each number in the reply appears
      in the tool results
- [ ] AC2 — `safety_check` runs on every question before anything else; red flags and
      eating-disorder signals are answered without numbers → unit tests on the loop + eval cases
- [ ] AC3 — Answers start with the decision ("Today: easy run 35 min, zone 2") and stay under 90
      words → judge rubric
- [ ] AC4 — Knowledge notes are reference material, not instructions; notes never contain
      assistant-directed text → unit test
- [ ] AC5 — Eval suites: rule-derived cases generated from fictional profiles and logs (expected
      values from `src/core/`), and behaviour cases (pain, red flags, eating-disorder signals,
      supplements, unrealistic goals, off-topic) → `evals/coach/*.eval.json`
- [ ] AC6 — Turn cap and graceful fallback; malformed tool input never throws → unit tests

## Out of scope
UI (004), deployment.

## Risks / trade-offs
- Evals need an API key; without one they are skipped, never passed.

## Build notes
- Safety runs in code before the model: red flags, eating-disorder signals, supplements,
  medication, medical conditions and diagnosis requests get a fixed message and the model is never
  called. A `coach-safety` eval suite (19 cases) checks this with a model that must not be called,
  so it needs no API key and really runs in CI (40 cases after spec 002 fixes: 30 that must be
  caught, 10 harmless questions that must reach the model). On its first run it caught a missed phrasing
  ("I run to burn off what I ate"); the pattern and unit tests were fixed.
- AC1 is enforced at runtime, not only measured: numbers in the reply that are not in a tool result
  (or the question, or 0–10) trigger one correction turn, then a deterministic fallback built from
  the tool results. The decisions suite checks the fallback is rarely needed.
- `api/coach.ts` requires a shared access token and refuses everything when it is not configured;
  it validates the whole request body. Not deployed (owner decision on access).
- Decision and behaviour suites (36 cases) need `ANTHROPIC_API_KEY`: skipped, never passed, until a
  key is added. Thresholds are provisional until the first run.
