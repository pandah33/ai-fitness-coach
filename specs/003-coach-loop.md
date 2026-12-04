
### Judge round 1 (opus) → fixes
- Number guard rewritten (`src/coach/guard.ts`): whole numbers with separators ("2,259", "1 500"), units matched to the tool field they come from, spelled-out amounts reported, small numbers free only as "zone N" or "N/10", question numbers never trusted. Percentages and g/kg values may come from the retrieved notes.
- Pain written in the question becomes a check-in pain level for the tools (no intensity). New decision case and behaviour case.
- One fallback per tool (today, week, zones, nutrition, strength). The answer is screened for supplement or medication advice.
- Decision evals regenerated (44 cases, every case checked for a fallback) and a unit test fails when the committed file drifts from the rules.
- Request validation whitelists fields, caps strings, exercises and sets, requires integer day counts. Token check is constant-time; body capped at 200 KB; best-effort 20 requests per hour per token.
- Default turn cap (5) is tested. 75 tests.
