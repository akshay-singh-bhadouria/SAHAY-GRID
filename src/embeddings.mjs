import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { deployment, readBharatGenConfig } from "./bharatgen-config.mjs";
export const probeText = "Namaste from Param Embedding";
export class ModelError extends Error {}
const reject = (message) => {
  throw new ModelError(message);
};
const valid = (v) =>
  Array.isArray(v) &&
  v.length >= 2 &&
  v.length <= 65536 &&
  v.every(Number.isFinite);
function magnitude(v) {
  if (!valid(v)) reject("Invalid embedding values");
  const norm = Math.sqrt(v.reduce((s, n) => s + n * n, 0));
  if (!Number.isFinite(norm) || norm === 0) reject("Invalid embedding norm");
  return norm;
}
export function validate(payload, dimension) {
  if (payload?.model != null && payload.model !== deployment.modelId)
    reject("Unexpected response model");
  if (
    !Array.isArray(payload?.data) ||
    payload.data.length !== 1 ||
    (payload.data[0]?.index != null && payload.data[0].index !== 0)
  )
    reject("Unexpected embedding response structure");
  const v = payload.data[0]?.embedding;
  magnitude(v);
  if (dimension && v.length !== dimension)
    reject("Embedding dimensions changed");
  return v;
}
export function cosine(x, y) {
  if (x.length !== y.length) reject("Mismatched dimensions");
  const denominator = magnitude(x) * magnitude(y);
  const value = x.reduce((s, v, i) => s + v * y[i], 0) / denominator;
  if (!Number.isFinite(value)) reject("Invalid cosine");
  return Math.max(-1, Math.min(1, value));
}
const normalized = (text) => text.trim().normalize("NFC");
const key = (text) =>
  createHash("sha256")
    .update(
      [deployment.endpoint, deployment.modelId, normalized(text)].join("\0"),
    )
    .digest("hex");
export function engine(path = process.env.SAHAY_CACHE || (process.env.VERCEL ? "/tmp/embeddings.sqlite" : "embeddings.sqlite")) {

  const db = new DatabaseSync(path);
  db.exec(
    "PRAGMA busy_timeout=5000;CREATE TABLE IF NOT EXISTS vectors(hash TEXT PRIMARY KEY,model TEXT,dim INTEGER,vector TEXT,created INTEGER)",
  );
  const get = db.prepare("SELECT vector FROM vectors WHERE hash=?");
  const put = db.prepare("INSERT OR REPLACE INTO vectors VALUES(?,?,?,?,?)");
  const dim = () =>
    db
      .prepare("SELECT dim FROM vectors WHERE model=? LIMIT 1")
      .get(deployment.modelId)?.dim;
  const pending = new Map(),
    timings = [];
  let hits = 0,
    last = null,
    tail = Promise.resolve();
  function cached(text) {
    const row = get.get(key(text));
    if (!row) return null;
    const v = JSON.parse(row.vector);
    magnitude(v);
    if (v.length !== dim()) reject("Invalid cached dimension");
    return v;
  }
  async function remote(text) {
    const config = readBharatGenConfig();
    if (process.env.SAHAY_OFFLINE === "1") reject("Offline test mode");
    if (!config.hasKey)
      reject(
        "API key missing. Save BHARATGEN_API_KEY in the server .env file.",
      );
    if (Object.keys(deployment).some((k) => config[k] !== deployment[k]))
      reject("Deployment configuration mismatch");
    const started = performance.now();
    let res;
    try {
      res = await fetch(deployment.endpoint, {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(20000),
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + config.apiKey,
        },
        body: JSON.stringify({
          model: deployment.modelId,
          input: normalized(text),
        }),
      });
      if (!res.ok) reject("BharatGen HTTP " + res.status);
      const body = await res.json();
      const vector = validate(body, dim());
      const ms = +(performance.now() - started).toFixed(2);
      put.run(
        key(text),
        deployment.modelId,
        vector.length,
        JSON.stringify(vector),
        Date.now(),
      );
      timings.push(ms);
      last = {
        connection: "validated",
        dimension: vector.length,
        norm: +magnitude(vector).toFixed(5),
        ms,
        modelEcho: body.model === deployment.modelId,
        at: new Date().toISOString(),
      };
      return vector;
    } catch (e) {
      if (e instanceof ModelError) throw e;
      reject(
        e.name === "TimeoutError"
          ? "BharatGen timeout"
          : res
            ? "Unreadable embedding response or storage error"
            : "BharatGen network unavailable",
      );
    }
  }
  function embed(text, fresh = false) {
    if (!normalized(text) || text.length > 1200)
      reject("Invalid embedding input");
    const id = key(text);
    if (!fresh) {
      const v = cached(text);
      if (v) {
        hits++;
        return Promise.resolve(v);
      }
      if (pending.has(id)) return pending.get(id);
    }
    const job = tail
      .then(() => remote(text))
      .catch((e) => {
        last = {
          connection: "failed",
          reason:
            e instanceof ModelError ? e.message : "Integration unavailable",
          at: new Date().toISOString(),
        };
        throw e;
      })
      .finally(() => pending.delete(id));
    tail = job.catch(() => {});
    pending.set(id, job);
    return job;
  }
  async function compare(query, documents) {
    const x = await embed(query),
      values = [];
    for (const doc of documents) values.push(cosine(x, await embed(doc)));
    return values;
  }
  return {
    embed,
    compare,
    cached,
    timings,
    status: () => ({
      connection: "untested",
      ...last,
      hits,
      entries: db.prepare("SELECT COUNT(*) n FROM vectors").get().n,
    }),
    close: () => db.close(),
  };
}
