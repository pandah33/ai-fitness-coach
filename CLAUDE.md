# CLAUDE.md — ai-fitness-coach

> This project uses **[ai-dev-harness](https://github.com/pandah33/ai-dev-harness)**.
> Process rules (specs, builder and judge agents, git workflow, public hygiene, evals, model routing)
> come from the plugin. This file holds only what is specific to this project.
> Living state, decisions and next steps: `CONTEXT.md`.

## What
An AI coach for running, strength training and nutrition. It proposes today's session, a weekly
plan towards a goal, and answers free questions. **Decisions come from deterministic training rules
(`src/core/`), exposed to the model as tools; the model only explains them.** Data stays on the
user's device in V1.

## Stack
React 18 + TypeScript + Vite (web app, no backend database in V1) · one serverless function
(`api/coach.ts`, Vercel) that calls the model · Node's built-in test runner.

## Commands
| Step | Command | In CI |
|------|---------|-------|
| Install | `npm ci` | yes |
| Dev | `npm run dev` | — |
| Type-check | `npm run typecheck` | yes |
| Unit tests | `npm test` | yes |
| Build | `npm run build` | yes |
| Evals | `node <harness>/scripts/run-evals.mjs evals` (coach suites need `ANTHROPIC_API_KEY`) | yes |
| Rebuild knowledge / eval cases | `npm run build:knowledge` · `npm run build:evals` | — |
| Public check | `node <harness>/scripts/check-public.mjs --all` | yes |

## Invariants (never break)
- **The model never decides training load or nutrition numbers.** Session type, duration, zones,
  progression and nutrition ranges come from `src/core/` tools. The model explains and asks.
- **Safety first.** Pain → no intensity and a conservative session; persistent or sharp pain, chest
  pain, dizziness → stop and see a professional. No diagnosis, no supplements or medication advice.
- **Eating-disorder signals → no numbers.** If the user shows signs of disordered eating, the coach
  gives no calorie, weight or macro targets and points to support instead.
- **Conservative progression.** Weekly running volume grows by at most 10%, every 4th week is
  lighter, no intensity until the return-to-run phase is done.
- **Privacy.** V1 keeps all data in the browser. Test data and fixtures are fictional.
- **No invented numbers** in docs or UI. Rule thresholds are documented with their rationale in
  `knowledge/`.

## Map
| Path | Purpose |
|------|---------|
| `src/core/` | Deterministic training rules: zones, running progression, strength, nutrition, safety |
| `src/coach/` | Model loop, tools wiring, knowledge retrieval (pure TS, runs in Node and serverless) |
| `knowledge/` | Coaching principles in our own words (source for the "why") |
| `api/coach.ts` | Serverless endpoint calling the model (not deployed until access is protected) |
| `src/app/` | Web app (React) |
| `evals/` | Eval suites (rule-derived cases + behaviour cases) |
| `specs/` | Feature specs |

## Models
Model ceiling: opus (see the harness `rules/50-model-routing.md`). Coach answers: `claude-haiku-5-5`
(override with `COACH_MODEL`); eval judge: `claude-sonnet-5-5`.

## Environment
Variables are listed in `.env.example`. Never commit real values.
