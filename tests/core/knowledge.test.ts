import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f: string) => readFileSync(new URL(`../../knowledge/${f}`, import.meta.url), "utf8");

test("AC7: every rule threshold has a rationale in knowledge/", () => {
  const run = read("running-progression.md");
  for (const s of ["six easy", "10%", "fourth week", "80%", "30%", "48 hours", "70%", "50%"]) assert.ok(run.includes(s), s);
  const zones = read("heart-rate-zones.md");
  for (const s of ["50–60%", "60–70%", "70–80%", "80–90%", "90–100%"]) assert.ok(zones.includes(s), s);
  const body = read("listening-to-your-body.md");
  for (const s of ["1 to 3", "4 or more", "sharp pain", "doctor or physiotherapist"]) assert.ok(body.includes(s), s);
  const str = read("strength-for-runners.md");
  for (const s of ["8 to 12", "2.5 kg", "fourth week", "calf raises", "glute bridges", "hip abduction"]) assert.ok(str.includes(s), s);
});
