import { engine, probeText, ModelError, cosine } from "./embeddings.mjs";
const model = engine();
try {
  const v = await model.embed(probeText, true);
  const stored = await model.embed(probeText);
  console.log({ ...model.status(), cachedCosine: cosine(v, stored) });
} catch (e) {
  console.error(
    e instanceof ModelError ? e.message : "Local integration error",
  );
  process.exitCode = 1;
} finally {
  model.close();
}
