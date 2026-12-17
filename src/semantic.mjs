import { goods, label, offer } from "./core.mjs";
import { ModelError } from "./embeddings.mjs";

export async function semanticRequest(model, b, d) {
  const start = performance.now();
  const r = d.reports.find((x) => x.id === b.id);
  let text, entries;
  switch (b.action) {
    case "search":
      text = b.text;
      entries = d.reports.map((x) => [x.id, x.text]);
      break;
    case "category":
      text = b.text;
      entries = goods.map((g, i) => [i, g]);
      break;
    case "duplicates":
      if (r?.status !== "Pending")
        throw new ModelError("Select a pending report");
      text = r.text;
      entries = d.reports
        .filter((x) => x.status === "Verified")
        .map((x) => [x.id, x.text]);
      break;
    case "suppliers":
      if (r?.status !== "Verified")
        throw new ModelError("Select a verified request");
      text = r.text;
      entries = d.centres
        .filter((s) => offer(r, s).reason === "Eligible")
        .map((s) => [
          s.place,
          label(s.place) +
            " relief centre supplies " +
            goods.filter((g, i) => s.stock[i] > 0).join(", "),
        ]);
      break;
    default:
      throw new ModelError("Unsupported action");
  }
  if (typeof text !== "string" || !text.trim() || text.length > 800)
    throw new ModelError("Enter 1 to 800 characters");
  if (!entries.length) throw new ModelError("No eligible records to compare");
  const values = await model.compare(
    text,
    entries.map((x) => x[1]),
  );
  return {
    scores: Object.fromEntries(entries.map(([key], i) => [key, values[i]])),
    ms: Math.round(performance.now() - start),
    rev: d.rev,
  };
}
