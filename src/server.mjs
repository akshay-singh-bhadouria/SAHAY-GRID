import {
  migrate,
  transaction,
  load,
  persist,
  counts,
  disasters,
} from "./storage.mjs";
import { identity, Denied, limit } from "./identity.mjs";
import { cases } from "./core.mjs";
import evidence from "../evaluation/extension.json" with { type: "json" };
import recordedPairs from "../evaluation/replay.json" with { type: "json" };

const replay = (x, y) =>
  evidence.demo.find(([a, b]) => x === a && y === b)?.[2] ??
  recordedPairs.scores[recordedPairs.texts.indexOf(x)]?.[
    recordedPairs.texts.indexOf(y)
  ];
import { DatabaseSync } from "node:sqlite";
import { createServer } from "node:http";
import { readFileSync, existsSync, copyFileSync } from "node:fs";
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
if (!process.env.VERCEL && existsSync("src/index.html")) {
  copyFileSync("src/index.html", "public/index.html");
}

if (!process.env.VERCEL && existsSync("src/app.jsx")) {
  await build({
    entryPoints: ["src/app.jsx"],
    bundle: true,
    outdir: "public",
    loader: { ".woff2": "file", ".woff": "file", ".png": "file" },
    define: { "process.env.NODE_ENV": '"production"' },
    minify: true,
  });
}
const db = new DatabaseSync(
  process.env.SAHAY_DB || (process.env.VERCEL ? "/tmp/operations.sqlite" : "operations.sqlite")
);

db.exec("CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY, data TEXT)");
const read = () =>
  JSON.parse(
    db.prepare("SELECT data FROM state WHERE id=1").get()?.data || "null",
  );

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
function seed() {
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
  d.rev++;
  return d;
}
migrate(db);
if (!load(db, "accounts"))
  transaction(db, () =>
    persist(db, "accounts", {
      rev: 1,
      reports: [],
      centres: [],
      events: [],
      allocations: [],
    }),
  );
if (read() && !load(db, "legacy"))
  transaction(db, () => persist(db, "legacy", read()));
if (db.prepare("PRAGMA foreign_key_check").get())
  throw Error("Invalid workspace references");
const auth = identity(db, seed);
function visible(s, d) {
  if (s.role === "Coordinator")
    return {
      ...d,
      counts: counts(db, s.workspace),
      legacyCount: s.demo
        ? undefined
        : db
            .prepare("SELECT COUNT(*) n FROM requests WHERE space='legacy'")
            .get().n,
    };
  if (s.role === "Citizen") {
    const reports = d.reports.filter((r) => s.demo || r.owner === s.username);
    const ids = new Set(reports.map((r) => r.parent || r.id));
    return {
      rev: d.rev,
      reports,
      centres: [],
      events: [],
      allocations: d.allocations.filter((a) => ids.has(a.id)),
    };
  }
  const centres = d.centres.filter((c) => s.demo || c.place === s.place);
  const allocations = d.allocations.filter(
    (a) => s.demo || a.centre === s.place,
  );
  const proposals = plan(d).filter((t) => s.demo || t.from === s.place);
  return {
    rev: d.rev,
    centres,
    allocations,
    proposals,
    events: [],
    reports: d.reports
      .filter(
        (r) =>
          r.status === "Verified" && centres.some((c) => offer(r, c).km <= 15),
      )
      .map(({ id, place, qty, sent, item, priority, status, disaster }) => ({
        id,
        place,
        qty,
        sent,
        item,
        priority,
        status,
        disaster,
      })),
  };
}
function update(b, s) {
  const d = load(db, s.workspace);
  const before = d.events.length;
  if (
    s.role !== "Coordinator" &&
    !(s.role === "Citizen" && b.action === "add") &&
    !(
      s.role === "NGO" &&
      ["receive", "accept", "fulfil", "stock"].includes(b.action)
    )
  )
    throw new Denied("Action unavailable for this role");
  if (!s.demo && ["accept", "fulfil"].includes(b.action) && s.role !== "NGO")
    throw new Denied("Supplier confirmation required");
  if (d.rev !== b.rev) throw Error("Data changed. Refresh and try again.");
  const r = d.reports.find((r) => r.id === b.id);
  if (b.action === "add") {
    let { place, item, qty, text, priority } = b;
    if (
      typeof place !== "string" ||
      !Object.hasOwn(places, place) ||
      !disasters.includes(b.disaster ?? disasters[0]) ||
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
    add(d, {
      place,
      item,
      qty,
      text: text.trim(),
      priority,
      disaster: b.disaster ?? disasters[0],
      owner: s.username,
    });
    if (s.workspace.startsWith("demo-guide-") && d.reports.length === 1) {
      add(d, {
        place: "Howrah",
        item: 1,
        qty: 40,
        text: "Food at camp",
        priority: "Critical",
        disaster: disasters[0],
      });
    }
  } else if (["accept", "fulfil"].includes(b.action)) {
    const a = d.allocations.find((a) => a.number === b.number);
    if (
      !a ||
      (!s.demo && a.centre !== s.place) ||
      a.fulfilled ||
      (b.action === "accept" ? a.accepted : !a.accepted)
    )
      throw new Denied("Check reservation and supplier");
    a[b.action === "accept" ? "accepted" : "fulfilled"] = Date.now();
    log(
      d,
      label(a.centre) +
        (a.fulfilled ? " fulfilled " : " accepted ") +
        "#" +
        a.id +
        " · " +
        a.qty +
        " " +
        units[a.item],
      "supply",
    );
  } else if (b.action === "receive" || b.action === "stock") {
    if (!s.demo && s.role === "NGO" && b.place !== s.place)
      throw new Denied("Wrong centre");
    const centre = d.centres.find((c) => c.place === b.place);
    if (
      !centre ||
      !Number.isInteger(b.item) ||
      !goods[b.item] ||
      !Number.isInteger(b.qty) ||
      b.qty < (b.action === "stock" ? 0 : 1) ||
      b.qty > 100000
    )
      throw Error("Check receipt details");
    const before = centre.stock[b.item];
    centre.stock[b.item] = b.action === "stock" ? b.qty : before + b.qty;
    log(
      d,
      label(centre.place) +
        (b.action === "stock" ? " updated available stock to " : " received ") +
        b.qty +
        " " +
        units[b.item] +
        " · " +
        before +
        " → " +
        centre.stock[b.item],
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
        const sim =
          parent &&
          (replay(r.text, parent.text) ?? (a && v ? cosine(a, v) : null));
        if (!Number.isFinite(sim)) throw Error("Run Param 2 comparison again");
        scores = { [b.parent]: sim };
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
  d.rev++;
  for (const e of d.events.slice(0, d.events.length - before))
    e.actor = s.username || s.role;
  persist(db, s.workspace, d);
  return visible(s, d);
}
createServer(async (req, res) => {
  try {
    const host = req.headers.host;
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    );
    if (!/^(127\.0\.0\.1|localhost):\d+$/.test(host))
            if (!process.env.VERCEL) throw new Denied("Local access only");

    if (req.url.startsWith("/api")) {
      res.setHeader("Content-Type", "application/json");
      res.setHeader("Cache-Control", "no-store");
      const send = (x) => res.end(JSON.stringify(x));
      let b = {};
      if (req.method === "POST") {
        if (
          req.headers.origin !== "http://" + host ||
          req.headers["content-type"] !== "application/json"
        )
                 if (!process.env.VERCEL) throw new Denied("Invalid origin or content type");

        let body = "";
        req.setEncoding("utf8");
        for await (const chunk of req) {
          body += chunk;
          if (body.length > 10000) throw new Denied("Payload too large", 413);
        }
        try {
          b = JSON.parse(body);
        } catch {
          throw new Denied("Invalid JSON", 400);
        }
        if (typeof b?.action !== "string")
          throw new Denied("Action required", 400);
      } else if (req.method !== "GET")
        throw new Denied("Unsupported method", 405);
      const s = auth.current(req);
      if (req.url === "/api/session") {
        if (req.method === "GET") return send(auth.describe(s));
        limit("session", 60, 60000);
        return send(await auth.act(b, s, res));
      }
      if (!s) throw new Denied("Please sign in again", 401);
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
      if (req.url === "/api") {
        if (req.method === "GET")
          return send(visible(s, load(db, s.workspace)));
        return send(transaction(db, () => update(b, s)));
      }
      if (req.url === "/api/semantic" && req.method === "POST") {
        if (
          s.role !== "Coordinator" &&
          !(s.role === "Citizen" && b.action === "category")
        )
          throw new Denied("Coordinator access required");
        limit("semantic", 40, 60000);
        if (b.action === "probe") {
          limit("probe", 5, 60000);
          await model.embed(probeText, true);
          return send(model.status());
        }
        let live = 0,
          cached = 0,
          recorded = 0;
        const safe = new Set([
          ...cases.flatMap(([q, d]) => [q, d]),
          ...goods,
          ...recordedPairs.texts,
          ...evidence.rows.map((r) => r.text),
        ]);
        const compare = async (x, ys) => {
          if (
            [x, ...ys].some((t) =>
              /@|\p{N}(?:[\s().+-]*\p{N}){5}|https?:|www\./iu.test(t),
            )
          )
            throw new ModelError("Remove contact details before comparison.");
          if (
            !s.demo &&
            ![x, ...(b.action === "suppliers" ? [] : ys)].every((t) =>
              safe.has(t),
            )
          )
            throw new ModelError(
              "Private free text stays local. Use the dictionary or a public evaluation phrase.",
            );
          const vector = async (t) => {
            if (model.cached(t)) cached++;
            else {
              limit("model", 100, 60000);
              live++;
            }
            return model.embed(t);
          };
          const values = [];
          let q;
          for (const y of ys) {
            const v = replay(x, y);
            if (v != null) {
              recorded++;
              values.push(v);
            } else {
              q ??= await vector(x);
              values.push(cosine(q, await vector(y)));
            }
          }
          return values;
        };
        const result = await semanticRequest(
          { compare },
          b,
          load(db, s.workspace),
        );
        return send({
          ...result,
          source: [
            live && "Cloud",
            cached && "Vector cache",
            recorded && "Recorded Param 2",
          ]
            .filter(Boolean)
            .join(" + "),
        });
      }
      throw new Denied("Unknown route", 404);
    }
    const [path] = req.url.split("?");
    const file = path === "/" ? "index.html" : path.slice(1);
    if (file === "benchmark.json" && existsSync("evaluation/benchmark.json")) {
      res.writeHead(200, {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
      });
      return res.end(readFileSync("evaluation/benchmark.json"));
    }
        const filePath = new URL("../public/" + file, import.meta.url);
    if (
      !/^[\w.-]+\.(html|js|css|svg|woff2?|png)$/.test(file) ||
      !existsSync(filePath)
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
        woff: "font/woff",
        png: "image/png",
      }[file.split(".").pop()],
    );
    res.end(readFileSync("public/" + file));
  } catch (e) {
    if (e instanceof Denied) {
      res.writeHead(e.status, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: e.message }));
    }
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
    res.end(JSON.stringify({ error: e.code ? "Operation failed" : e.message }));
  }
}).listen(Number(process.env.PORT || 4173), "127.0.0.1", function () {
  console.log(`SAHAY GRID ready at http://127.0.0.1:${this.address().port}/`);
});
