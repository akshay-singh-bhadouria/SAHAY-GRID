import { randomBytes, createHash, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { places } from "./core.mjs";
import { transaction, load, persist } from "./storage.mjs";
const derive = promisify(scrypt),
  random = () => randomBytes(32).toString("hex");
const hash = (s) => createHash("sha256").update(s).digest("hex");
const roles = ["Citizen", "NGO", "Coordinator"];
const attempts = new Map();
export function limit(k, n, period) {
  const now = Date.now();
  for (const [key, a] of attempts) if (a.end <= now) attempts.delete(key);
  if (!attempts.has(k)) attempts.set(k, { count: 0, end: now + period });
  if (++attempts.get(k).count > n)
    throw new Denied("Too many attempts. Try again later.", 429);
}
export class Denied extends Error {
  constructor(message, status = 403) {
    super(message);
    this.status = status;
  }
}
export function identity(db, seed) {
  const clean = () =>
    transaction(db, () => {
      db.prepare("DELETE FROM sessions WHERE expires<=?").run(Date.now());
      db.exec(
        "DELETE FROM workspaces WHERE id LIKE 'demo-%' AND id NOT IN (SELECT workspace FROM sessions)",
      );
    });
  clean();
  function current(req) {
    const token = hash(
      req.headers.cookie?.match(/(?:^|;\s*)sahay=([a-f0-9]{64})/)?.[1] || "",
    );
    const s = db
      .prepare(
        "SELECT s.*, u.place,u.role accountRole FROM sessions s LEFT JOIN users u ON u.name=s.username WHERE token=? AND expires>?",
      )
      .get(token, Date.now());
    if (!s) return null;
    return { ...s, demo: !s.username, role: s.accountRole || s.role };
  }
  const describe = (s) =>
    s && {
      name: s.username || "Judge",
      role: s.role,
      demo: s.demo,
      place: s.place,
      guided: s.workspace.startsWith("demo-guide-"),
    };
  async function act(b, s, res) {
    const cookie = (v, ttl) =>
      res.setHeader(
        "Set-Cookie",
        "sahay=" +
          v +
          "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" +
          ttl +
          (res.socket?.encrypted ? "; Secure" : ""),
      );
    const revoke = () => {
      if (s) {
        db.prepare("DELETE FROM sessions WHERE token=?").run(s.token);
        if (s.demo)
          db.prepare("DELETE FROM workspaces WHERE id=?").run(s.workspace);
      }
    };
    if (b.action === "logout") {
      transaction(db, revoke);
      cookie("", 0);
      return null;
    }
    if (b.action === "switch") {
      if (!s?.demo || !roles.includes(b.role))
        throw new Denied("Demo access only");
      db.prepare("UPDATE sessions SET role=? WHERE token=?").run(
        b.role,
        s.token,
      );
      return describe({ ...s, role: b.role });
    }
    const demo = b.action === "demo";
    const name = demo
      ? null
      : typeof b.name === "string"
        ? b.name.trim().toLowerCase()
        : "";
    let role = demo ? (b.guided ? "Citizen" : "Coordinator") : b.role;
    let salt,
      digest,
      place = null;
    if (!demo) {
      if (
        !["login", "register"].includes(b.action) ||
        !/^[-a-z0-9_]{3,32}$/.test(name) ||
        typeof b.password !== "string" ||
        b.password.length < 12 ||
        b.password.length > 128
      )
        throw new Denied(
          "Use a 3–32 character handle and a 12–128 character password.",
          400,
        );
      limit("login:" + name, 8, 300000);
      let user = db.prepare("SELECT * FROM users WHERE name=?").get(name);
      salt = user?.salt || random();
      digest = await derive(b.password, salt, 64, {
        N: 32768,
        r: 8,
        p: 3,
        maxmem: 67108864,
      });
      if (b.action === "login") {
        user = db.prepare("SELECT * FROM users WHERE name=?").get(name);
        if (!user || !timingSafeEqual(digest, Buffer.from(user.digest, "hex")))
          throw new Denied("Invalid handle or password", 401);
        role = user.role;
        place = user.place;
      } else {
        if (!["Citizen", "NGO"].includes(role) || user)
          throw new Denied("Registration unavailable for this handle or role.");
        if (role === "NGO") {
          place = b.place;
          if (
            typeof place !== "string" ||
            !Object.hasOwn(places, place) ||
            typeof b.organisation !== "string" ||
            !b.organisation.trim() ||
            b.organisation.length > 70
          )
            throw new Denied("Select a centre and organisation name.");
        }
      }
    }
    const token = random(),
      workspace = demo
        ? "demo-" + (b.guided ? "guide-" : "") + random()
        : "accounts";
    clean();
    transaction(db, () => {
      revoke();
      if (b.action === "register") {
        if (place) {
          if (
            db.prepare("SELECT 1 FROM organisations WHERE place=?").get(place)
          )
            throw new Denied("Centre already registered.");
          db.prepare("INSERT INTO organisations VALUES(?,?)").run(
            place,
            b.organisation.trim(),
          );
          const d = load(db, workspace);
          d.centres.push({ place, stock: [0, 0, 0, 0, 0] });
          d.rev++;
          persist(db, workspace, d);
        }
        db.prepare("INSERT INTO users VALUES(?,?,?,?,?)").run(
          name,
          role,
          place,
          salt,
          digest.toString("hex"),
        );
      }
      if (demo)
        persist(
          db,
          workspace,
          b.guided
            ? {
                reports: [],
                centres: [
                  { place: "Shibpur", stock: [10, 0, 0, 0, 0] },
                  { place: "Sealdah", stock: [0, 10, 0, 0, 0] },
                ],
                events: [],
                allocations: [],
                rev: 1,
              }
            : seed(),
        );
      db.prepare("INSERT INTO sessions VALUES(?,?,?,?,?)").run(
        hash(token),
        name,
        Date.now() + 28800000,
        workspace,
        role,
      );
    });
    cookie(token, 28800);
    return describe({ username: name, role, place, demo, workspace });
  }
  return { current, describe, act };
}
