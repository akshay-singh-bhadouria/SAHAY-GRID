import { engine, cosine } from "./embeddings.mjs";
import { match } from "./core.mjs";
import { writeFileSync } from "node:fs";
const anchor = {
  text: "Water for school",
  place: "Howrah",
  qty: 40,
  sent: 0,
  time: 0,
  item: 0,
  disaster: "Flood relief",
};
const test = [
  ["Same school", true, { text: "পানি দরকার স্কুলে" }],
  ["Far away", false, { place: "Rajpur" }],
  ["Wrong category", false, { item: 1 }],
  ["Already supplied", false, { sent: 40 }],
  ["Later event", false, { disaster: "Cyclone relief" }],
  ["Explicit negation", false, { text: "Water is not needed at school" }],
  ["No longer required", false, { text: "स्कूल में पानी नहीं चाहिए" }],
  ["Outside time window", false, { time: 90000000 }],
  ["Different schools", false, { text: "Water for another school" }],
];
const m = engine();
try {
  const x = await m.embed(anchor.text);
  const rows = [];
  for (const [reason, expected, patch] of test) {
    const candidate = { ...anchor, ...patch };
    const sim = cosine(x, await m.embed(candidate.text));
    rows.push({
      reason,
      expected,
      candidate,
      sim,
      model: sim >= 0.45,
      hybrid: match(anchor, candidate, sim).eligible,
    });
  }
  const summary = Object.fromEntries(
    ["model", "hybrid"].map((k) => [
      k,
      rows.filter((r) => r[k] === r.expected).length,
    ]),
  );
  writeFileSync(
    "evaluation/negatives.json",
    JSON.stringify({ anchor, rows, summary }, null, 2),
  );
  console.log(
    summary,
    rows.filter((r) => r.hybrid !== r.expected).map((r) => r.reason),
  );
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  m.close();
}
