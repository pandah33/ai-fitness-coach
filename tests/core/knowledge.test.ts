import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { RULES } from "../../src/core/running.ts";
import { STRENGTH_RULES } from "../../src/core/strength.ts";

const read = (f: string) => readFileSync(new URL(`../../knowledge/${f}`, import.meta.url), "utf8");
const pct = (x: number) => `${Math.round(x * 100)}%`;

test("AC7: the knowledge notes state the thresholds the code uses", () => {
  const run = read("running-progression.md");
  for (const s of [
    "six easy", `${RULES.returnWindowDays} days`, `${RULES.returnStartMinutesPerRun} minutes`, `${RULES.baseWeeksBeforeBuild} weeks`,
    pct(RULES.maxWeeklyIncrease), "fourth week", pct(RULES.cutbackFactor), pct(RULES.longRunMaxShare), pct(RULES.minEasyShare),
    `${RULES.qualitySpacingHours} hours`, `${RULES.qualityMaxMinutes} minutes`, `${RULES.minRunMinutes} minutes`, `${RULES.taperDays} days`, pct(RULES.taperFirstWeek), pct(RULES.taperFinalWeek),
  ]) assert.ok(run.includes(s), `running-progression.md is missing "${s}"`);
  assert.equal(RULES.returnRunsNeeded, 6);
  assert.equal(RULES.cutbackEvery, 4);
  const zones = read("heart-rate-zones.md");
  for (const s of ["50–60%", "60–70%", "70–80%", "80–90%", "90–100%"]) assert.ok(zones.includes(s), s);
  const body = read("listening-to-your-body.md");
  for (const s of ["1 to 3", "4 or more", "sharp pain", "doctor or physiotherapist", "60%", "20 minutes", "recovery run"]) assert.ok(body.includes(s), s);
  const str = read("strength-for-runners.md");
  for (const s of [`${STRENGTH_RULES.repLow} to ${STRENGTH_RULES.repHigh}`, `${STRENGTH_RULES.loadStepKg} kg`, `${STRENGTH_RULES.sets} sets`, pct(STRENGTH_RULES.deloadSetFactor), "fourth week", "calf raises", "glute bridges", "hip abduction", "3 reps short"]) assert.ok(str.includes(s), s);
});
