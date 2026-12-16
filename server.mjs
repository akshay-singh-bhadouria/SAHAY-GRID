import { DatabaseSync } from "node:sqlite";
import { createServer } from "node:http";
import { readFileSync, existsSync } from "node:fs";
import { build } from "esbuild";
import { readBharatGenConfig } from "./bharatgen-config.mjs";
import { engine, ModelError, cosine, probeText } from "./embeddings.mjs";
import { semanticRequest } from "./semantic.mjs";
const model = engine();
import {
  places,
  goods,
  units,
  offer,
  candidates,
  plan,
  label,
} from "./core.mjs";
await build({
  entryPoints: ["app.jsx"],
  bundle: true,
  outdir: "public",
  loader: { ".woff2": "file", ".woff": "file", ".png": "file" },
  define: { "process.env.NODE_ENV": '"production"' },
  minify: true,
});
const db = new DatabaseSync(process.env.SAHAY_DB || "operations.sqlite");
db.exec("CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, data TEXT)");
const read = () =>
  JSON.parse(
    db.prepare("SELECT data FROM state WHERE id=1").get()?.data || "null",
  );
function save(d) {
  d.rev++;
  db.prepare("INSERT OR REPLACE INTO state VALUES(1,?)").run(JSON.stringify(d));
}
function log(d, text, kind, time = Date.now()) {
  d.events.unshift({ text, kind, time });
}
function add(d, r, time = Date.now()) {
  const id = 101 + d.reports.length;
  d.reports.unshift({ ...r, id, time, sent: 0, status: "Pending" });
  log(d, "Report #" + id + " received from " + label(r.place), "report", time);
}
function allocate(d, r, s, time = Date.now()) {
  const { qty, reason, stock } = offer(r, s);
  if (reason !== "Eligible" || r.status !== "Verified")
    throw Error("Allocation unavailable");
  s.stock[r.item] -= qty;
  r.sent += qty;
  d.allocations.unshift({
    id: r.id,
    centre: s.place,
    qty,
    item: r.item,
    time,
    stock,
  });
  log(
    d,
    qty + " " + units[r.item] + " allocated to " + label(r.place),
    "supply",
    time,
  );
}
if (!read()) {
  let d = {
    reports: [],
    events: [],
    allocations: [],
    rev: 0,
    centres: [
      "Shibpur",
      "Sealdah",
      "Alipore",
      "LakeTown",
      "Kasba",
      "Baranagar",
    ].map((place, i) => ({
      place,
      stock: [
        [200, 80, 25, 10, 0],
        [300, 150, 30, 20, 13],
        [120, 70, 0, 50, 12],
        [0, 110, 12, 55, 0],
        [150, 0, 10, 25, 8],
        [250, 90, 13, 70, 24],
      ][i],
    })),
  };
  const now = Date.now(),
    min = 60000;
  for (let i = 0; i < 27; i++) {
    let item = i % 5,
      place = Object.keys(places).filter(
        (p) =>
          !d.centres.some((s) => s.place === p) &&
          !["Behala", "Tangra", "Howrah"].includes(p),
      )[(i * 7) % 15],
      qty = [350, 150, 45, 70, 18][item],
      time = now - ((27 - i) * 310 + Math.sin(i) * 240 + 30) * min;
    add(
      d,
      {
        place,
        item,
        qty,
        text:
          goods[item] +
          " needed at the " +
          ["school", "camp", "station"][i % 3] +
          " in " +
          label(place) +
          ".",
        priority: i % 4 === 0 ? "Critical" : i % 3 === 0 ? "High" : "Normal",
      },
      time,
    );
    let r = d.reports[0];
    r.status = "Verified";
    log(d, "Report #" + r.id + " verified", "review", time + min);
    if ([1, 4, 8, 10, 17, 20, 23].includes(i)) {
      let s = d.centres.find((s) => offer(r, s).reason === "Eligible");
      if (s) allocate(d, r, s, time + 2 * min);
    }
  }
  for (let [place, item, qty, text, age, priority] of [
    [
      "Howrah",
      0,
      200,
      "Water needed at the station in Howrah.",
      43,
      "Critical",
    ],
    ["Tangra", 1, 80, "Food needed at the school in Tangra.", 40, "High"],
    ["Behala", 2, 30, "Medical kits needed at the camp.", 36, "High"],
  ]) {
    add(d, { place, item, qty, text, priority }, now - age * min);
    d.reports[0].status = "Verified";
    log(
      d,
      "Report #" + d.reports[0].id + " verified",
      "review",
      now - (age - 1) * min,
    );
  }
  add(
    d,
    {
      place: "Behala",
      item: 2,
      qty: 30,
      text: "शिविर में दवा चाहिए",
      priority: "High",
    },
    now - 33 * min,
  );
  d.reports[0].status = "Duplicate";
  d.reports[0].parent = 130;
  log(d, "Report #131 linked to #130", "review", now - 31 * min);
  for (let [place, item, qty, text, age, priority] of [
    ["Bally", 3, 75, "শিশুদের জন্য কম্বল প্রয়োজন", 27, "Normal"],
    ["Jadavpur", 4, 18, "Families need tents near the station.", 21, "High"],
    ["Behala", 2, 30, "শিবিরে ওষুধ প্রয়োজন", 16, "High"],
    ["Tangra", 1, 80, "विद्यालय में भोजन चाहिए", 9, "High"],
    ["Howrah", 0, 200, "হাওড়া স্টেশনে জরুরি পানীয় জল প্রয়োজন", 3, "Critical"],
  ])
    add(d, { place, item, qty, text, priority }, now - age * min);
  d.events.sort((a, b) => b.time - a.time);
  save(d);
}
function update(b) {
  const d = read();
  if (d.rev !== b.rev) throw Error("Data changed. Refresh and try again.");
  const r = d.reports.find((r) => r.id === b.id);
  if (b.action === "add") {
    let { place, item, qty, text, priority } = b;
    if (
      !Object.hasOwn(places, place) ||
      !Number.isInteger(item) ||
      !goods[item] ||
      !Number.isInteger(qty) ||
      qty < 1 ||
      qty > 100000 ||
      typeof text !== "string" ||
      !text.trim() ||
      text.length > 800 ||
      !["Critical", "High", "Normal"].includes(priority)
    )
      throw Error("Check report details");
    add(d, { place, item, qty, text: text.trim(), priority });
  } else if (b.action === "receive") {
    const s = d.centres.find((c) => c.place === b.place);
    if (
      !s ||
      !Number.isInteger(b.item) ||
      !goods[b.item] ||
      !Number.isInteger(b.qty) ||
      b.qty < 1 ||
      b.qty > 100000
    )
      throw Error("Check receipt details");
    const before = s.stock[b.item];
    s.stock[b.item] += b.qty;
    log(
      d,
      label(s.place) +
        " received " +
        b.qty +
        " " +
        units[b.item] +
        " · " +
        before +
        " → " +
        s.stock[b.item],
      "supply",
    );
  } else if (b.action === "plan") {
    if (!Number.isInteger(b.item) || !goods[b.item])
      throw Error("Select a resource");
    const transfers = plan(d).filter((t) => t.item === b.item);
    if (!transfers.length) throw Error("No eligible transfers");
    for (const t of transfers) {
      const request = d.reports.find((x) => x.id === t.id);
      const centre = d.centres.find((x) => x.place === t.from);
      allocate(d, request, centre);
    }
  } else if (b.action === "allocate") {
    let s = d.centres.find((s) => s.place === b.place);
    if (!s || !r || offer(r, s).qty !== b.qty) throw Error("Check stock");
    allocate(d, r, s);
  } else {
    if (
      r?.status !== "Pending" ||
      !["Verified", "Rejected", "Duplicate"].includes(b.action)
    )
      throw Error("Cannot review this report");
    if (b.action === "Duplicate") {
      let scores;
      if (b.method === "param2") {
        const parent = d.reports.find((x) => x.id === b.parent);
        const a = model.cached(r.text),
          v = parent && model.cached(parent.text);
        if (!a || !v) throw Error("Run Param 2 comparison again");
        scores = { [b.parent]: cosine(a, v) };
      }
      const m = candidates(r, d.reports, scores).find(
        (pair) => pair.x.id === b.parent,
      );
      if (!m?.eligible) throw Error("Pair is ineligible");
      r.parent = b.parent;
      r.matchMethod = scores ? "Param 2" : "Local dictionary";
      r.matchScore = m.sim;
    }
    r.status = b.action;
    log(
      d,
      "Report #" +
        r.id +
        " " +
        (r.parent ? "linked to #" + r.parent : r.status.toLowerCase()),
      "review",
    );
  }
  save(d);
  return d;
}
createServer(async (req, res) => {
  try {
    if (req.method === "GET" && req.url === "/api/bharatgen/status") {
      const { hasKey, endpoint, modelId, authHeader, authScheme } =
        readBharatGenConfig();
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      return res.end(
        JSON.stringify({
          hasKey,
          hasEndpoint: !!endpoint,
          hasModel: !!modelId,
          hasHeader: !!authHeader,
          hasScheme: !!authScheme,
          ...model.status(),
        }),
      );
    }
    if (req.url === "/api" || req.url === "/api/semantic") {
      res.setHeader("Content-Type", "application/json");
      res.setHeader("Cache-Control", "no-store");
      if (req.method === "GET" && req.url === "/api")
        return res.end(JSON.stringify(read()));
      if (
        req.method !== "POST" ||
        req.headers["content-type"] !== "application/json" ||
        req.headers.origin !== "http://" + req.headers.host ||
        !/^(127\.0\.0\.1|localhost):\d+$/.test(req.headers.host)
      )
        throw Error("Invalid request");
      let body = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 10000) throw Error("Request too large");
      }
      const b = JSON.parse(body);
      if (req.url === "/api/semantic") {
        if (b.action === "probe") {
          await model.embed(probeText, true);
          return res.end(JSON.stringify(model.status()));
        }
        return res.end(JSON.stringify(await semanticRequest(model, b, read())));
      }
      return res.end(JSON.stringify(update(b)));
    }
    const file = req.url === "/" ? "index.html" : req.url.slice(1);
    if (file === "benchmark.json" && existsSync("public/benchmark.json")) {
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      return res.end(readFileSync("public/benchmark.json"));
    }
    if (
      !/^[\w.-]+\.(html|js|css|svg|woff2|png)$/.test(file) ||
      !existsSync("public/" + file)
    ) {
      res.writeHead(404);
      return res.end();
    }
    res.setHeader(
      "Content-Type",
      {
        html: "text/html",
        css: "text/css",
        js: "text/javascript",
        svg: "image/svg+xml",
        woff2: "font/woff2",
        png: "image/png",
      }[file.split(".").pop()],
    );
    res.end(readFileSync("public/" + file));
  } catch (e) {
    if (req.url.startsWith("/api/")) {
      res.writeHead(503, { "Content-Type": "application/json" });
      return res.end(
        JSON.stringify({
          error:
            e instanceof ModelError ? e.message : "Integration unavailable",
        }),
      );
    }
    res.writeHead(400);
    res.end(JSON.stringify({ error: e.message }));
  }
}).listen(Number(process.env.PORT || 4173), "127.0.0.1", () =>
  console.log("SAHAY GRID ready"),
);
