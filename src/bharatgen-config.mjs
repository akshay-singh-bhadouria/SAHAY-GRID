import { readFileSync, existsSync } from "node:fs";
import { parseEnv } from "node:util";
export const deployment = Object.freeze({
  endpoint: "https://api-3cf4b59f.bharatgen.com/v1/embeddings",
  modelId: "param2-embedding",
  authHeader: "Authorization",
  authScheme: "Bearer",
});

// Server only. Keep secrets out of child processes, public state and logs.
export function readBharatGenConfig() {
  const file = new URL("../.env", import.meta.url);
  const local = existsSync(file) ? parseEnv(readFileSync(file, "utf8")) : {};
  const value = (name) => (process.env[name] ?? local[name] ?? "").trim();
  const key = value("BHARATGEN_API_KEY");
  const config = {
    endpoint: value("BHARATGEN_API_ENDPOINT") || deployment.endpoint,
    modelId: value("BHARATGEN_MODEL_ID") || deployment.modelId,
    authHeader: value("BHARATGEN_AUTH_HEADER") || deployment.authHeader,
    authScheme: value("BHARATGEN_AUTH_SCHEME") || deployment.authScheme,
    hasKey: Boolean(key),
  };
  Object.defineProperty(config, "apiKey", { value: key, enumerable: false });
  return Object.freeze(config);
}
