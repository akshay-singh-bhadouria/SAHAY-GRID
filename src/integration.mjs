import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import { DatabaseSync } from "node:sqlite";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = mkdtempSync(join(tmpdir(), "sahay-test-"));
const env = {
  ...process.env,
  PORT: "0",
  SAHAY_DB: join(dir, "ops.sqlite"),
  SAHAY_CACHE: ":memory:",
  SAHAY_OFFLINE: "1",
};
let child, url;
async function start() {
  child = spawn(process.execPath, ["src/server.mjs"], {
    env,
    stdio: ["ignore", "pipe", "inherit"],
  });
  url = await new Promise((ok, fail) => {
    child.stdout.once("data", (b) =>
      ok(b.toString().match(/http:\/\/[^/]+/)[0]),
    );
    child.once("exit", () => fail(Error("Server failed")));
  });
}
async function stop() {
  if (child?.exitCode === null && !child.killed) {
    const end = once(child, "exit");
    child.kill();
    await end;
  }
}
const client = () => {
  let cookie = "";
  return async (body, status = 200, path = "/api", origin = url) => {
    const r = await fetch(url + path, {
      method: body ? "POST" : "GET",
      body: body ? JSON.stringify(body) : undefined,
      headers: { cookie, origin, "Content-Type": "application/json" },
    });
    const v = await r.json();
    assert.equal(
      r.status,
      status,
      path + " " + (body?.action || "get") + " " + (v?.error || ""),
    );
    if (r.headers.has("set-cookie"))
      cookie = r.headers.get("set-cookie").split(";")[0];
    return v;
  };
};
const session = "/api/session",
  cit = client(),
  ngo = client(),
  coord = client(),
  demo = client(),
  password = randomBytes(18).toString("hex");
try {
  await start();
  await cit(null, 401);
  await cit({ action: "demo" }, 403, session, "http://wrong.invalid");
  const reg = {
    action: "register",
    name: "resident",
    password,
    role: "Citizen",
  };
  await cit({ ...reg, role: "Coordinator" }, 403, session);
  await cit(reg, 200, session);
  await cit({ action: "switch", role: "Coordinator" }, 403, session);
  await ngo(
    {
      ...reg,
      name: "aid",
      role: "NGO",
      place: "Shibpur",
      organisation: "Aid team",
    },
    200,
    session,
  );
  await coord({ ...reg, name: "chief" }, 200, session);
  execFileSync(process.execPath, ["src/promote.mjs", "chief"], { env });
  await coord(null, 401);
  await coord({ action: "login", name: "chief", password }, 200, session);
  await cit(
    { action: "category", text: "Private free text" },
    503,
    "/api/semantic",
  );
  await cit(
    { action: "category", text: "Contact 9999999999" },
    503,
    "/api/semantic",
  );
  await cit({ action: "probe" }, 403, "/api/semantic");
  const rev = (await cit()).rev;
  const add = {
    action: "add",
    item: 1,
    text: "शिविर में भोजन",
    qty: 40,
    priority: "High",
    place: "Howrah",
    rev,
  };
  await cit(add);
  await cit(add, 400);
  assert.equal((await ngo()).reports.length, 0);
  const other = client();
  await other({ ...reg, name: "second" }, 200, session);
  assert.equal((await other()).reports.length, 0);
  await other({ action: "Verified", id: 101, rev: rev + 1 }, 403);
  const verify = { action: "Verified", id: 101, rev: rev + 1 };
  await cit(verify, 403);
  await ngo(verify, 403);
  await coord(verify);
  const receipt = {
    action: "receive",
    item: 1,
    qty: 45,
    place: "Shibpur",
    rev: rev + 2,
  };
  await ngo({ ...receipt, place: "Kasba" }, 403);
  await ngo({ ...receipt, qty: -5 }, 400);
  await ngo(receipt);
  const approval = { action: "plan", item: 1, rev: rev + 3 };
  await coord(approval);
  await coord(approval, 400);
  await stop();
  await start();
  const d = await coord();
  assert.equal(d.reports[0].sent, 40);
  assert.equal(d.centres[0].stock[1], 5);
  assert.equal(d.allocations.length, 1);
  const accept = { action: "accept", number: 1, rev: d.rev };
  await ngo({ ...accept, action: "fulfil" }, 403);
  await ngo(accept);
  await ngo({ ...accept, rev: d.rev + 1 }, 403);
  await ngo({ ...accept, action: "fulfil", rev: d.rev + 1 });
  assert.ok((await cit()).allocations[0].fulfilled);
  await demo({ action: "demo" }, 200, session);
  assert.equal((await demo()).reports.length, 36);
  await demo({ action: "demo", guided: true }, 200, session);
  assert.equal((await demo()).reports.length, 0);
  assert.equal((await coord()).reports.length, 1);
  await cit({ action: "logout" }, 200, session);
  await cit(null, 401);
  for (let i = 0; i < 9; i++)
    await cit(
      { action: "login", name: "unknown", password },
      i === 8 ? 429 : 401,
      session,
    );
  const db = new DatabaseSync(env.SAHAY_DB);
  assert.equal(
    db.prepare("PRAGMA integrity_check").get().integrity_check,
    "ok",
  );
  assert.deepEqual(db.prepare("PRAGMA foreign_key_check").all(), []);
  db.close();
  console.log(
    "Authentication, CSRF, role boundaries, stock, restart, fulfilment, isolation, throttling and integrity passed",
  );
} finally {
  await stop();
  rmSync(dir, { recursive: true, force: true });
}
