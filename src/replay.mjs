// Only synthetic records from a new in-memory database may enter this fixture.
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { engine, cosine } from "./embeddings.mjs";
import { goods, label } from "./core.mjs";
const child = spawn(process.execPath, ["src/server.mjs"], {
  env: {
    ...process.env,
    PORT: "0",
    SAHAY_OFFLINE: "1",
    SAHAY_DB: ":memory:",
    SAHAY_CACHE: ":memory:",
  },
  stdio: ["ignore", "pipe", "inherit"],
});
const m = engine();
try {
  const origin = await new Promise((resolve, reject) => {
    child.stdout.once("data", (s) =>
      resolve(s.toString().match(/http:\/\/[^/]+/)[0]),
    );
    child.once("exit", () => reject(Error("Seed unavailable")));
  });
  const session = await fetch(origin + "/api/session", {
    method: "POST",
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify({ action: "demo" }),
  });
  const d = await (
    await fetch(origin + "/api", {
      headers: { cookie: session.headers.get("set-cookie").split(";")[0] },
    })
  ).json();
  const texts = [
    ...new Set([
      ...d.reports.map((r) => r.text),
      ...goods,
      ...d.centres.map(
        (c) =>
          label(c.place) +
          " relief centre supplies " +
          goods.filter((g, i) => c.stock[i] > 0).join(", "),
      ),
      "शिविर में भोजन",
      "पानी",
      "Food at camp",
    ]),
  ];
  const vectors = [];
  for (const text of texts) vectors.push(await m.embed(text));
  const scores = vectors.map((a) => vectors.map((b) => cosine(a, b)));
  const result = {
    generated: new Date(),
    dimension: vectors[0].length,
    texts,
    scores,
  };
  writeFileSync("evaluation/replay.json", JSON.stringify(result));
  console.log(
    texts.length,
    "synthetic strings scored",
    m.timings.length,
    "fresh calls",
  );
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
} finally {
  m.close();
  child.kill();
}
