import { plan, distance } from "./core.mjs";
export function simulate(
  d,
  { item, count, intensity, capacity, outage, priority },
) {
  const base = d.reports.filter(
    (r) => r.status === "Verified" && r.item === item && r.qty > r.sent,
  );
  const reports = Array.from({ length: base.length ? count : 0 }, (_, i) => {
    const r = base[i % base.length];
    return {
      ...r,
      id: i + 1,
      source: r.id,
      priority: priority === r.place ? "Critical" : r.priority,
      qty: Math.max(1, Math.round(((r.qty - r.sent) * intensity) / 100)),
      sent: 0,
    };
  });
  const centres = d.centres.map((c) => ({
    ...c,
    stock: c.stock.map((v) =>
      c.place === outage ? 0 : Math.round((v * capacity) / 100),
    ),
  }));
  const start = performance.now();
  const transfers = plan({ reports, centres });
  const ms = performance.now() - start;
  const demand = reports.reduce((s, r) => s + r.qty, 0);
  const available = centres.reduce((s, c) => s + c.stock[item], 0);
  let violations = 0,
    covered = 0;
  const stock = new Map(centres.map((c) => [c.place, c.stock[item]]));
  for (const t of transfers) {
    const r = reports[t.id - 1];
    r.sent += t.qty;
    covered += t.qty;
    stock.set(t.from, stock.get(t.from) - t.qty);
    if (
      r.status !== "Verified" ||
      r.sent > r.qty ||
      t.item !== r.item ||
      t.qty <= 0 ||
      stock.get(t.from) < 0 ||
      distance(t.from, r.place) > 15
    )
      violations++;
  }
  return {
    transfers,
    demand,
    available,
    covered,
    remaining: available - covered,
    unmet: demand - covered,
    violations,
    ms,
    coverage: demand ? Math.round((covered * 100) / demand) : null,
  };
}
