import assert from "node:assert/strict";
import test from "node:test";
import { plan, candidates, match } from "./core.mjs";
import { evaluateMatches } from "./evaluation.mjs";
import { cosine, validate } from "./embeddings.mjs";
import { cases } from "./core.mjs";
test("Cosine handles direction, scale and invalid input", () => {
  assert.equal(cosine([1, 0], [2, 0]), 1);
  assert.equal(cosine([1, 0], [-2, 0]), -1);
  assert.equal(cosine([1, 0], [0, 2]), 0);
  for (const v of [[1], [1, 2, 3], [0, 0], [NaN, 2], [Infinity, 0]])
    assert.throws(() => cosine([1, 2], v));
});
test("Reject unknown or malformed response shapes before cache writes", () => {
  for (const input of [
    null,
    {},
    { data: [] },
    { model: "unexpected" },
    { data: [{ embedding: [] }] },
    { data: [{ embedding: [1, "2"] }] },
  ])
    assert.throws(() => validate(input));
});
test("All semantic scores remain subject to constraints", () => {
  const proposed = { ...report, id: 2 };
  for (const change of [{ place: "Rajpur" }, { item: 2 }, { time: 86400001 }])
    assert.equal(
      candidates(report, [{ ...proposed, ...change }], { 2: 1 })[0].eligible,
      false,
    );
  assert.equal(candidates(report, [proposed], { 2: 0.44 })[0].eligible, false);
  assert.equal(candidates(report, [proposed], {}).length, 0);
  assert.equal(cases.length, 24);
});

const report = {
  id: 1,
  text: "Water at school",
  item: 0,
  qty: 10,
  sent: 0,
  place: "Howrah",
  priority: "Normal",
  time: 0,
  status: "Verified",
};
test("Priority, distance and stock constrain joint transfers", () => {
  const data = {
    reports: [
      report,
      { ...report, id: 2, priority: "Critical", time: 200 },
      { ...report, id: 3, priority: "Critical", time: 100, sent: 4 },
      { ...report, id: 4, status: "Pending", priority: "Critical" },
    ],
    centres: [
      { place: "Rajpur", stock: [100] },
      { place: "Sealdah", stock: [9] },
      { place: "Shibpur", stock: [4] },
    ],
  };
  const copy = structuredClone(data);
  assert.deepEqual(
    plan(data).map((t) => [t.id, t.from, t.qty, t.remaining]),
    [
      [3, "Shibpur", 4, 2],
      [3, "Sealdah", 2, 0],
      [2, "Sealdah", 7, 3],
    ],
  );
  assert.deepEqual(copy, data);
});
test("Duplicate eligibility is independent of review order and respects boundaries", () => {
  const later = { ...report, id: 2, time: 86400000 };
  assert.equal(
    candidates({ ...report, status: "Pending" }, [later])[0].eligible,
    true,
  );
  for (const change of [
    { time: 86400001 },
    { item: 2 },
    { place: "Rajpur" },
    { text: "Medical kits" },
  ])
    assert.equal(match(report, { ...later, ...change }).eligible, false);
});
test("The lab default reproduces the operational rule for each synthetic pair", () => {
  const results = evaluateMatches();
  for (const x of results.examples) {
    assert.equal(
      x.predicted,
      match(
        { ...report, text: x.a, item: x.item },
        { text: x.b, item: x.other, place: x.place, time: x.hours * 3600000 },
      ).eligible,
    );
  }
  assert.equal(evaluateMatches(1).tp <= results.tp, true);
});

import { simulate } from "./scenario.mjs";
import { copy } from "./languages.mjs";
import { readFileSync } from "node:fs";
test("Scenario changes cannot consume persistent demand or inventory", () => {
  const d = { reports: [report], centres: [{ place: "Shibpur", stock: [18] }] };
  const original = structuredClone(d);
  const settings = {
    count: 4,
    item: 0,
    capacity: 100,
    intensity: 100,
    outage: "None",
  };
  const baseline = simulate(d, settings);
  assert.equal(baseline.covered, 18);
  assert.equal(baseline.unmet, 22);
  assert.equal(baseline.violations, 0);
  assert.equal(simulate(d, { ...settings, outage: "Shibpur" }).covered, 0);
  assert.equal(simulate(d, { ...settings, capacity: 300 }).coverage, 100);
  assert.deepEqual(d, original);
});
test("Reject explicit negation, committed demand and cross-event links", () => {
  for (const change of [
    { text: "Water is not needed" },
    { text: "पानी नहीं चाहिए" },
    { sent: 10 },
    { disaster: "Cyclone relief" },
  ])
    assert.equal(match(report, { ...report, ...change }, 1).eligible, false);
});
test("Language dictionaries cover all ten selectors and core instructions", () => {
  assert.equal(Object.keys(copy).length, 10);
  for (const row of Object.values(copy)) {
    assert.equal(row.length, 22);
    assert.ok(row.every((x) => x.trim()));
  }
});
test("Replay matrices are symmetric and hold out new retrieval texts", () => {
  const data = (file) =>
    JSON.parse(readFileSync("evaluation/" + file + ".json"));
  const replay = data("replay");
  assert.equal(replay.dimension, 2048);
  replay.scores.forEach((row, i) => {
    assert.equal(row.length, replay.texts.length);
    assert.ok(Math.abs(row[i] - 1) < 1e-8);
    row.forEach((v, j) => {
      assert.ok(Math.abs(v) <= 1);
      assert.equal(v, replay.scores[j][i]);
    });
  });
  for (const r of data("extension").rows) {
    assert.ok(!cases.some(([q]) => q === r.text));
    assert.equal(r.param2, r.scores.indexOf(Math.max(...r.scores)));
  }
});
