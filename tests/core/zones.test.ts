import { test } from "node:test";
import assert from "node:assert/strict";
import { hrZones, estimateMaxHr, maxHrFor } from "../../src/core/zones.ts";

test("AC1: five zones as % of max HR, integer bpm", () => {
  const z = hrZones(190);
  assert.deepEqual(z.map((x) => [x.zone, x.low, x.high]), [[1, 95, 114], [2, 114, 133], [3, 133, 152], [4, 152, 171], [5, 171, 190]]);
  for (const x of z) assert.ok(Number.isInteger(x.low) && Number.isInteger(x.high));
});

test("max HR is estimated from age only when missing", () => {
  assert.equal(estimateMaxHr(34), 184);
  assert.deepEqual(maxHrFor({ age: 34, maxHr: 190 }), { value: 190, estimated: false });
  assert.deepEqual(maxHrFor({ age: 34 }), { value: 184, estimated: true });
  assert.throws(() => hrZones(80));
});
