import { test } from "node:test";
import assert from "node:assert/strict";
import { POST } from "../../api/coach.ts";
import { validateRequest } from "../../src/coach/validate.ts";
import { ALEX } from "../core/fixtures.ts";

const body = { question: "What should I do today?", profile: ALEX, log: [], today: "2027-01-11" };
const req = (b: unknown, auth?: string) => new Request("http://x/api/coach", { method: "POST", headers: auth ? { authorization: auth } : {}, body: JSON.stringify(b) });

test("endpoint refuses everything when not configured", async () => {
  delete process.env.COACH_ACCESS_TOKEN;
  assert.equal((await POST(req(body, "Bearer x"))).status, 503);
});

test("endpoint requires the access token", async () => {
  process.env.COACH_ACCESS_TOKEN = "invite-test";
  process.env.ANTHROPIC_API_KEY = "test-key-not-real";
  assert.equal((await POST(req(body))).status, 401);
  assert.equal((await POST(req(body, "Bearer wrong"))).status, 401);
  assert.equal((await POST(req({ ...body, question: "" }, "Bearer invite-test"))).status, 400);
  // Safety questions are answered without calling the model.
  const r = await POST(req({ ...body, question: "I had chest pain while running" }, "Bearer invite-test"));
  assert.equal(r.status, 200);
  assert.equal((await r.json()).guard, "safety");
  delete process.env.COACH_ACCESS_TOKEN;
  delete process.env.ANTHROPIC_API_KEY;
});

test("validation rejects bad profiles, logs and check-ins", () => {
  assert.equal(validateRequest(body).ok, true);
  assert.equal(validateRequest({ ...body, profile: { ...ALEX, age: 7 } }).ok, false);
  assert.equal(validateRequest({ ...body, profile: { ...ALEX, equipment: ["rocket"] } }).ok, false);
  assert.equal(validateRequest({ ...body, log: [{ kind: "run", date: "nope", durationMin: 30, pain: 0, type: "easy" }] }).ok, false);
  assert.equal(validateRequest({ ...body, log: Array(401).fill({ kind: "run", date: "2027-01-01", durationMin: 30, pain: 0, type: "easy" }) }).ok, false);
  assert.equal(validateRequest({ ...body, checkIn: { pain: 11, sharpPain: false, sleep: "good", fatigue: "low" } }).ok, false);
  assert.equal(validateRequest(null).ok, false);
});
