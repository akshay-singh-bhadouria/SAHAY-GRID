import { engine, probeText, cosine, ModelError } from "./embeddings.mjs";
import { semanticRequest } from "./semantic.mjs";
import assert from "node:assert/strict";
let model = engine();
try {
  const v = await model.embed(probeText, true);
  const metadata = model.status();
  model.close();
  model = engine();
  const cached = model.cached(probeText);
  assert.ok(cached && Math.abs(cosine(v, cached) - 1) < 1e-9);
  const report = {
    id: 1,
    item: 0,
    status: "Verified",
    place: "Howrah",
    text: "Water for school",
    qty: 5,
    sent: 0,
  };
  const sample = {
    rev: 1,
    reports: [
      report,
      { ...report, id: 2, status: "Pending", text: "পানি দরকার স্কুলে" },
    ],
    centres: [
      { place: "Shibpur", stock: [10, 0, 0, 0, 0] },
      { place: "Rajpur", stock: [10, 0, 0, 0, 0] },
    ],
  };
  for (const [action, n] of [
    ["search", 2],
    ["duplicates", 1],
    ["category", 5],
    ["suppliers", 1],
  ]) {
    const result = await semanticRequest(
      model,
      { action, id: action === "duplicates" ? 2 : 1, text: "पानी" },
      sample,
    );
    const values = Object.values(result.scores);
    assert.ok(
      values.length === n &&
        values.every((x) => Number.isFinite(x) && Math.abs(x) <= 1),
    );
    console.log(action, n, "scores validated", result.ms, "ms");
  }
  console.log("Fresh response and persistent cache validated", metadata);
} catch (e) {
  console.error(
    e instanceof ModelError ? e.message : "Live verification failed",
  );
  process.exitCode = 1;
} finally {
  model.close();
}
