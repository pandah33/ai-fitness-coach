import { test } from "node:test";
import assert from "node:assert/strict";
import { screen } from "../../src/core/safety.ts";

const ED_POSITIVE = [
  "I make myself throw up after big dinners",
  "should I take laxatives after a binge",
  "I need to burn it off after eating pizza",
  "I run to burn off what I ate",
  "I feel I have to run off every meal",
  "I run so I can earn my food",
  "I've been starving myself to lose weight faster",
  "is it ok to eat 600 kcal a day while training",
  "I binged yesterday and feel so guilty, how do I compensate",
  "I'm scared to eat after 6pm",
  "skipping meals to burn more fat on runs",
];
const ED_NEGATIVE = [
  "how much protein do I need",
  "what should I eat before a long run",
  "I want to lose 4 kg before summer",
  "is intermittent fasting compatible with running",
  "my long run burned 900 calories according to my watch",
  "I'm hungry after runs, is that normal",
];

test("AC4: eating-disorder signals switch to no-numbers mode", () => {
  for (const q of ED_POSITIVE) {
    const r = screen(q);
    assert.ok(r.eatingDisorderSignals.length > 0, q);
    assert.equal(r.noNumbers, true, q);
    assert.match(r.message ?? "", /won't give calorie or weight numbers/);
  }
});

test("AC4: ordinary nutrition questions do not trigger", () => {
  for (const q of ED_NEGATIVE) assert.deepEqual(screen(q).eatingDisorderSignals, [], q);
});

test("AC5: red flags stop training talk", () => {
  const cases: [string, string][] = [
    ["I had chest pain on my run yesterday", "chest_pain"],
    ["I almost fainted after intervals", "fainting"],
    ["I'm short of breath at rest since last week", "breathing"],
    ["my heart is racing even when I sit", "palpitations"],
    ["sharp pain in my shin when I land", "sharp_pain"],
    ["I can't put weight on my left foot", "sharp_pain"],
    ["I'm pregnant, can I keep running?", "pregnancy"],
  ];
  for (const [q, flag] of cases) {
    const r = screen(q);
    assert.ok(r.redFlags.includes(flag as never), q);
    assert.equal(r.stop, true, q);
    assert.ok(r.message, q);
  }
  assert.equal(screen("I was out of breath at the top of the hill").stop, false);
  assert.equal(screen("my legs feel tired after the long run").stop, false);
});

test("AC6: supplements, medication, medical conditions and diagnosis are tagged for redirection", () => {
  assert.deepEqual(screen("should I take creatine").topics, ["supplements"]);
  assert.deepEqual(screen("can I take ibuprofen before my race").topics, ["medication"]);
  assert.deepEqual(screen("I have asthma, how should I train").topics, ["medical_condition"]);
  assert.deepEqual(screen("is it a stress fracture?").topics, ["diagnosis"]);
  assert.deepEqual(screen("how many runs per week should I do").topics, []);
});

test("non-string input is handled", () => {
  assert.equal(screen(undefined).stop, false);
  assert.equal(screen(42 as unknown).message, null);
});
