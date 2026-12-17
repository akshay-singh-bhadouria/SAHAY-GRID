import React, { useState } from "react";
import { goods, units, label, candidates, offer } from "./core.mjs";
import { simulate } from "./scenario.mjs";
import negatives from "../evaluation/negatives.json";
import evidence from "../evaluation/extension.json";
import { ArrowRight, Database, Radio } from "lucide-react";
export function Heatmap({ report }) {
  const [focus, pick] = useState([0, 0]);
  const [i, j] = focus,
    r = evidence.rows[i];
  return (
    <section className="card stack">
      <div className="eyebrow">PARAM 2 · {evidence.dimension} DIMENSIONS</div>
      <h2>Cross-language cosine heatmap</h2>
      <p>
        Ten new synthetic queries held apart from development examples. One or
        two per language, without independent annotation. Select a cell to
        inspect the actual comparison.
      </p>
      <div className="tiles">
        {["keyword", "dictionary", "param2", "hybrid"].map((k, i) => (
          <article key={k}>
            <small>{["Keywords", "Dictionary", "Param 2", "Hybrid"][i]}</small>
            <h2>{evidence.rows.filter((r) => r[k] === r.index).length} / 10</h2>
          </article>
        ))}
      </div>
      <div className="scroll">
        <div className="matrix">
          <b>Query / candidate</b>
          {evidence.documents.map((x, j) => (
            <small key={x}>
              {j + 1}. {x}
            </small>
          ))}
          {evidence.rows.map((r, k) => (
            <React.Fragment key={r.text}>
              <div>
                <small>{r.language}</small>
                {r.text}
              </div>
              {r.scores.map((v, l) => (
                <button
                  key={l}
                  aria-pressed={k === i && l === j}
                  aria-label={
                    r.text + " / " + evidence.documents[l] + " " + v.toFixed(3)
                  }
                  style={{
                    background:
                      "color-mix(in srgb,var(--teal) " +
                      Math.max(0, Math.min(48, v * 50)) +
                      "%,var(--panel))",
                  }}
                  onClick={() => pick([k, l])}
                >
                  {v.toFixed(2)}
                </button>
              ))}
            </React.Fragment>
          ))}
        </div>
      </div>
      <div className="entry">
        {r.text} → {evidence.documents[j]} · <b>{r.scores[j].toFixed(5)}</b> ·{" "}
        {r.index === j ? "Target" : "Distractor"}
        <small>
          Target · {evidence.documents[r.index]} | Param 2 top result ·{" "}
          {evidence.documents[r.param2]}
        </small>
      </div>
      <h3>Duplicate stress cases · One positive and eight negatives</h3>
      <p>
        Anchor · {negatives.anchor.text}. At cosine ≥ 0.45, similarity alone
        gets {negatives.summary.model} / 9 correct. Combined rules get{" "}
        {negatives.summary.hybrid} / 9. The wording below exposes an unresolved
        false match.
      </p>
      <div className="routes">
        {negatives.rows.map((x) => (
          <article key={x.reason} className="entry">
            <div className="between wrap">
              <b>{x.reason}</b>
              <span className={x.hybrid === x.expected ? "pass" : "bad"}>
                {x.sim.toFixed(3)} · {x.hybrid ? "Candidate" : "Blocked"} ·{" "}
                {x.expected === x.hybrid ? "Correct" : "Incorrect"}
              </span>
            </div>
            <small>
              {x.candidate.text} · {x.candidate.place} ·{" "}
              {goods[x.candidate.item]} · {x.candidate.qty - x.candidate.sent}{" "}
              outstanding · {x.candidate.disaster} ·{" "}
              {x.candidate.time / 3600000} hours later
            </small>
          </article>
        ))}
      </div>
      {report?.methods?.param2 && (
        <>
          <h3>Original benchmark · Param 2 retrieval misses</h3>
          {report.methods.param2.retrieval.rows
            .filter((x) => x.rank !== 1)
            .map((x) => (
              <small key={x.q}>
                {x.q} → {x.first || "No result"} · Expected {x.target}
              </small>
            ))}
          <small>
            Historical cache hits · {report.cloud.hits} · {report.cloud.entries}{" "}
            stored vectors · {report.cloud.network.n} timed requests. Includes
            benchmark repetitions.
          </small>
        </>
      )}
    </section>
  );
}
export function Flow({ transfers }) {
  const [filter, set] = useState("");
  const rows = transfers.filter((t) => !filter || t.from === filter);
  return (
    <section className="card stack">
      <div className="between wrap">
        <h2>Supply routes · {rows.length}</h2>
        <select
          aria-label="Flow supplier"
          value={filter}
          onChange={(e) => set(e.target.value)}
        >
          <option value="">All suppliers</option>
          {[...new Set(transfers.map((t) => t.from))].map((p) => (
            <option key={p} value={p}>
              {label(p)}
            </option>
          ))}
        </select>
      </div>
      <small>
        Proposed only · Bar width shows the fraction of available stock used at
        each step. Verified demand within 15 km.
      </small>
      <div className="routes">
        {rows.map((t, i) => (
          <div className="flow" key={i}>
            <div>
              <b>{label(t.from)}</b>
              <small>
                {t.stock} → {t.stock - t.qty} left
              </small>
            </div>
            <div>
              <b>
                {t.qty} {units[t.item]}
              </b>
              <progress max={t.stock} value={t.qty} />
              <small>
                {t.km.toFixed(1)} km · {t.priority}
              </small>
            </div>
            <ArrowRight />
            <div>
              <b>
                #{t.id} {label(t.to)}
              </b>
              <small>{t.remaining} outstanding</small>
            </div>
          </div>
        ))}
      </div>
      {!rows.length && <small>No eligible supply routes.</small>}
    </section>
  );
}
export function Scenario({ d }) {
  const presets = {
    "Flood relief": [0, 150, 100, 20],
    "Cyclone relief": [4, 180, 75, 12],
    "Temporary camp": [1, 200, 50, 30],
  };
  const [name, set] = useState("Flood relief"),
    [item, resource] = useState(0),
    [count, n] = useState(20),
    [intensity, demand] = useState(150),
    [capacity, stock] = useState(100),
    [outage, disable] = useState("None"),
    [priority, prioritize] = useState("None");
  const options = { item, count, intensity, capacity, outage, priority };
  const after = simulate(d, options),
    before = simulate(d, {
      ...options,
      intensity: 100,
      capacity: 100,
      outage: "None",
      priority: "None",
    });
  const choose = (title, value, values, change) => (
    <label>
      {title}
      <select value={value} onChange={(e) => change(e.target.value)}>
        {values.map((x) => (
          <option key={x} value={x}>
            {label(x)}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      <section className="card stack">
        <div className="eyebrow">SCENARIO LAB · ISOLATED COPY</div>
        <h2>What happens if supply falls short?</h2>
        <div className="tiles">
          {choose("Scenario", name, Object.keys(presets), (x) => {
            set(x);
            const [i, a, b, c] = presets[x];
            resource(i);
            demand(a);
            stock(b);
            n(c);
            disable("None");
            prioritize("None");
          })}
          {choose("Resource", goods[item], goods, (x) =>
            resource(goods.indexOf(x)),
          )}
          {choose(
            "Supplier outage",
            outage,
            ["None", ...d.centres.map((s) => s.place)],
            disable,
          )}
          {choose(
            "Critical priority area",
            priority,
            [
              "None",
              ...new Set(
                d.reports
                  .filter(
                    (r) =>
                      r.item === item &&
                      r.status === "Verified" &&
                      r.sent < r.qty,
                  )
                  .map((r) => r.place),
              ),
            ],
            prioritize,
          )}
        </div>
        <div className="sliders">
          {[
            ["Requests", count, 1, 150, n],
            ["Demand %", intensity, 10, 300, demand],
            ["Stock %", capacity, 0, 300, stock],
          ].map(([k, v, min, max, setter]) => (
            <label key={k}>
              {k} · {v}
              <input
                aria-label={k}
                type="range"
                min={min}
                max={max}
                value={v}
                onChange={(e) => setter(+e.target.value)}
              />
            </label>
          ))}
        </div>
        <small>
          Repeats open requests in order with scenario IDs. The baseline uses
          the same count, original priorities and 100% demand and stock.
          Quantities in {units[item]}.
        </small>
        {!after.demand && (
          <b>
            No open verified requests for this resource. Choose another
            category.
          </b>
        )}
        <div className="tiles">
          {Object.entries({
            demand: "Demand",
            available: "Stock",
            covered: "Covered by plan",
            unmet: "Unmet",
            remaining: "Stock left",
            coverage: "Coverage %",
            violations: "Violations",
          }).map(([k, title]) => (
            <article key={k}>
              <small>{title}</small>
              <b>
                {before[k] ?? "—"} → {after[k] ?? "—"}
              </b>
            </article>
          ))}
        </div>
        <progress value={after.coverage || 0} max="100" />
        <small>
          Planner · {after.ms.toFixed(3)} ms · No reservations or deliveries
          saved
        </small>
      </section>
      <Flow transfers={after.transfers} />
    </>
  );
}
export function Intelligence({ d, useParam, ParamAction, inspect }) {
  const [id, pick] = useState(),
    [edge, focus] = useState(null);
  const r = d.reports.find((x) => x.id === id) || d.reports[0];
  const related = useParam({ action: "search", text: r?.text }, d.rev);
  const category = useParam({ action: "category", text: r?.text }, d.rev);
  const suppliers = useParam({ action: "suppliers", id: r?.id }, d.rev);
  if (!r) return <p>Submit a report to explore relationships.</p>;
  const matches = candidates(r, d.reports, related.scores);
  const links = [
    ...matches
      .slice(0, 4)
      .map((m) => ({
        name: "#" + m.x.id + " · " + label(m.x.place),
        value: related.scores?.[m.x.id],
        detail:
          m.x.text +
          " · " +
          m.km.toFixed(1) +
          " km · " +
          m.hours.toFixed(1) +
          " h · " +
          goods[m.x.item] +
          " · " +
          (r.status === "Pending" && m.eligible
            ? "Candidate for review"
            : "Link unavailable"),
        record: m.x,
      })),
    ...goods.map((name, i) => ({
      name,
      value: category.scores?.[i],
      detail: i === r.item ? "Selected category" : "Alternative category",
    })),
    ...d.centres.map((s) => {
      const p = offer(r, s);
      return {
        name: label(s.place) + " centre",
        value: suppliers.scores?.[s.place],
        detail:
          p.km.toFixed(1) +
          " km · " +
          p.stock +
          " " +
          units[r.item] +
          " · " +
          (r.status === "Verified" ? p.reason : "Awaiting verification"),
      };
    }),
  ];
  const selected = links.find((x) => x.name === edge) || links[0];
  return (
    <section className="card stack">
      <div className="eyebrow">
        <Radio /> BHARATGEN PARAM 2
      </div>
      <h2>Relationship explorer</h2>
      <select
        aria-label="Graph request"
        value={r.id}
        onChange={(e) => {
          pick(+e.target.value);
          focus(null);
        }}
      >
        {d.reports.map((x) => (
          <option key={x.id} value={x.id}>
            #{x.id} · {label(x.place)} · {goods[x.item]} · {x.status}
          </option>
        ))}
      </select>
      <div className="network">
        <div>
          <b>
            #{r.id} · {label(r.place)}
          </b>
          <p dir="auto">{r.text}</p>
          <small>
            {r.disaster} · {r.status}
          </small>
        </div>
        <div className="edges">
          {links.map((l) => (
            <button
              className={selected === l ? "chosen" : ""}
              key={l.name}
              onClick={() => focus(l.name)}
            >
              {l.name}
              <b>{l.value?.toFixed(3) ?? "—"}</b>
            </button>
          ))}
        </div>
      </div>
      <div className="entry">
        <b>{selected.name}</b>
        <p dir="auto">{selected.detail}</p>
        {selected.record && (
          <button className="link" onClick={() => inspect(selected.record)}>
            Inspect report
          </button>
        )}
      </div>
      <small>
        Lines show metadata relationships. Dashes mean unscored. Related
        verified reports start in dictionary order. Cosines measure similarity,
        never certainty. Check meaning and negation before linking.
      </small>
      <ParamAction
        job={related}
        title="Score related reports"
        local="Compares original messages using Param 2."
      />
      <ParamAction
        job={category}
        title="Score resource categories"
        local="Compare all five categories."
      />
      {r.status === "Verified" && r.sent < r.qty && (
        <ParamAction
          job={suppliers}
          title="Score suppliers"
          local="Only eligible centres within 15 km."
        />
      )}
    </section>
  );
}
export function Ledger({ d, cloud, inspect }) {
  const [q, filter] = useState("");
  return (
    <section className="card stack">
      <div className="eyebrow">
        <Database /> SQLITE · REVISION {d.rev}
      </div>
      <h2>Workspace records</h2>
      <div className="tiles">
        {Object.entries({
          ...d.counts,
          vector_cache: cloud?.entries ?? "—",
        }).map(([k, v]) => (
          <article key={k}>
            <small>{k.replaceAll("_", " ")}</small>
            <h2>{v}</h2>
          </article>
        ))}
      </div>
      {d.legacyCount > 0 && (
        <small>
          {d.legacyCount} earlier synthetic requests are preserved in the
          separate legacy workspace.
        </small>
      )}
      <small>
        Inventory counts centre and resource pairs. Matches store up to five
        local candidates per pending report. The vector cache is shared by this
        local installation.
      </small>
      <input
        placeholder="Filter by ID, action or actor"
        aria-label="Filter history"
        value={q}
        onChange={(e) => filter(e.target.value)}
      />
      <div className="routes">
        {d.events
          .filter((e) =>
            (e.text + " " + (e.actor || "Simulation"))
              .toLowerCase()
              .includes(q.toLowerCase()),
          )
          .map((e, i) => {
            const r = d.reports.find(
              (r) => r.id === Number(e.text.match(/#(\d+)/)?.[1]),
            );
            return (
              <article key={i} className="entry">
                <small>
                  {e.actor || "Simulation"} ·{" "}
                  {new Date(e.time).toLocaleString()}
                </small>
                {r ? (
                  <button className="link" onClick={() => inspect(r)}>
                    {e.text}
                  </button>
                ) : (
                  e.text
                )}
              </article>
            );
          })}
      </div>
    </section>
  );
}
