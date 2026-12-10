import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decisionSuite, serialize, DECISIONS_FILE } from "../../scripts/build-evals.ts";

test("committed decision evals match the current rules (run npm run build:evals if this fails)", () => {
  assert.equal(readFileSync(DECISIONS_FILE, "utf8"), serialize(decisionSuite()));
});
