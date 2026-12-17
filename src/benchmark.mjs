import { writeFileSync } from "node:fs";
import {
  cases,
  goods,
  languageOf,
  score,
  plan,
  distance,
  places,
  match,
  offer,
} from "./core.mjs";
import { evaluateMatches } from "./evaluation.mjs";
import { semanticRequest } from "./semantic.mjs";
import { engine, cosine, ModelError, probeText } from "./embeddings.mjs";

const db = engine();
const round = (n) => +n.toFixed(4);
const rate = (a, b) => (b ? round(a / b) : null);
function stats(samples) {
  const sorted = samples.slice().sort((a, b) => a - b);
  return {
    n: sorted.length,
    medianMs: round(sorted[Math.ceil(sorted.length * 0.5) - 1]),
    p95Ms: round(sorted[Math.ceil(sorted.length * 0.95) - 1]),
  };
}
const fixtures = evaluateMatches().examples;
// All queries originate in Howrah. Three near-text distractors are ineligible.
const docs = [...new Set(cases.map((x) => x[1]))].map((text, i) => ({
  text,
  place: ["Howrah", "Shibpur", "Sealdah", "Burrabazar", "Alipore"][i],
  hours: 3,
  stock: 10,
}));
docs.push(
  { text: "Drinking water", place: "Rajpur", hours: 1, stock: 10 },
  { text: "Food packets", place: "Howrah", hours: 26, stock: 100 },
  { text: "Winter blankets", place: "Howrah", hours: 4, stock: 0 },
);
function measure(fn, iterations = 5) {
  const samples = [];
  let result;
  for (let i = 0; i < iterations; i++) {
    const t = performance.now();
    result = fn();
    samples.push(performance.now() - t);
  }
  return { result, latency: stats(samples) };
}
function retrieval(similar, constrained) {
  const samples = [];
  const rows = cases.map(([q, target, language = languageOf(q)]) => {
    const { latency, result } = measure(
      () =>
        docs
          .filter(
            (x) =>
              !constrained ||
              (distance("Howrah", x.place) <= 15 &&
                x.hours <= 24 &&
                x.stock > 0),
          )
          .map((x) => ({ text: x.text, value: similar(q, x.text) }))
          .filter((x) => x.value > 0)
          .sort((a, b) => b.value - a.value),
      10,
    );
    samples.push(latency.medianMs);
    return {
      q,
      target,
      language,
      first: result[0]?.text ?? null,
      rank: result.findIndex((x) => x.text === target) + 1,
    };
  });
  const accuracy = (arr) =>
    rate(arr.filter((x) => x.rank === 1).length, arr.length);
  return {
    accuracy: accuracy(rows),
    mrr: rate(
      rows.reduce((n, x) => n + (x.rank ? 1 / x.rank : 0), 0),
      rows.length,
    ),
    ranking: stats(samples),
    byLanguage: Object.fromEntries(
      [...new Set(rows.map((x) => x.language))].map((l) => [
        l,
        accuracy(rows.filter((x) => x.language === l)),
      ]),
    ),
    rows,
  };
}
function duplicates(similar, constrained) {
  const rows = fixtures.map((x) => {
    const sim = similar(x.a, x.b);
    const predicted = constrained
      ? match(
          { text: x.a, place: "Howrah", item: x.item, time: 0 },
          { text: x.b, place: x.place, item: x.other, time: x.hours * 3600000 },
          sim,
        ).eligible
      : sim >= 0.45;
    return { ...x, sim, predicted };
  });
  const tp = rows.filter((x) => x.predicted && x.expected).length;
  const fp = rows.filter((x) => x.predicted && !x.expected).length;
  const fn = rows.filter((x) => !x.predicted && x.expected).length;
  return {
    tp,
    fp,
    fn,
    precision: rate(tp, tp + fp),
    recall: rate(tp, tp + fn),
    f1: rate(2 * tp, 2 * tp + fp + fn),
    accuracy: rate(rows.length - fp - fn, rows.length),
    rows,
  };
}
function benchmark(similar, constrained = false) {
  return {
    retrieval: retrieval(similar, constrained),
    duplicates: duplicates(similar, constrained),
  };
}
// Hand labels for each English target, independent of candidate order.
const categories = new Map([
  ["Water for school", 0],
  ["Food at camp", 1],
  ["Medical kits at hospital", 2],
  ["Blankets at station", 3],
  ["Shelter for children", 4],
]);
const supplierCases = [
  ["Drinking water and food packets", "Shibpur"],
  ["पानी और दवा चाहिए", "Sealdah"],
  ["জল ও কম্বল দরকার", "Alipore"],
  ["Paani aur tent chahiye", "Kasba"],
  ["पाणी आणि अन्न हवे", "Shibpur"],
  ["குடிநீர் மற்றும் மருந்து தேவை", "Sealdah"],
  ["నీరు మరియు దుప్పట్లు కావాలి", "Alipore"],
];
async function workflow(model, action, examples) {
  const centres = [
    ["Shibpur", [10, 10, 0, 0, 0]],
    ["Sealdah", [10, 0, 10, 0, 0]],
    ["Alipore", [10, 0, 0, 10, 0]],
    ["Kasba", [10, 0, 0, 0, 10]],
    ["Howrah", [0, 10, 10, 10, 10]],
    ["Rajpur", [10, 10, 10, 10, 10]],
  ].map(([place, stock]) => ({ place, stock }));
  const rows = [];
  for (const [text, expected] of examples) {
    const report = {
      id: 1,
      place: "Howrah",
      text,
      item: 0,
      qty: 5,
      sent: 0,
      status: "Verified",
    };
    const { scores, ms } = await semanticRequest(
      model,
      { action, id: 1, text },
      { rev: 1, reports: [report], centres },
    );
    const ordered = Object.keys(scores).sort((a, b) => scores[b] - scores[a]);
    const names =
      action === "category" ? ordered.map((k) => goods[k]) : ordered;
    const eligible =
      action === "category"
        ? goods
        : centres
            .filter((s) => offer(report, s).reason === "Eligible")
            .map((s) => s.place);
    if (
      names.length !== eligible.length ||
      names.some((k) => !eligible.includes(k))
    )
      throw new ModelError("Candidate eligibility mismatch");
    rows.push({
      text,
      expected,
      first: names[0],
      rank: names.indexOf(expected) + 1,
      ms,
    });
  }
  return {
    accuracy: rate(rows.filter((r) => r.rank === 1).length, rows.length),
    latency: stats(rows.map((r) => r.ms)),
    rows,
  };
}
function scale(n) {
  const areas = Object.keys(places);
  const reports = Array.from({ length: n }, (_, i) => ({
    id: i,
    status: i % 11 === 0 ? "Pending" : "Verified",
    place: areas[(i * 7) % areas.length],
    priority: ["Normal", "High", "Critical"][i % 3],
    time: i * 60000,
    item: i % 5,
    sent: i % 4,
    qty: 10 + (i % 31),
  }));
  const centres = [
    "Shibpur",
    "Sealdah",
    "Alipore",
    "LakeTown",
    "Kasba",
    "Baranagar",
  ].map((place, i) => ({
    place,
    stock: Array.from({ length: 5 }, (_, j) =>
      Math.ceil(n * (0.2 + ((i + j) % 4) * 0.3)),
    ),
  }));
  const { result, latency } = measure(() => plan({ reports, centres }), 10);
  let violations = 0,
    units = 0;
  for (const t of result) {
    const r = reports[t.id],
      s = centres.find((x) => x.place === t.from);
    if (
      !s ||
      r.status !== "Verified" ||
      t.item !== r.item ||
      !Number.isInteger(t.qty) ||
      t.qty <= 0 ||
      t.qty > s.stock[r.item] ||
      t.qty > r.qty - r.sent ||
      distance(r.place, s.place) > 15 ||
      offer(r, s).reason !== "Eligible"
    )
      violations++;
    s.stock[r.item] -= t.qty;
    r.sent += t.qty;
    units += t.qty;
  }
  return {
    requests: n,
    centres: centres.length,
    transfers: result.length,
    units,
    violations,
    ...latency,
  };
}
const report = {
  generated: new Date().toISOString(),
  runtime: process.version,
  synthetic: true,
  documents: docs,
  methods: {
    keyword: benchmark((a, b) => score(a, b, false)),
    dictionary: benchmark((a, b) => score(a, b, true), true),
    param2: null,
    hybrid: null,
  },
  allocation: [100, 1000, 10000].map(scale),
  workflows: { category: null, suppliers: null },
  cloud: { status: "NOT EVALUATED" },
};
try {
  if (process.argv.includes("--offline")) throw new ModelError("Offline run");
  await db.embed(probeText, true);
  const texts = new Set([
    ...cases.map((c) => c[0]),
    ...docs.map((d) => d.text),
    ...fixtures.flatMap((x) => [x.a, x.b]),
  ]);
  const vectors = new Map();
  for (const text of texts) vectors.set(text, await db.embed(text));
  const similarity = (a, b) => cosine(vectors.get(a), vectors.get(b));
  report.methods.param2 = benchmark(similarity);
  report.methods.hybrid = benchmark(similarity, true);
  report.workflows.category = await workflow(
    db,
    "category",
    cases.map(([q, target]) => [q, goods[categories.get(target)]]),
  );
  report.workflows.suppliers = await workflow(db, "suppliers", supplierCases);
  report.cloud = {
    status: "validated",
    uniqueTexts: texts.size,
    network: stats(db.timings),
    ...db.status(),
  };
} catch (e) {
  if (!process.argv.includes("--offline")) process.exitCode = 1;
  if (db.timings.length) report.cloud.completedCalls = db.timings.length;
  report.cloud.reason =
    e instanceof ModelError ? e.message : "Benchmark failed";
} finally {
  db.close();
}
writeFileSync("benchmark-latest.json", JSON.stringify(report, null, 2));
console.log(report.cloud, report.allocation);
for (const [name, result] of Object.entries(report.workflows))
  console.log(name, result?.accuracy ?? "NOT EVALUATED");
for (const [name, m] of Object.entries(report.methods)) {
  if (!m) continue;
  const { rows, ...dup } = m.duplicates;
  console.log(
    name,
    m.retrieval.accuracy,
    m.retrieval.mrr,
    m.retrieval.ranking,
    dup,
  );
}
