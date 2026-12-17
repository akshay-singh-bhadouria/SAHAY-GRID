import { places, goods, units, candidates, plan } from "./core.mjs";
export const disasters = ["Flood relief", "Cyclone relief", "Temporary camp"];
export function migrate(db) {
  if (db.prepare("PRAGMA user_version").get().user_version > 2)
    throw Error("A newer schema is in use");
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
 BEGIN IMMEDIATE;
 CREATE TABLE IF NOT EXISTS locations(place TEXT PRIMARY KEY,lat REAL,lon REAL);
 CREATE TABLE IF NOT EXISTS resources(id INTEGER PRIMARY KEY,name TEXT,unit TEXT);
 CREATE TABLE IF NOT EXISTS disasters(name TEXT PRIMARY KEY);
 CREATE TABLE IF NOT EXISTS organisations(place TEXT PRIMARY KEY REFERENCES locations,name TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS users(name TEXT PRIMARY KEY,role TEXT CHECK(role IN ('NGO','Citizen','Coordinator')),place TEXT UNIQUE REFERENCES organisations,salt TEXT,digest TEXT);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,username TEXT REFERENCES users,expires INTEGER,workspace TEXT,role TEXT);
 CREATE INDEX IF NOT EXISTS expiry ON sessions(expires);
 CREATE TABLE IF NOT EXISTS workspaces(id TEXT PRIMARY KEY,rev INTEGER);
 CREATE TABLE IF NOT EXISTS requests(space TEXT REFERENCES workspaces ON DELETE CASCADE,id INTEGER,owner TEXT REFERENCES users,disaster TEXT REFERENCES disasters,place TEXT REFERENCES locations,item INTEGER REFERENCES resources,qty INTEGER CHECK(qty>0),sent INTEGER CHECK(sent BETWEEN 0 AND qty),status TEXT,record TEXT,PRIMARY KEY(space,id));
 CREATE INDEX IF NOT EXISTS queue ON requests(space,status,item);
 CREATE TABLE IF NOT EXISTS inventory(space TEXT REFERENCES workspaces ON DELETE CASCADE,place TEXT REFERENCES locations,item INTEGER REFERENCES resources,stock INTEGER CHECK(stock>=0),PRIMARY KEY(space,place,item));
 CREATE TABLE IF NOT EXISTS incidents(space TEXT,id INTEGER,PRIMARY KEY(space,id),FOREIGN KEY(space,id) REFERENCES requests ON DELETE CASCADE);
 CREATE TABLE IF NOT EXISTS matches(space TEXT,id INTEGER,parent INTEGER,score REAL,eligible INTEGER,PRIMARY KEY(space,id,parent),FOREIGN KEY(space,id) REFERENCES requests ON DELETE CASCADE,FOREIGN KEY(space,parent) REFERENCES incidents ON DELETE CASCADE);
 CREATE TABLE IF NOT EXISTS proposals(space TEXT,id INTEGER,place TEXT,item INTEGER,qty INTEGER CHECK(qty>0),PRIMARY KEY(space,id,place),FOREIGN KEY(space,id) REFERENCES incidents ON DELETE CASCADE,FOREIGN KEY(space,place,item) REFERENCES inventory ON DELETE CASCADE);
 CREATE TABLE IF NOT EXISTS allocations(space TEXT,number INTEGER,id INTEGER,place TEXT,item INTEGER,qty INTEGER CHECK(qty>0),record TEXT,PRIMARY KEY(space,number),FOREIGN KEY(space,id) REFERENCES incidents ON DELETE CASCADE,FOREIGN KEY(space,place,item) REFERENCES inventory ON DELETE CASCADE);
 CREATE TABLE IF NOT EXISTS fulfilments(space TEXT,number INTEGER,time INTEGER,PRIMARY KEY(space,number),FOREIGN KEY(space,number) REFERENCES allocations ON DELETE CASCADE);
 CREATE TABLE IF NOT EXISTS audit_events(space TEXT REFERENCES workspaces ON DELETE CASCADE,seq INTEGER,actor TEXT,time INTEGER,record TEXT,PRIMARY KEY(space,seq));`);
  for (const [k, v] of Object.entries(places))
    db.prepare("INSERT OR IGNORE INTO locations VALUES(?,?,?)").run(k, ...v);
  goods.forEach((g, i) =>
    db
      .prepare("INSERT OR IGNORE INTO resources VALUES(?,?,?)")
      .run(i, g, units[i]),
  );
  disasters.forEach((n) =>
    db.prepare("INSERT OR IGNORE INTO disasters VALUES(?)").run(n),
  );
  db.exec("PRAGMA user_version=2; COMMIT");
  if (
    db.prepare("PRAGMA integrity_check").get().integrity_check !== "ok" ||
    db.prepare("PRAGMA foreign_key_check").get()
  )
    throw Error("Database check failed");
}
export function load(db, w) {
  const row = db.prepare("SELECT rev FROM workspaces WHERE id=?").get(w);
  if (!row) return null;
  const records = (table, key) =>
    db
      .prepare(`SELECT record FROM ${table} WHERE space=? ORDER BY ${key} DESC`)
      .all(w)
      .map((x) => JSON.parse(x.record));
  const centres = new Map();
  for (const x of db
    .prepare("SELECT * FROM inventory WHERE space=? ORDER BY rowid")
    .all(w)) {
    if (!centres.has(x.place))
      centres.set(x.place, { place: x.place, stock: [] });
    centres.get(x.place).stock[x.item] = x.stock;
  }
  return {
    rev: row.rev,
    reports: records("requests", "id"),
    centres: [...centres.values()],
    allocations: records("allocations", "number"),
    events: records("audit_events", "seq"),
  };
}
// Replace one small simulation atomically. The outer transaction also covers revision checks.
export function persist(db, w, d) {
  db.prepare("DELETE FROM workspaces WHERE id=?").run(w);
  db.prepare("INSERT INTO workspaces VALUES(?,?)").run(w, d.rev);
  const insert = (table, ...args) =>
    db
      .prepare(`INSERT INTO ${table} VALUES(${args.map(() => "?")})`)
      .run(...args);
  for (const s of d.centres)
    s.stock.forEach((v, i) => insert("inventory", w, s.place, i, v));
  for (const r of d.reports) {
    r.disaster ??= disasters[0];
    insert(
      "requests",
      w,
      r.id,
      r.owner ?? null,
      r.disaster,
      r.place,
      r.item,
      r.qty,
      r.sent,
      r.status,
      JSON.stringify(r),
    );
    if (r.status === "Verified") insert("incidents", w, r.id);
  }
  for (const r of d.reports.filter((x) => x.status === "Pending"))
    for (const c of candidates(r, d.reports).slice(0, 5))
      insert("matches", w, r.id, c.x.id, c.sim, +c.eligible);
  for (const p of plan(d)) insert("proposals", w, p.id, p.from, p.item, p.qty);
  d.allocations.forEach((a, i) => {
    a.number ??= d.allocations.length - i;
    insert(
      "allocations",
      w,
      a.number,
      a.id,
      a.centre,
      a.item,
      a.qty,
      JSON.stringify(a),
    );
    if (a.fulfilled) insert("fulfilments", w, a.number, a.fulfilled);
  });
  d.events.forEach((e, i) =>
    insert(
      "audit_events",
      w,
      d.events.length - i,
      e.actor ?? "Simulation",
      e.time,
      JSON.stringify(e),
    ),
  );
}
export function transaction(db, fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const value = fn();
    db.exec("COMMIT");
    return value;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
export function counts(db, w) {
  return Object.fromEntries(
    [
      "requests",
      "incidents",
      "inventory",
      "matches",
      "proposals",
      "allocations",
      "fulfilments",
      "audit_events",
    ].map((t) => [
      t,
      db.prepare("SELECT count(*) n FROM " + t + " WHERE space=?").get(w).n,
    ]),
  );
}
