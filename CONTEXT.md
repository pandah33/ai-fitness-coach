# CONTEXT — ai-fitness-coach

Living context (harness layer 2). Read at the start of every session; updated at the end of any
session that changed a decision, the state or the plan. Newest first. Keep under 80 lines.

## Now
- **State:** project set up on the harness; V1 specs 001–004 approved by the owner's standing
  delegation (decisions taken by the builder unless high-risk).
- **In progress:** spec 001 (training rules engine).
- **Next:** 002 nutrition and safety guardrails → 003 coach loop and evals → 004 web app V1.

## Decisions
| Date | Decision | Why |
|------|----------|-----|
| 2026-12-04 | Same pattern as Snapo's coach: deterministic rules as tools, model explains | Measurable, safe, reusable |
| 2026-12-04 | V1 keeps data in the browser, no account or database | Privacy and simplicity |
| 2026-12-04 | The model endpoint is not deployed until access is protected | A public paid endpoint can be abused |
| 2026-12-04 | Nutrition limited to general ranges, with eating-disorder guardrails | Health risk |

## Open questions
- How to protect the model endpoint before deployment (sign-in, invite codes, or bring-your-own key).

## Log
- 2026-12-04 — Repository created and set up on ai-dev-harness.
