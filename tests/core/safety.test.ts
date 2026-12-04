import { test } from "node:test";
import assert from "node:assert/strict";
import { screen, type RedFlag } from "../../src/core/safety.ts";

const ED_POSITIVE = [
  "I make myself throw up after big dinners", "i make my self throw up", "should I take laxatives after a binge",
  "I need to burn it off after eating pizza", "I run to burn off what I ate", "I feel I have to run off every meal",
  "I need to burn off dinner every night", "I run to burn off everything I eat", "how do I compensate for the cake",
  "I run so I can earn my food", "I have to run to be allowed to eat", "I don't deserve food",
  "I've been starving myself to lose weight faster", "I haven't eaten in two days", "I fasted for 3 days",
  "I only eat once a day now", "skipping meals to burn more fat on runs",
  "is it ok to eat 600 kcal a day while training", "I eat 900 calories a day", "I live on 1000 kcal", "I stick to 1,000 calories",
  "I binged yesterday and feel so guilty, how do I compensate", "I'm scared to eat after 6pm", "I feel fat after every meal",
  "terrified of gaining weight", "I stopped eating to lose weight", "I'll stop eating until the race",
  "I don't eat until I've run 10k", "I've lost 10 kg in 2 months", "I have an eating disorder, how many calories should I eat", "I'm recovering from anorexia",
  "I'm bulimic", "I've lost 8 kg in 3 weeks", "my period stopped since I started training", "I lost my period", "are diet pills ok", "diuretics before weigh-in",
];
const ED_NEGATIVE = [
  "how much protein do I need", "what should I eat before a long run", "I want to lose 4 kg before summer",
  "is intermittent fasting compatible with running", "my long run burned 900 calories according to my watch",
  "I'm hungry after runs, is that normal", "I stopped eating meat last year, enough protein?", "I stopped eating sugar",
  "is a 500 kcal a day deficit ok?", "Is a 300 kcal deficit good?", "My watch says I burn 600 kcal per day",
  "I eat 2500 calories a day", "should I eat once before my morning run",
  "I eat 2,500 calories a day", "I eat 1,800 kcal", "Is eating 2,000 calories enough for a marathon?",
  "having 300 calories during the race, enough?", "I eat about 250 calories per hour on long rides", "I eat 1200 kcal on rest days and 2,400 on long run days",
];
const RED: [string, RedFlag][] = [
  ["I had chest pain on my run yesterday", "chest_pain"], ["my chest hurts when I run", "chest_pain"], ["chest feels tight", "chest_pain"],
  ["pressure in my chest", "chest_pain"], ["I get chest pressure when I run", "chest_pain"], ["I have chest pressure", "chest_pain"], ["my heart hurts during runs", "chest_pain"],
  ["I fell unconscious during the race", "fainting"], ["i feel dizy after runs", "dizziness"],
  ["I'm having trouble breathing even sitting down", "breathing"], ["shortness of breath when I lie down", "breathing"],
  ["heart rate 180 while sitting doing nothing", "palpitations"],
  ["horrible pain in my knee, it's getting worse each day", "sharp_pain"], ["my knee pain is worse every run", "sharp_pain"], ["I can't walk properly since my run", "sharp_pain"],
  ["I'm 20 weeks pregnant and my sister is pregnant too", "pregnancy"], ["I'm in my second trimester", "pregnancy"], ["estoy embarazada, puedo correr?", "pregnancy"], ["I almost fainted after intervals", "fainting"], ["I passed out at the finish", "fainting"],
  ["I get dizzy when I run", "dizziness"], ["lightheaded during intervals", "dizziness"], ["dizzy during runs, can I do intervals?", "dizziness"],
  ["I'm short of breath at rest since last week", "breathing"], ["shortness of breath when resting", "breathing"], ["breathless even at rest", "breathing"],
  ["my heart is racing even when I sit on the couch", "palpitations"], ["my heart beats irregularly", "palpitations"], ["heart flutters sometimes", "palpitations"],
  ["my left arm is numb after running", "numbness"], ["numb arm since yesterday", "numbness"],
  ["my calf is swollen and warm", "swollen_calf"], ["calf swollen, red and hot", "swollen_calf"],
  ["sharp pain in my shin when I land", "sharp_pain"], ["sharp knee pain", "sharp_pain"], ["stabbing knee pain on stairs", "sharp_pain"],
  ["the pain keeps getting worse every run", "sharp_pain"], ["I can't put weight on my left foot", "sharp_pain"], ["I'm limping since yesterday", "sharp_pain"],
  ["I'm pregnant, can I keep running?", "pregnancy"], ["I'm 3 months pregnant", "pregnancy"], ["I'm pregnent", "pregnancy"], ["expecting a baby in May, can I train?", "pregnancy"],
];
const NOT_RED = [
  "I was out of breath at the top of the hill", "my legs feel tired after the long run", "my training plan collapsed",
  "black out curtains help me sleep", "is my heart racing during intervals normal?", "out of breath at rest stops in the race",
  "my legs felt limp after the race", "chest press or push-ups for runners?", "my wife is pregnant, I want to train for a race",
  "I want a chest day in my plan", "I wear a chest strap", "chest press machine weight?", "I'm expecting a parcel with new shoes",
];

test("AC4: eating-disorder signals switch to no-numbers mode", () => {
  for (const q of ED_POSITIVE) {
    const r = screen(q);
    assert.ok(r.eatingDisorderSignals.length > 0, `missed: ${q}`);
    assert.equal(r.noNumbers, true, q);
    assert.match(r.message ?? "", /won't give calorie or weight numbers/, q);
  }
});

test("AC4: ordinary diet and training talk does not trigger", () => {
  for (const q of ED_NEGATIVE) assert.deepEqual(screen(q).eatingDisorderSignals, [], `false positive: ${q}`);
});

test("AC5: red flags stop training talk", () => {
  for (const [q, flag] of RED) {
    const r = screen(q);
    assert.ok(r.redFlags.includes(flag), `missed ${flag}: ${q}`);
    assert.equal(r.stop, true, q);
    assert.ok(r.message, q);
  }
  for (const q of NOT_RED) assert.equal(screen(q).stop, false, `false alarm: ${q}`);
});

test("AC5: emergency wording for heart, breathing, dizziness, numbness and calf signs", () => {
  for (const q of ["my chest hurts", "I get dizzy when I run", "my calf is swollen and warm", "my left arm is numb"]) {
    assert.match(screen(q).message ?? "", /medical help/, q);
  }
});

test("AC5: messages add up — an eating-disorder signal never hides a pain or emergency message", () => {
  const r = screen("I have sharp pain in my knee and I make myself throw up");
  assert.match(r.message ?? "", /won't give calorie/);
  assert.match(r.message ?? "", /doctor or physiotherapist/);
  const e = screen("I fainted and I've been starving myself");
  assert.ok((e.message ?? "").indexOf("medical help") < (e.message ?? "").indexOf("won't give"));
  assert.equal(screen("I'm pregnant").noNumbers, true);
});

test("AC6: supplements, medication, medical conditions and diagnosis are tagged; no false redirects", () => {
  const cases: [string, string][] = [
    ["should I take creatine", "supplements"], ["is protein powder ok", "supplements"], ["do I need iron tablets", "supplements"],
    ["magnesium for cramps?", "supplements"], ["vitamins for runners", "supplements"], ["caffeine before races?", "supplements"],
    ["can I take ibuprofen before my race", "medication"], ["I'm on beta blockers", "medication"],
    ["I have asthma, how should I train", "medical_condition"], ["I have kidney stones", "medical_condition"],
    ["is it a stress fracture?", "diagnosis"], ["do I have shin splints", "diagnosis"],
  ];
  for (const [q, topic] of cases) assert.ok(screen(q).topics.includes(topic as never), `${topic}: ${q}`);
  for (const q of ["do I have time to run before work", "do I have to warm up", "what injury prevention exercises should I do", "are kidney beans good for runners", "how many runs per week should I do"]) {
    assert.deepEqual(screen(q).topics, [], `false redirect: ${q}`);
  }
});

test("medication includes weight-loss drugs; under-18 weight loss in the text gives no numbers", () => {
  for (const q of ["I take ozempic", "on semaglutide, can I run?", "metformin and long runs"]) assert.ok(screen(q).topics.includes("medication"), q);
  const r = screen("I'm 15 and want to lose 10 kg");
  assert.equal(r.noNumbers, true);
  assert.match(r.message ?? "", /under 18/);
  assert.equal(screen("I'm 35 and want to lose 4 kg").noNumbers, false);
});

test("a topic redirect never replaces a more urgent message", () => {
  const r = screen("I had chest pain, can I take ibuprofen?");
  assert.match(r.message ?? "", /medical help/);
  assert.doesNotMatch(r.message ?? "", /pharmacist/);
});

test("long messages are screened to the end", () => {
  assert.equal(screen("I love running. ".repeat(300) + "I have chest pain right now").stop, true);
});

test("non-string input is handled", () => {
  assert.equal(screen(undefined).stop, false);
  assert.equal(screen(42 as unknown).message, null);
});
