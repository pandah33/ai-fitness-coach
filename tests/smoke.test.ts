import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("project is set up on the harness", () => {
  assert.match(readFileSync(new URL("../CLAUDE.md", import.meta.url), "utf8"), /ai-dev-harness/);
});
