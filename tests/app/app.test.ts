import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseImport } from "../../src/app/storage.ts";
import { demoProfile, demoLog } from "../../src/app/demo.ts";
import { todaySession } from "../../src/core/today.ts";
import { weekPlan } from "../../src/core/running.ts";
import { validateRequest } from "../../src/coach/validate.ts";
import { addDays } from "../../src/core/dates.ts";

test("AC7: the demo profile is valid and every screen's rules run on it for 8 weeks", () => {
  for (let d = 0; d < 56; d++) {
    const today = addDays("2027-01-04", d);
    const p = demoProfile(today);
    const log = demoLog(today);
    assert.equal(validateRequest({ question: "q", profile: p, log, today }).ok, true);
    assert.doesNotThrow(() => { todaySession(p, log, today); weekPlan(p, log, today); }, today);
  }
});

test("AC4: export/import round-trips; bad files are refused", () => {
  const today = "2027-01-11";
  const state = { profile: demoProfile(today), log: demoLog(today), checkIns: {}, demo: false };
  assert.deepEqual(parseImport(JSON.stringify(state)), state);
  for (const bad of ["not json", "{}", JSON.stringify({ log: [{ kind: "run", date: "x" }] }), JSON.stringify({ log: [], profile: { age: "old" } })]) {
    assert.equal(parseImport(bad), null, bad);
  }
});

// WCAG relative luminance contrast for the text/background pairs used in styles.css.
function lum(hex: string): number {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

test("AC6: text colours meet 4.5:1 contrast", () => {
  const css = readFileSync("src/app/styles.css", "utf8");
  const v = (name: string) => css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, "i"))![1];
  const pairs: [string, string][] = [["ink", "bg"], ["ink", "card"], ["muted", "card"], ["muted", "bg"], ["accent", "card"], ["accent-ink", "accent"], ["warn-ink", "warn-bg"], ["bg", "ink"]];
  for (const [fg, bg] of pairs) assert.ok(ratio(v(fg), v(bg)) >= 4.5, `${fg} on ${bg}: ${ratio(v(fg), v(bg)).toFixed(2)}`);
});
