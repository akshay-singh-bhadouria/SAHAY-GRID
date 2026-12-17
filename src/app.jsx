import { Access, LanguagePicker } from "./portal.jsx";
import { Heatmap, Flow, Scenario, Intelligence, Ledger } from "./insights.jsx";
import { copy, translations, locale } from "./languages.mjs";
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  Map as MapIcon,
  Files,
  ShieldCheck,
  Boxes,
  FlaskConical,
  History,
  ChevronRight,
  PanelLeft,
  Search,
  Moon,
  Sun,
  Bell,
  Languages,
  Plus,
  MapPin,
  ChevronDown,
  Menu,
  X,
  ArrowRight,
  Maximize2,
  Droplets,
  Utensils,
  Cross,
  Tent,
  BedDouble,
  TriangleAlert,
  PackageCheck,
  ClipboardList,
  Warehouse,
  Check,
  RefreshCw,
  Layers,
  LocateFixed,
  GitMerge,
  Radio,
  ArrowUpRight,
  Activity,
  Filter,
  Link2,
  CheckCircle2,
} from "lucide-react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

import { MarkerClusterGroup } from "leaflet.markercluster";
import "@fontsource-variable/inter/index.css";
import "@fontsource/noto-sans-devanagari/devanagari-400.css";
import "@fontsource/noto-sans-bengali/bengali-400.css";
import "@fontsource/noto-sans-tamil/tamil-400.css";
import "@fontsource/noto-sans-telugu/telugu-400.css";
import {
  goods,
  units,
  places,
  label,
  score,
  candidates,
  sharedConcepts,
  plan,
  offer,
  evaluate,
} from "./core.mjs";
import "./style.css";
import "@fontsource/noto-sans-gujarati/gujarati-400.css";
import "@fontsource/noto-sans-kannada/kannada-400.css";
import "@fontsource/noto-sans-malayalam/malayalam-400.css";
import "@fontsource/noto-sans-gurmukhi/gurmukhi-400.css";
import "./portal.css";
import { evaluateMatches } from "./evaluation.mjs";
const pages = [
  "Command centre",
  "Relief map",
  "Reports",
  "Verification",
  "Resource allocation",
  "Evaluation lab",
  "Activity log",
  "Relationship explorer",
  "Scenario lab",
  "Database",
];
const icons = [
  LayoutDashboard,
  MapIcon,
  Files,
  ShieldCheck,
  Boxes,
  FlaskConical,
  History,
  Radio,
  Activity,
  Layers,
];
const items = [Droplets, Utensils, Cross, BedDouble, Tent];
const fmt = (n) => n.toLocaleString("en-IN"),
  age = (t) => {
    let m = Math.floor((Date.now() - t) / 60000);
    return m < 1
      ? "Just now"
      : m < 60
        ? m + " min ago"
        : m < 1440
          ? Math.floor(m / 60) + " hr ago"
          : Math.floor(m / 1440) + " d ago";
  };
const lang = (t) =>
  /[\u0b80-\u0bff]/.test(t)
    ? "ta"
    : /[\u0c00-\u0c7f]/.test(t)
      ? "te"
      : /[\u0980-\u09ff]/.test(t)
        ? "bn"
        : /[\u0900-\u097f]/.test(t)
          ? "hi"
          : "en";

const open = (r) => r.status === "Verified" && r.qty > r.sent;
const summary = ({ reports, centres }) =>
  goods.map((g, i) => {
    let demand = reports.reduce(
        (a, r) => a + (open(r) && r.item === i ? r.qty - r.sent : 0),
        0,
      ),
      stock = centres.reduce((a, s) => a + s.stock[i], 0);
    return { demand, stock, g, i, gap: Math.max(demand - stock, 0) };
  });
function Select({ options, value, onChange, title, ...props }) {
  return (
    <span className="select">
      <select
        aria-label={title}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        {...props}
      >
        {options.map((k) => (
          <option key={k} value={k}>
            {label(k)}
          </option>
        ))}
      </select>
      <ChevronDown size={15} />
    </span>
  );
}
function Modal({ title, close, children }) {
  const ref = useRef();
  useEffect(() => {
    let el = ref.current;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <header>
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
function Card({ title, action, children, cls = "" }) {
  return (
    <section className={"card " + cls}>
      <header>
        <h2>{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}
function Empty({ children }) {
  return (
    <p className="empty">{children || "No records match these filters."}</p>
  );
}
function Pages({ rows, render, n = 8, headers }) {
  let [page, set] = useState(0),
    p = Math.min(page, Math.max(0, Math.ceil(rows.length / n) - 1)),
    slice = rows.slice(p * n, p * n + n).map(render);
  return !rows.length ? (
    <Empty />
  ) : (
    <>
      {headers ? (
        <div className="table" tabIndex="0">
          <table>
            <thead>
              <tr>
                {headers.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {slice.map((row) =>
                React.cloneElement(
                  row,
                  {},
                  React.Children.toArray(row.props.children).map((cell, i) =>
                    React.cloneElement(cell, { "data-label": headers[i] }),
                  ),
                ),
              )}
            </tbody>
          </table>
        </div>
      ) : (
        slice
      )}
      {rows.length > n && (
        <footer>
          <button disabled={!p} onClick={() => set(p - 1)}>
            Previous
          </button>
          {p + 1} / {Math.ceil(rows.length / n)}
          <button
            disabled={(p + 1) * n >= rows.length}
            onClick={() => set(p + 1)}
          >
            Next
          </button>
        </footer>
      )}
    </>
  );
}
function ReliefMap({ d, area, full, inspect, allocate }) {
  const node = useRef(),
    map = useRef(),
    [layers, set] = useState([true, true, true, true, true, true]),
    [show, toggle] = useState(false);
  const keys = [
    "Requests",
    "Supply centres",
    "Verified clusters",
    "Proposed links",
    "Shortages",
    "Reserved routes",
  ];
  useEffect(() => {
    let m = (map.current = L.map(node.current, {
      minZoom: 11,
      maxZoom: 15,
      zoomAnimation: false,
      fadeAnimation: false,
      zoomSnap: 0.25,
      scrollWheelZoom: !!full,
      attributionControl: false,
      maxBounds: [
        [22.3, 87.95],
        [22.91, 88.75],
      ],
    }).setView([22.575, 88.36], 12));
    L.control
      .attribution({ prefix: false })
      .addAttribution(
        '<a href="https://openfreemap.org/">OpenFreeMap</a> © OpenMapTiles · <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      )
      .addTo(m);
    const base = L.gridLayer({
      tileSize: 256,
      minNativeZoom: 11,
      maxNativeZoom: 11,
    });

    base.createTile = ({ x, y }) => {
      let tile = document.createElement("div");
      tile.className = "basetile";
      if (x >= 1524 && x <= 1528 && y >= 890 && y <= 893)
        tile.style.backgroundImage = "url(/" + x + "-" + y + ".svg)";
      else tile.textContent = "Outside local coverage";
      return tile;
    };
    base.addTo(m);
    function fit() {
      m.invalidateSize();
      if (places[area]) {
        m.setView(places[area], 13, { animate: false });
        return;
      }
      m.setView(
        [22.575, 88.36],
        Math.min(
          full ? 12.75 : 12.25,
          Math.max(10.75, Math.log2(m.getSize().x / 620) + 12.25),
          Math.log2(m.getSize().y / 320) + (full ? 11.55 : 11.3),
        ),
        { animate: false },
      );
    }
    let ro = new ResizeObserver(fit);
    ro.observe(node.current);
    fit();
    m.home = fit;
    return () => {
      ro.disconnect();
      m.remove();
    };
  }, []);
  useEffect(() => {
    let m = map.current,
      group = L.layerGroup().addTo(m);
    const clusters = new MarkerClusterGroup({
      maxClusterRadius: 30,
      animate: false,
      showCoverageOnHover: false,
      iconCreateFunction: (c) =>
        L.divIcon({
          className: "count",
          html: String(c.getChildCount()),
          iconSize: [32, 32],
        }),
    });
    group.addLayer(clusters);

    for (let [name, point] of Object.entries({
      ...places,
      Kolkata: [22.558, 88.342],
    }).sort(
      ([a], [b]) =>
        [
          "Kolkata",
          "Howrah",
          "Salt Lake",
          "Ballygunge",
          "DumDum",
          "Behala",
          "Bally",
        ].indexOf(b) -
        [
          "Kolkata",
          "Howrah",
          "Salt Lake",
          "Ballygunge",
          "DumDum",
          "Behala",
          "Bally",
        ].indexOf(a),
    )) {
      if (
        ![
          "Kolkata",
          "Howrah",
          "Salt Lake",
          "Ballygunge",
          "DumDum",
          "Behala",
          "Bally",
          "New Town",
          "GardenReach",
          "Baranagar",
          "Jadavpur",
          "Rajpur",
          "Santragachi",
          "Tollygunge",
        ].includes(name)
      )
        continue;
      L.marker([point[0] - (name === "Kolkata" ? 0 : 0.009), point[1]], {
        interactive: false,
        keyboard: false,
        pane: "overlayPane",
        icon: L.divIcon({
          className: "place " + (name === "Kolkata" ? "city" : ""),
          iconSize: [100, 16],
          html: label(name),
        }),
      }).addTo(group);
    }
    function pin(place, type, name, click) {
      if (!layers[type]) return;
      const path = [
        "M12 6v8M12 18v.3",
        "M4 19V9l8-5 8 5v10H4 M8 19v-7h8v7",
        "M5 12l5 5 9-10",
      ][type];
      const marker = L.marker(places[place], {
        title: name,
        icon: L.divIcon({
          className: "pin p" + type,
          iconSize: [30, 30],
          html: '<svg viewBox="0 0 24 24"><path d="' + path + '"/></svg>',
        }),
      });
      marker.bindTooltip(name).on("click", click);
      clusters.addLayer(marker);
    }
    d.centres.forEach((s) =>
      pin(s.place, 1, label(s.place) + " supply centre", () =>
        allocate(null, s),
      ),
    );
    const requests = d.reports.filter(open);
    if (layers[5])
      for (const a of d.allocations.filter((x) => !x.fulfilled)) {
        const r = d.reports.find((x) => x.id === a.id);
        if (r)
          L.polyline([places[r.place], places[a.centre]], {
            color: "#3564d8",
            weight: 2,
          })
            .bindTooltip(
              "Reserved · #" + r.id + " · " + a.qty + " " + units[a.item],
            )
            .on("click", () => inspect(r))
            .addTo(group);
      }
    for (let r of requests) {
      const shortage =
        r.qty -
        r.sent -
        d.transfers.filter((t) => t.id === r.id).reduce((n, t) => n + t.qty, 0);
      if (shortage > 0 && layers[4])
        L.circleMarker(places[r.place], {
          radius: 21,
          color: "#bc2929",
          weight: 2,
          fillOpacity: 0.12,
        })
          .bindTooltip(shortage + " " + units[r.item] + " uncovered · #" + r.id)
          .on("click", () => inspect(r))
          .addTo(group);
      const merged = d.reports.some((x) => x.parent === r.id);
      pin(
        r.place,
        merged ? 2 : 0,
        label(r.place) + " · " + goods[r.item] + " · #" + r.id,
        () => inspect(r),
      );
    }
    if (layers[3])
      for (let t of full ? d.transfers : d.transfers.slice(0, 5)) {
        L.polyline([places[t.to], places[t.from]], {
          dashArray: "6 7",
          color: "#0d9488",
          weight: 2.5,
        })
          .bindTooltip(
            "Proposed · #" +
              t.id +
              " · " +
              t.qty +
              " " +
              units[t.item] +
              " from " +
              label(t.from),
          )
          .on("click", () => allocate(requests.find((r) => r.id === t.id)))
          .addTo(group);
      }
    return () => group.remove();
  }, [d, layers, full]);
  return (
    <>
      <div className="mapwrap">
        <div className="map" ref={node} />
        <div className="tools">
          <button
            title="Map layers"
            aria-expanded={show}
            onClick={() => toggle(!show)}
          >
            <Layers />
          </button>
          <button title="Reset map view" onClick={() => map.current.home()}>
            <LocateFixed />
          </button>
        </div>
        {show && (
          <div className="layerbox">
            {keys.map((k, i) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={layers[i]}
                  onChange={() => set(layers.map((b, j) => (i === j ? !b : b)))}
                />
                {k}
              </label>
            ))}
          </div>
        )}
      </div>
      <div className="legend">
        {keys.map((k, i) => (
          <button
            key={k}
            aria-pressed={layers[i]}
            onClick={() => set(layers.map((b, j) => (i === j ? !b : b)))}
          >
            <i className={"p" + i} />
            {k}
          </button>
        ))}
      </div>
    </>
  );
}
function best(r, centres) {
  return [...centres].sort(
    (a, b) =>
      Number(offer(r, a).reason !== "Eligible") -
        Number(offer(r, b).reason !== "Eligible") ||
      offer(r, a).km - offer(r, b).km,
  );
}
function Metric({ title, value, Icon, color, data, click, detail }) {
  const points = data.map((v, i) => [
    (i * 96) / (data.length - 1),
    32 - (27 * v) / Math.max(1, ...data),
  ]);
  let path = points
    .map(([x, y], i) =>
      i ? "Q" + (x - 4) + " " + y + " " + x + " " + y : "M0 " + y,
    )
    .join(" ");
  return (
    <button
      title="Chart shows 12-hour counts over the past seven days"
      className="card metric"
      style={{ "--tone": color }}
      onClick={click}
    >
      <div className="row">
        <span className="symbol">
          <Icon />
        </span>
        {title}
      </div>
      <strong>{fmt(value)}</strong>
      <small>{detail}</small>
      <svg
        className="spark"
        viewBox="0 0 96 40"
        aria-label="Volume per 12 hours over seven days"
      >
        <defs>
          <linearGradient id={color.slice(1)} x2="0" y2="1">
            <stop stopColor={color} stopOpacity=".22" />
            <stop offset="1" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path fill={"url(" + color + ")"} d={path + " L96 40H0Z"} />
        <path
          d={path}
          fill="none"
          stroke={color}
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
const Language = React.createContext("en");
function Resource({ i }) {
  let l = React.useContext(Language);
  return <span lang={l}>{translations[l][i]}</span>;
}
function Shortages({ d, choose }) {
  let gaps = summary(d)
    .filter((x) => x.gap)
    .sort((a, b) => b.gap / b.demand - a.gap / a.demand);
  return (
    <div className="shortages">
      {!gaps.length && (
        <Empty>
          Stock covers total demand. Check delivery distances in allocation.
        </Empty>
      )}
      {gaps.map(({ i, g, gap, demand }) => {
        let Icon = items[i],
          tone = gap / demand > 0.55 ? "var(--red)" : "var(--orange)";
        return (
          <button key={g} onClick={() => choose(i)}>
            <span className="symbol">
              <Icon />
            </span>
            <div>
              <div className="between">
                <b>
                  <Resource i={i} />
                </b>
                <b style={{ color: tone }}>
                  {fmt(gap)} {units[i] === "litres" ? "L" : ""} short
                </b>
              </div>
              <div className="track">
                <div
                  style={{
                    width: (100 * gap) / demand + "%",
                    background: tone,
                  }}
                />
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
function Feed({ events, short }) {
  return (
    <div className="feed">
      {events.length ? (
        <Pages
          rows={short ? events.slice(0, 5) : events}
          n={10}
          render={(e, i) => {
            let Icon = {
              report: ClipboardList,
              supply: PackageCheck,
              review: ShieldCheck,
            }[e.kind];
            return (
              <div key={i} className={"row " + e.kind}>
                <span className="symbol">
                  <Icon />
                </span>
                <div>
                  {e.text} {e.actor && <small>{e.actor}</small>}
                  <small title={new Date(e.time).toLocaleString()}>
                    {short ? age(e.time) : new Date(e.time).toLocaleString()}
                  </small>
                </div>
              </div>
            );
          }}
        />
      ) : (
        <Empty />
      )}
    </div>
  );
}
function ReportList({ rows, inspect, short }) {
  return (
    <Pages
      rows={short ? rows.slice(0, 5) : rows}
      headers={[
        "Report",
        "Location",
        "Priority",
        short ? "Received" : "Status",
        "",
      ]}
      render={(r) => (
        <tr key={r.id}>
          <td>
            <button className="text" onClick={() => inspect(r)}>
              #{r.id} · <Resource i={r.item} />
            </button>
          </td>
          <td>{label(r.place)}</td>
          <td>
            <span className={"tag " + r.priority}>{r.priority}</span>
          </td>
          <td>
            {short
              ? age(r.time)
              : open(r) || r.status !== "Verified"
                ? r.status
                : "Covered"}
          </td>
          <td>
            <button className="link" onClick={() => inspect(r)}>
              {r.status === "Pending" ? "Review" : "View"}
              <ChevronRight size={14} />
            </button>
          </td>
        </tr>
      )}
    />
  );
}
function useParam(payload, revision) {
  const body = JSON.stringify(payload),
    key = body + "-" + revision;
  const [job, setJob] = useState(null);
  const current = job?.key === key ? job : null;
  async function run() {
    setJob({ key, loading: true });
    try {
      const res = await fetch("/api/semantic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });
      const result = await res.json();
      if (!res.ok) throw Error(result.error);
      if (revision && result.rev !== revision)
        throw Error("Data changed. Refresh and retry.");
      setJob({ key, ...result });
    } catch (e) {
      setJob({ key, error: e.message });
    }
  }
  return { run, clear: () => setJob(null), ...current };
}
function ParamAction({ job, title, local }) {
  return (
    <div className="param">
      <button
        type="button"
        className="outline"
        disabled={job.loading}
        onClick={job.scores ? job.clear : job.run}
      >
        <Radio />
        {job.loading
          ? "Comparing…"
          : job.scores
            ? "Clear Param 2 results"
            : title}
      </button>
      <small aria-live="polite">
        {job.error && <span className="bad">{job.error} </span>}
        {job.loading
          ? "Waiting for embeddings…"
          : job.scores
            ? (job.source || "Param 2") +
              " · cosine similarity · " +
              job.ms +
              " ms including cache reads"
            : local}
      </small>
    </div>
  );
}
function ReportForm({ save, busy }) {
  const l = React.useContext(Language),
    t = copy[l];
  let [i, set] = useState(0);
  const [text, edit] = useState("");
  const category = useParam({ action: "category", text });
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        let b = Object.fromEntries(new FormData(e.target));
        save({ ...b, item: i, qty: Number(b.qty), action: "add" });
      }}
    >
      <label>
        {t[8]}
        <small>{t[21]}</small>
        <small>
          Use fictional details only. Param 2 comparisons can send synthetic
          messages to BharatGen.
        </small>
        <textarea
          name="text"
          value={text}
          onChange={(e) => edit(e.target.value)}
          required
          maxLength={800}
          placeholder="Enter the original message in any language"
        />
      </label>
      {text.trim() && (
        <>
          <ParamAction
            job={category}
            title="Suggest resource with Param 2"
            local="Review the ranked categories and select the correct resource. You can always choose manually."
          />
          {category.scores && (
            <div className="wrap row">
              {Object.entries(category.scores)
                .sort((a, b) => b[1] - a[1])
                .map(([k, v]) => (
                  <button
                    type="button"
                    className={i === +k ? "primary" : "outline"}
                    key={k}
                    onClick={() => set(+k)}
                  >
                    {translations[l][k]} · {v.toFixed(3)}
                  </button>
                ))}
            </div>
          )}
        </>
      )}
      <label>
        {t[9]}
        <Select
          title="Location"
          name="place"
          options={Object.keys(places).sort()}
          onChange={() => {}}
        />
      </label>
      <div className="pair">
        <label>
          {t[10]}
          <select
            aria-label="Resource"
            value={goods[i]}
            onChange={(e) => set(goods.indexOf(e.target.value))}
          >
            {goods.map((g, k) => (
              <option key={g} value={g}>
                {translations[l][k]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t[11]} ({units[i]})
          <input type="number" name="qty" required min="1" max="100000" />
        </label>
      </div>
      <label>
        {t[19]}
        <select name="disaster">
          <option>Flood relief</option>
          <option>Cyclone relief</option>
          <option>Temporary camp</option>
        </select>
      </label>
      <label>
        {t[20]}
        <Select
          title="Priority"
          options={["Normal", "High", "Critical"]}
          name="priority"
          onChange={() => {}}
        />
      </label>
      <button className="primary" disabled={busy}>
        {t[12]}
      </button>
    </form>
  );
}
function Review({ r, d, confirm, allocate }) {
  const [selected, choose] = useState(null);
  const job = useParam({ action: "duplicates", id: r.id }, d.rev);
  const pairs =
    r.status === "Pending" ? candidates(r, d.reports, job.scores) : [];
  const m = pairs.find((pair) => pair.x.id === selected) || pairs[0];
  const linked = d.reports.filter(
    (x) => x.parent === r.id || x.id === r.parent,
  );
  const pairLabel = (p) =>
    "#" +
    p.x.id +
    " · " +
    label(p.x.place) +
    " · " +
    p.sim.toFixed(2) +
    (p.eligible ? " · Eligible" : "");
  function detail(a) {
    return (
      <div className="box">
        <b>
          #{a.id} · {label(a.place)}
        </b>
        <small>{new Date(a.time).toLocaleString()}</small>
        <p lang={lang(a.text)} dir="auto">
          {a.text}
        </p>
        <small>{a.disaster}</small>
        <b>
          <Resource i={a.item} /> · {a.qty} {units[a.item]}
        </b>
        <small>
          {a.priority} · {a.status}
          {a.parent ? " · linked to #" + a.parent : ""}
        </small>
      </div>
    );
  }
  return (
    <div className="stack">
      {m && (
        <ParamAction
          job={{
            ...job,
            run: () => {
              choose(null);
              job.run();
            },
          }}
          title="Compare with Param 2"
          local="Local dictionary ranking · no model"
        />
      )}
      {r.matchMethod && (
        <small>
          Linked using {r.matchMethod} · {r.matchScore.toFixed(3)}
        </small>
      )}
      {m && (
        <label>
          Compare with verified report
          <Select
            title="Comparison report"
            options={pairs.map(pairLabel)}
            value={pairLabel(m)}
            onChange={(v) => choose(pairs.find((p) => pairLabel(p) === v).x.id)}
          />
        </label>
      )}
      <div className={m ? "pair" : ""}>
        {detail(r)}
        {m && detail(m.x)}
      </div>
      {!!linked.length && (
        <>
          <h3>Linked reports</h3>
          {linked.map((x) => (
            <div key={x.id}>{detail(x)}</div>
          ))}
        </>
      )}
      {m && (
        <>
          <h3>Match checks</h3>
          <small>
            Shared dictionary concepts ·{" "}
            {sharedConcepts(r.text, m.x.text).join(", ") || "None"}
          </small>
          <div>
            <span className={m.sim >= 0.45 ? "pass" : "bad"}>
              {m.sim >= 0.45 ? "Pass" : "Fail"}
            </span>{" "}
            {job.scores ? "Param 2 cosine" : "Dictionary overlap"}{" "}
            <b>{m.sim.toFixed(3)}</b> · minimum 0.45
          </div>
          <div>
            <span className={m.km <= 5 ? "pass" : "bad"}>
              {m.km <= 5 ? "Pass" : "Fail"}
            </span>{" "}
            Geographic distance <b>{m.km.toFixed(1)} km</b> · limit 5 km
          </div>
          <div>
            <span className={m.hours <= 24 ? "pass" : "bad"}>
              {m.hours <= 24 ? "Pass" : "Fail"}
            </span>{" "}
            Time difference <b>{m.hours.toFixed(1)} hr</b> · limit 24 hr
          </div>
          <div>
            {r.item === m.x.item ? "Same resource" : "Different resources"}.{" "}
            {m.eligible
              ? "All rules pass. Check whether both messages describe the same need."
              : "Check event, remaining demand, negation, location, category, time and score. Linking is disabled."}
          </div>
          <small>
            {job.scores
              ? "The model compares the original messages. Shared terms above are a separate dictionary check."
              : "Local cosine uses words and dictionary concepts."}{" "}
            Scores are not probabilities.
          </small>
        </>
      )}
      {r.status === "Pending" ? (
        <div className="row wrap decisions">
          <button
            className="danger"
            onClick={() =>
              confirm("Reject report", "Exclude this report from demand.", {
                action: "Rejected",
                id: r.id,
              })
            }
          >
            Reject
          </button>
          {m && (
            <button
              className="outline"
              disabled={!m.eligible || job.loading}
              onClick={() =>
                confirm(
                  "Link duplicate",
                  "Keep #" +
                    m.x.id +
                    " as the sole request. Quantities will not be added.",
                  {
                    action: "Duplicate",
                    id: r.id,
                    parent: m.x.id,
                    method: job.scores ? "param2" : "dictionary",
                  },
                )
              }
            >
              Link duplicate
            </button>
          )}
          <button
            className="primary"
            onClick={() =>
              confirm(
                "Approve request",
                "Add " + r.qty + " " + units[r.item] + " to verified demand.",
                { action: "Verified", id: r.id },
              )
            }
          >
            Approve separately
          </button>
        </div>
      ) : (
        r.status === "Verified" && (
          <>
            <div>
              {r.sent} allocated · {r.qty - r.sent} outstanding
            </div>
            {open(r) && (
              <button className="primary" onClick={() => allocate(r)}>
                Plan allocation
              </button>
            )}
          </>
        )
      )}
    </div>
  );
}

function useCloudStatus(now, open) {
  const [state, set] = useState(null);
  const [attempt, reload] = useState(0);
  useEffect(() => {
    let active = true;
    fetch("/api/bharatgen/status", {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    })
      .then((res) => {
        if (!res.ok) throw Error();
        return res.json();
      })
      .then((result) => {
        if (active) set(result);
      })
      .catch(() => {
        if (active) set({ error: true });
      });
    return () => {
      active = false;
    };
  }, [attempt, now, open]);
  return [
    state,
    () => {
      set(null);
      reload((n) => n + 1);
    },
  ];
}

function CloudStatus({ state, refresh }) {
  const probe = useParam({ action: "probe" });
  return (
    <div className="stack">
      <h3>
        Param 2 Embedding ·{" "}
        {state?.error ? "Unavailable" : state?.connection || "Checking"}
      </h3>
      <p>
        Param 2 actions send uncached text to BharatGen. Reports are simulated.
        Local dictionary checks run independently.
      </p>
      <div aria-live="polite">
        {!state
          ? "Reading local configuration…"
          : state.error
            ? "Configuration unavailable. Check the local server and retry."
            : [
                ["API key", "hasKey"],
                ["Endpoint", "hasEndpoint"],
                ["Model identifier", "hasModel"],
                ["Authentication header", "hasHeader"],
                ["Authentication scheme", "hasScheme"],
              ].map(([name, k]) => (
                <div className="between configRow" key={name}>
                  {name}
                  <b>{state[k] ? "Present" : "Unset"}</b>
                </div>
              ))}
      </div>
      <small>
        {state?.entries ?? 0} cached vectors · {state?.hits ?? 0} cache hits
        since start. Settings indicate presence only.
      </small>
      <button disabled={!state} className="outline" onClick={refresh}>
        <RefreshCw />
        Refresh local status
      </button>
      <button
        className="primary"
        disabled={probe.loading}
        onClick={async () => {
          await probe.run();
          refresh();
        }}
      >
        {probe.loading ? "Testing…" : "Test live connection"}
      </button>
      <div role="status">
        {state?.reason || probe.error}
        {state?.dimension && (
          <span>
            Validated {state.dimension} dimensions · {state.ms} ms ·{" "}
            {new Date(state.at).toLocaleString()}
          </span>
        )}
      </div>
    </div>
  );
}
function Receipt({ d, confirm }) {
  const [item, select] = useState(0),
    [place, choose] = useState(d.centres[0].place);
  const before = d.centres.find((c) => c.place === place).stock[item];
  return (
    <details className="receipt">
      <summary>Receive stock</summary>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const qty = Number(new FormData(e.currentTarget).get("received"));
          confirm(
            "Confirm receipt",
            "Add " +
              fmt(qty) +
              " " +
              units[item] +
              " at " +
              label(place) +
              "? Stock will change from " +
              fmt(before) +
              " to " +
              fmt(before + qty) +
              ".",
            { action: "receive", place, qty, item },
          );
        }}
      >
        <div className="pair">
          <label>
            Receiving centre
            <Select
              title="Receiving centre"
              options={d.centres.map((c) => c.place)}
              value={place}
              onChange={choose}
            />
          </label>
          <label>
            Received resource
            <Select
              title="Received resource"
              options={goods}
              value={goods[item]}
              onChange={(v) => select(goods.indexOf(v))}
            />
          </label>
        </div>
        <label>
          Quantity received ({units[item]})
          <input name="received" type="number" min="1" max="100000" required />
        </label>
        <button className="primary">Review receipt</button>
      </form>
    </details>
  );
}
function NetworkPlan({ d, confirm }) {
  const [item, select] = useState(0);
  const transfers = plan(d).filter((t) => t.item === item);
  const total = transfers.reduce((sum, t) => sum + t.qty, 0);
  const { demand, stock } = summary(d)[item];
  return (
    <Card
      title="Network allocation plan"
      action={
        <Select
          title="Plan resource"
          options={goods}
          value={goods[item]}
          onChange={(v) => select(goods.indexOf(v))}
        />
      }
    >
      <div className="stack">
        <p>
          Across all areas, critical requests come first, followed by high and
          normal priority. Within each group, older requests come first. Each
          request draws from the nearest available centres within 15 km.
        </p>
        <div className="box">
          <div className="between">
            <b>
              {fmt(total)} of {fmt(demand)} {units[item]} proposed
            </b>
            <span>{fmt(demand - total)} short</span>
          </div>
          <div className="track big">
            <div
              style={{
                background: "var(--teal)",
                width: (demand ? (100 * total) / demand : 0) + "%",
              }}
            />
          </div>
          <small>
            Network stock after approval · {fmt(stock - total)} {units[item]}
          </small>
        </div>
        {total > 0 ? (
          <button
            className="primary"
            onClick={() =>
              confirm(
                "Approve network plan",
                "Record all " +
                  transfers.length +
                  " proposed transfers of " +
                  goods[item].toLowerCase() +
                  " across all pages? This deducts " +
                  fmt(total) +
                  " " +
                  units[item] +
                  " from stock and leaves " +
                  fmt(demand - total) +
                  " outstanding.",
                { action: "plan", item },
              )
            }
          >
            Review all {transfers.length} transfers
          </button>
        ) : (
          <Empty>
            {demand
              ? "No stock is available within range of the remaining requests."
              : "All verified demand for this resource is covered."}
          </Empty>
        )}
      </div>
      {total > 0 && (
        <Pages
          key={item}
          rows={transfers}
          headers={[
            "Request",
            "Priority",
            "Centre",
            "Distance",
            "Stock before → after",
            "Send",
            "Still needed",
          ]}
          render={(t) => (
            <tr key={t.id + t.from}>
              <td>
                #{t.id} · {label(t.to)}
              </td>
              <td>
                <span className={"tag " + t.priority}>{t.priority}</span>
              </td>
              <td>{label(t.from)}</td>
              <td>{t.km.toFixed(1)} km</td>
              <td>
                {t.stock} → {t.stock - t.qty}
              </td>
              <td>{t.qty}</td>
              <td>{t.remaining}</td>
            </tr>
          )}
        />
      )}
    </Card>
  );
}
function Allocation({ d, initial, confirm }) {
  const rows = d.reports.filter(open),
    [filter, set] = useState(
      initial?.item != null ? goods[initial.item] : "All resources",
    ),
    [id, pick] = useState(initial?.id);
  let list = rows.filter(
      (r) => filter === "All resources" || goods[r.item] === filter,
    ),
    r = list.find((r) => r.id === id) || list[0];
  const supplierJob = useParam({ action: "suppliers", id: r?.id }, d.rev);
  const ranking = supplierJob.scores;
  const name = (x) =>
    "#" + x.id + " · " + label(x.place) + " · " + goods[x.item];
  return (
    <>
      <Card title="Allocation planner">
        <div className="stack">
          <div className="pair">
            <label>
              Resource
              <Select
                title="Resource filter"
                options={["All resources", ...goods]}
                value={filter}
                onChange={set}
              />
            </label>
            {r && (
              <label>
                Verified request
                <Select
                  title="Verified request"
                  options={list.map(name)}
                  value={name(r)}
                  onChange={(v) => pick(list.find((x) => name(x) === v).id)}
                />
              </label>
            )}
          </div>
          {r ? (
            <>
              <div className="box">
                <b>
                  {r.qty - r.sent} {units[r.item]} outstanding
                </b>{" "}
                · {r.sent} of {r.qty} allocated
                <p lang={lang(r.text)}>{r.text}</p>
              </div>
              <small>
                {ranking
                  ? "Eligible centres ranked by Param 2 similarity to stocked resource lists."
                  : "Nearest eligible centre first."}{" "}
                Proposals use available stock up to the outstanding need within
                15 km straight-line distance.
              </small>
              <ParamAction
                job={supplierJob}
                title="Discover suppliers with Param 2"
                local="Only eligible centres are compared. The network plan always uses priority and distance."
              />
            </>
          ) : (
            <Empty>No outstanding requests for this resource.</Empty>
          )}
        </div>
        {r && (
          <Pages
            headers={[
              "Supply centre",
              "Distance",
              "Eligibility",
              "Stock before → after",
              "Proposed",
              "Still needed",
              "",
            ]}
            rows={
              ranking
                ? best(r, d.centres).sort(
                    (a, b) =>
                      (ranking[b.place] ?? -2) - (ranking[a.place] ?? -2),
                  )
                : best(r, d.centres)
            }
            render={(s) => {
              let { km, reason, qty, stock } = offer(r, s),
                ok = reason === "Eligible";
              if (!ok) qty = 0;
              return (
                <tr key={s.place}>
                  <td>
                    {label(s.place)}
                    {ranking?.[s.place] != null && (
                      <small>Cosine {ranking[s.place].toFixed(3)}</small>
                    )}
                  </td>
                  <td>{km.toFixed(1)} km</td>
                  <td>{reason}</td>
                  <td>
                    {stock} → {stock - qty}
                  </td>
                  <td>{qty}</td>
                  <td>{r.qty - r.sent - qty}</td>
                  <td>
                    <button
                      className="link"
                      disabled={!ok}
                      onClick={() =>
                        confirm(
                          "Confirm allocation",
                          "Send " +
                            qty +
                            " " +
                            units[r.item] +
                            " from " +
                            label(s.place) +
                            " to " +
                            name(r) +
                            "? Stock will change from " +
                            stock +
                            " to " +
                            (stock - qty) +
                            ". Remaining need will be " +
                            (r.qty - r.sent - qty) +
                            ".",
                          { action: "allocate", id: r.id, place: s.place, qty },
                        )
                      }
                    >
                      Allocate
                    </button>
                  </td>
                </tr>
              );
            }}
          />
        )}
      </Card>
      <NetworkPlan d={d} confirm={confirm} />
      <Card title="Inventory by centre">
        {d.centres.length > 0 && <Receipt d={d} confirm={confirm} />}
        <Pages
          rows={d.centres}
          headers={[
            "Supply centre",
            ...goods.map((g, i) => g + (i === 0 ? " (L)" : "")),
          ]}
          render={(s) => (
            <tr key={s.place}>
              <td>{label(s.place)}</td>
              {s.stock.map((v, i) => (
                <td key={i}>{v}</td>
              ))}
            </tr>
          )}
        />
      </Card>
      <Card title="Allocation history">
        <Pages
          rows={d.allocations}
          headers={[
            "Request",
            "Centre",
            "Resource",
            "Quantity",
            "Stock change",
            "Date",
          ]}
          render={(a, i) => (
            <tr key={i}>
              <td>#{a.id}</td>
              <td>{label(a.centre)}</td>
              <td>
                <Resource i={a.item} />
              </td>
              <td>{a.qty}</td>
              <td>
                {a.stock} → {a.stock - a.qty}
              </td>
              <td>
                {new Date(a.time).toLocaleString()}
                <small>
                  {a.fulfilled
                    ? "Fulfilled"
                    : a.accepted
                      ? "Accepted"
                      : "Reserved"}
                </small>
              </td>
            </tr>
          )}
        />
      </Card>
    </>
  );
}
function Benchmark({ report }) {
  const [view, change] = useState("Retrieval");
  if (!report)
    return (
      <Card title="Competition benchmark">
        <Empty>NOT EVALUATED · Run npm run benchmark and reopen the lab.</Empty>
      </Card>
    );
  const pct = (n) => (n == null ? "Undefined" : (n * 100).toFixed(2) + "%");
  const methods = {
    keyword: "Keywords",
    dictionary: "Dictionary + rules",
    param2: "Param 2",
    hybrid: "Param 2 + rules",
  };
  return (
    <Card
      title="Competition benchmark"
      action={
        <Select
          title="Benchmark view"
          options={[
            "Retrieval",
            "Duplicate detection",
            "Resource matching",
            "Allocation scale",
          ]}
          value={view}
          onChange={change}
        />
      }
    >
      <div className="stack">
        <small>
          Synthetic benchmark · {new Date(report.generated).toLocaleString()} ·{" "}
          {report.runtime}
        </small>
        <p>
          {view === "Retrieval"
            ? "24 queries in seven language groups against eight English records. Rules exclude three distractors by range, time or stock. Timing covers ranking only."
            : view === "Resource matching"
              ? "24 queries rank five resource categories. Seven supplier queries require water and a second item. Only centres with water within 15 km are ranked. Timing includes cache reads and cloud calls."
              : view === "Duplicate detection"
                ? "16 labelled pairs at a fixed 0.45 cutoff. Rules additionally check item, distance and age."
                : "Six simulated centres. Ten local planning runs per size. One plan per size was replayed to check stock, demand, distance and status."}
        </p>
        <small>
          Param 2 ·{" "}
          {report.cloud.status === "validated"
            ? report.cloud.dimension +
              " dimensions · " +
              report.cloud.network.n +
              " cloud requests · median " +
              report.cloud.network.medianMs +
              " ms · p95 " +
              report.cloud.network.p95Ms +
              " ms"
            : "NOT EVALUATED · " + report.cloud.reason}
        </small>
        <small>
          These results describe a small simulation. Field performance has not
          been evaluated.
        </small>
      </div>
      {view === "Resource matching" ? (
        <Pages
          rows={[
            ["category", "Category matching", 24],
            ["suppliers", "Supplier discovery", 7],
          ]}
          headers={[
            "Workflow",
            "Test cases",
            "Top-1",
            "Median (ms)",
            "p95 (ms)",
          ]}
          render={([key, name, count]) => {
            const result = report.workflows?.[key];
            return (
              <tr key={key}>
                <td>{name}</td>
                <td>{count}</td>
                <td>{result ? pct(result.accuracy) : "NOT EVALUATED"}</td>
                <td>{result?.latency.medianMs ?? "—"}</td>
                <td>{result?.latency.p95Ms ?? "—"}</td>
              </tr>
            );
          }}
        />
      ) : view === "Allocation scale" ? (
        <Pages
          rows={report.allocation}
          headers={[
            "Reports",
            "Transfers",
            "Violations",
            "Median (ms)",
            "p95 (ms)",
          ]}
          render={(r) => (
            <tr key={r.requests}>
              <td>{fmt(r.requests)}</td>
              <td>{fmt(r.transfers)}</td>
              <td>{r.violations}</td>
              <td>{r.medianMs}</td>
              <td>{r.p95Ms}</td>
            </tr>
          )}
        />
      ) : (
        <Pages
          rows={Object.entries(methods)}
          headers={
            view === "Retrieval"
              ? ["Method", "Top-1", "MRR", "Median (ms)", "p95 (ms)"]
              : ["Method", "Accuracy", "Precision", "Recall", "F1"]
          }
          render={([key, name]) => {
            const m = report.methods[key],
              r = m?.retrieval,
              x = m?.duplicates;
            const cells = !m
              ? ["NOT EVALUATED", "—", "—", "—"]
              : view === "Retrieval"
                ? [pct(r.accuracy), r.mrr, r.ranking.medianMs, r.ranking.p95Ms]
                : [x.accuracy, x.precision, x.recall, x.f1].map(pct);
            return (
              <tr key={key}>
                <td>{name}</td>
                {cells.map((value, i) => (
                  <td key={i}>{value}</td>
                ))}
              </tr>
            );
          }}
        />
      )}
    </Card>
  );
}
function Lab() {
  const [report, loadReport] = useState(null);
  useEffect(() => {
    fetch("/benchmark.json")
      .then((r) => (r.ok ? r.json() : null))
      .then(loadReport)
      .catch(() => loadReport(null));
  }, []);
  const [threshold, adjust] = useState(0.45);
  const pairs = evaluateMatches(threshold);
  const percent = (v) =>
    v === null ? "Undefined" : (v * 100).toFixed(1) + "%";
  let [metric, set] = useState("Top-1 accuracy"),
    [filter, choose] = useState("All languages");
  let names = [
      "All languages",
      "English",
      "Hindi",
      "Bengali",
      "Marathi",
      "Tamil",
      "Telugu",
      "Hinglish",
    ],
    f = (r) => filter === names[0] || r.language === filter;
  let results = [false, true].map((x) => evaluate(x).filter(f));
  function download() {
    const payload = {
      method: "Local dictionary and word overlap",
      bharatgen: report?.cloud.status || "NOT EVALUATED",
      competition: report,
      retrieval: {
        language: filter,
        baseline: results[0],
        dictionary: results[1],
      },
      duplicateSimulation: pairs,
    };
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      }),
    );
    link.download = "sahay-evaluation.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  return (
    <>
      <Benchmark report={report} />
      <Heatmap report={report} />
      <Card
        title="Local dictionary comparison"
        action={
          <Select
            options={names}
            title="Language"
            value={filter}
            onChange={choose}
          />
        }
      >
        <div className="stack">
          <p>
            {results[0].length} hand-labelled queries against five English
            relief messages. This separate local test excludes the three
            distractors. Real-world performance remains <b>NOT EVALUATED</b>.
          </p>
          <Select
            title="Evaluation metric"
            value={metric}
            options={["Top-1 accuracy", "Mean reciprocal rank"]}
            onChange={set}
          />
          {results.map((rows, i) => {
            let v =
              rows.reduce(
                (s, x) =>
                  s +
                  (metric === "Top-1 accuracy"
                    ? Number(x.rank === 1)
                    : x.rank
                      ? 1 / x.rank
                      : 0),
                0,
              ) / rows.length;
            return (
              <div key={i}>
                <div className="between">
                  <b>
                    {i
                      ? "Multilingual dictionary + words"
                      : "Word overlap baseline"}
                  </b>
                  <b>
                    {metric === "Top-1 accuracy"
                      ? (v * 100).toFixed(1) + "%"
                      : v.toFixed(3)}
                  </b>
                </div>
                <div className="track big">
                  <div
                    style={{
                      width: v * 100 + "%",
                      background: i ? "var(--teal)" : "#64748b",
                    }}
                  />
                </div>
              </div>
            );
          })}
          <small>
            Both methods use cosine similarity. Zero overlap returns no result.
            Ties follow document order.{" "}
            {metric === "Top-1 accuracy"
              ? "Accuracy counts correct first results."
              : "Reciprocal rank is one divided by the correct result’s position, or zero for a miss."}
          </small>
        </div>
      </Card>
      <Card
        title="Retrieval examples"
        action={
          <button className="outline" onClick={download}>
            Export evaluation JSON
          </button>
        }
      >
        <Pages
          headers={[
            "Query",
            "Expected",
            "Baseline",
            "Multilingual",
            "Target rank",
          ]}
          key={filter}
          rows={results[1]}
          n={12}
          render={(x, i) => (
            <tr key={x.q}>
              <td lang={x.language === "Marathi" ? "mr" : lang(x.q)}>
                {x.q}
                <small>{x.language}</small>
              </td>
              <td>{x.target}</td>
              <td>{results[0][i].top}</td>
              <td>{x.top}</td>
              <td>{x.rank || "Miss"}</td>
            </tr>
          )}
        />
      </Card>
      <Card title="Local dictionary duplicate experiment">
        <div className="stack">
          <p>
            All {pairs.examples.length} synthetic pairs start in Howrah. A match
            requires the same resource, a distance up to 5 km and a gap up to 24
            hours. This experiment only changes the similarity cutoff here. The
            review queue uses 0.45.
          </p>
          <label>
            Similarity cutoff · {threshold.toFixed(2)}
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={threshold}
              onChange={(e) => adjust(Number(e.target.value))}
            />
          </label>
          <div aria-live="polite" className="box">
            <div className="between">
              <b>Precision {percent(pairs.precision)}</b>
              <b>Recall {percent(pairs.recall)}</b>
            </div>
            <p>
              {pairs.tp} correct links · {pairs.fp} false links · {pairs.fn}{" "}
              missed links
            </p>
            <small>
              Precision measures how often proposed links are correct. Recall
              measures how many labelled duplicates were found.
            </small>
          </div>
        </div>
        <Pages
          rows={pairs.examples}
          n={6}
          headers={[
            "First report",
            "Second report",
            "Distance",
            "Time",
            "Similarity",
            "Label",
            "Prediction",
          ]}
          render={(x, i) => (
            <tr key={i}>
              <td>
                {x.a}
                <small>{goods[x.item]}</small>
              </td>
              <td lang={lang(x.b)}>
                {x.b}
                <small>{goods[x.other]}</small>
              </td>
              <td>{x.km.toFixed(1)} km</td>
              <td>{x.hours} hr</td>
              <td>{x.sim.toFixed(2)}</td>
              <td>{x.expected ? "Link" : "Separate"}</td>
              <td className={x.predicted !== x.expected ? "bad" : ""}>
                {x.predicted ? "Link" : "Separate"}
              </td>
            </tr>
          )}
        />
      </Card>
    </>
  );
}
function SearchBox({ d, inspect, go }) {
  const [q, set] = useState("");
  const job = useParam({ action: "search", text: q.trim() }, d.rev);
  const query = q.trim().toLowerCase(),
    list = job.scores
      ? d.reports
          .map((r) => ({ r, v: job.scores[r.id] }))
          .sort((a, b) => b.v - a.v)
      : d.reports
          .map((r) => ({
            r,
            v:
              score(
                query,
                r.text + " " + goods[r.item] + " " + label(r.place),
              ) +
              ((
                "#" +
                r.id +
                " " +
                r.text +
                " " +
                label(r.place) +
                " " +
                goods[r.item]
              )
                .toLowerCase()
                .includes(query)
                ? 1
                : 0),
          }))
          .filter((x) => x.v)
          .sort((a, b) => b.v - a.v);
  return (
    <div className="stack">
      <input
        autoFocus
        type="search"
        placeholder="Location, report ID or multilingual need"
        maxLength={800}
        onKeyDown={(e) => {
          if (e.key === "Enter" && query && !job.loading) job.run();
        }}
        aria-label="Global search"
        value={q}
        onChange={(e) => set(e.target.value)}
      />
      {query && (
        <ParamAction
          job={job}
          title="Search with Param 2"
          local="Fictional queries only · Enter sends the query for Param 2 comparison"
        />
      )}
      {pages.map(
        (p, i) =>
          p.toLowerCase().includes(query) && (
            <button className="text" key={p} onClick={() => go(i)}>
              {p}
              <ArrowRight />
            </button>
          ),
      )}
      {query && (
        <Pages
          n={4}
          key={query + Boolean(job.scores)}
          rows={list}
          render={({ r, v }) => (
            <button key={r.id} className="result" onClick={() => inspect(r)}>
              <b>
                #{r.id} · {label(r.place)} · <Resource i={r.item} />
              </b>
              <span lang={lang(r.text)}>{r.text}</span>
              {job.scores && <small>Param 2 cosine · {v.toFixed(3)}</small>}
            </button>
          )}
        />
      )}
    </div>
  );
}
function App({ user, controls }) {
  const [d, data] = useState(null),
    [err, error] = useState(""),
    [connected, backend] = useState(null),
    [busy, lock] = useState(false),
    [page, pageSet] = useState(
      Math.max(0, pages.indexOf(decodeURI(location.hash.slice(1)))),
    ),
    [modal, show] = useState(null),
    [collapsed, collapse] = useState(false),
    [mobile, drawer] = useState(false),
    [dark, theme] = useState(localStorage.theme === "dark"),
    [language, prefer] = useState(locale),
    [notice, toast] = useState(""),
    [filter, setFilter] = useState("All statuses"),
    [query, search] = useState(""),
    [target, pick] = useState(null),
    [region, regionSet] = useState("All areas"),
    [now, tick] = useState(Date.now());
  const [mapResource, setMapResource] = useState("All resources");
  const [cloud, refreshCloud] = useCloudStatus(
    now,
    modal?.type === "BharatGen Cloud",
  );
  const cloudLabel = !cloud
    ? "Checking…"
    : cloud.connection === "validated"
      ? "Validated"
      : cloud.connection === "failed"
        ? "Failed"
        : cloud.connection === "untested"
          ? "Untested"
          : "Unavailable";
  const indicators = (
    <>
      <span>
        <i />
        Simulation Mode
      </span>
      <span
        className={connected === false ? "bad" : connected ? "connected" : ""}
      >
        <i />
        Backend{" "}
        {connected === false
          ? "Unavailable"
          : connected
            ? "Connected"
            : "Connecting…"}
      </span>
      <span
        className={
          cloud?.connection === "validated"
            ? "connected"
            : cloud?.error || cloud?.connection === "failed"
              ? "bad"
              : ""
        }
      >
        <i />
        BharatGen Param 2 Cloud <b>{cloudLabel}</b>
      </span>
    </>
  );
  const resourceIndex = page === 1 ? goods.indexOf(mapResource) : -1;
  const scope = React.useMemo(() => {
    if (!d || page > 1) return null;
    const include = (item) => resourceIndex === -1 || item === resourceIndex;
    return {
      ...d,
      centres: d.centres.filter(
        (s) => resourceIndex === -1 || s.stock[resourceIndex] > 0,
      ),
      reports: d.reports.filter(
        (r) =>
          (region === "All areas" || r.place === region) && include(r.item),
      ),
      transfers: plan(d).filter(
        (t) => (region === "All areas" || t.to === region) && include(t.item),
      ),
    };
  }, [d, page, region, resourceIndex]);
  const nav = useRef();
  function go(i, initial = null) {
    pageSet(i);
    location.hash = pages[i];
    show(null);
    drawer(false);
    search("");
    setFilter("All statuses");
    pick(initial);
    window.scrollTo(0, 0);
  }
  async function sync(b) {
    try {
      if (b) lock(true);
      let res = await fetch(
        "/api",
        b
          ? {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ rev: d.rev, ...b }),
            }
          : { signal: AbortSignal.timeout(6000) },
      );
      if (res.status === 401) {
        location.reload();
        return;
      }
      let next = await res.json();
      backend(res.status < 500);
      if (!res.ok) throw Error(next.error);
      data((old) => (old && old.rev >= next.rev ? old : next));
      error("");
      if (b) {
        show(null);
        toast(
          b.action === "add"
            ? "Report #" + next.reports[0].id + " added to verification"
            : b.action === "receive"
              ? "Stock received"
              : b.action === "plan"
                ? "Network plan recorded"
                : b.action === "allocate"
                  ? "Allocation recorded"
                  : "Review saved",
        );
      }
    } catch (e) {
      if (!b || e instanceof TypeError || e.name === "TimeoutError")
        backend(false);
      error(
        e.message === "Failed to fetch" ? "Local API unavailable" : e.message,
      );
      if (b && b.action !== "add") show(null);
    } finally {
      if (b) lock(false);
    }
  }
  useEffect(() => {
    sync();
    let id = setInterval(() => {
      sync();
      tick(Date.now());
    }, 15000);
    function resize() {
      if (innerWidth > 1000) drawer(false);
    }
    window.addEventListener("resize", resize);
    function key(e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        drawer(false);
        show({ type: "Search" });
      }
      if (e.key === "Escape") drawer(false);
    }
    function hash() {
      let i = pages.indexOf(decodeURI(location.hash.slice(1)));
      pageSet(Math.max(0, i));
      show(null);
      setFilter("All statuses");
    }
    window.addEventListener("hashchange", hash);
    window.addEventListener("keydown", key);
    return () => {
      clearInterval(id);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", key);
      window.removeEventListener("hashchange", hash);
    };
  }, []);
  useEffect(() => {
    if (notice) {
      let t = setTimeout(() => toast(""), 3500);
      return () => clearTimeout(t);
    }
  }, [notice]);
  useEffect(() => {
    if (mobile) nav.current.querySelector("button").focus();
  }, [mobile]);
  const inspect = (r) => show({ type: "Report #" + r.id, r }),
    allocate = (r, s) =>
      s ? show({ type: label(s.place) + " supply centre", s }) : go(4, r),
    confirm = (type, message, body) =>
      show({ type, message, body: { ...body, rev: d.rev }, prev: modal }),
    close = () => show(null);
  const pending = d?.reports.filter((r) => r.status === "Pending") || [],
    counts = pending.length;
  function view() {
    let rows = scope?.reports || d.reports,
      queue = rows.filter((r) => r.status === "Pending"),
      active = rows.filter(open),
      alloc = d.allocations.filter((a) => rows.some((r) => r.id === a.id)),
      map = (
        <ReliefMap
          key={region}
          area={region}
          d={scope}
          inspect={inspect}
          allocate={allocate}
          full={page === 1}
        />
      );
    const daily = (arr) =>
      Array.from(
        { length: 14 },
        (_, i) =>
          arr.filter((x) => Math.floor((now - x.time) / 43200000) === 13 - i)
            .length,
      );
    const link = (i, t = "View all") => (
      <button className="link" onClick={() => go(i)}>
        {t}
        <ArrowRight size={15} />
      </button>
    );
    const filters = (
      <div className="row controls">
        {page < 2 && (
          <div className="area">
            <MapPin size={16} />
            <Select
              title="Filter requests by area"
              options={["All areas", ...Object.keys(places).sort()]}
              value={region}
              onChange={regionSet}
            />
          </div>
        )}
        {page < 4 && (
          <button
            className="primary"
            onClick={() => show({ type: "New report" })}
          >
            <Plus />
            {copy[language][6]}
          </button>
        )}
      </div>
    );
    return (
      <>
        <div className="heading">
          <div>
            <h1>{pages[page]}</h1>
            {page < 2 && (
              <span className="muted">
                Kolkata Metropolitan Area <span className="sep">·</span>{" "}
                {new Date(now).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </span>
            )}
          </div>
          {filters}
        </div>
        {page === 0 ? (
          <>
            <div className="mission">
              <div>
                <div className="eyebrow">
                  SIMULATION ·{" "}
                  {user.demo ? "JUDGE WORKSPACE" : "LOCAL ACCOUNTS"}
                </div>
                <h2>
                  {queue.length
                    ? queue.length + " reports need verification"
                    : active.length
                      ? active.length + " requests need supplies"
                      : "Review reserved deliveries"}
                </h2>
                <small>
                  {scope.transfers.length} proposed transfers ·{" "}
                  {alloc.filter((a) => !a.fulfilled).length} reserved ·{" "}
                  {alloc.filter((a) => a.fulfilled).length} fulfilled
                </small>
              </div>
              <div className="row wrap">
                <button onClick={() => go(7)}>
                  <Radio /> Param 2 explorer
                </button>
                <button onClick={() => show({ type: "Workspace access" })}>
                  {user.demo ? "Switch demo role" : "Account"}
                  <ArrowRight />
                </button>
              </div>
            </div>
            <div className="metrics">
              {[
                ["Total reports", rows, Files, "#0d9488", 2],
                ["Active requests", active, Radio, "#2563eb", 4],
                ["Pending review", queue, ShieldCheck, "#d97706", 3],
                ["Allocations", alloc, PackageCheck, "#8052d5", 4],
              ].map(([title, arr, Icon, color, i]) => {
                let trend = daily(arr);
                return (
                  <Metric
                    key={title}
                    {...{ title, Icon, color }}
                    value={arr.length}
                    data={trend}
                    detail={trend[12] + trend[13] + " in last 24 hours"}
                    click={() => {
                      go(i);
                      if (i === 2 || i === 3)
                        search(region === "All areas" ? "" : label(region));
                    }}
                  />
                );
              })}
            </div>
            <div className="grid">
              <Card
                title="Relief map"
                cls="mapcard"
                action={
                  <button className="link" onClick={() => go(1)}>
                    Expand map
                    <Maximize2 size={15} />
                  </button>
                }
              >
                {map}
              </Card>
              <Card
                title="Resource shortages"
                cls="gapcard"
                action={
                  <button
                    title="Resource allocation"
                    className="link"
                    onClick={() => go(4)}
                  >
                    <ArrowUpRight />
                  </button>
                }
              >
                <Shortages d={scope} choose={(item) => go(4, { item })} />
                <div className="note">
                  Share of outstanding demand without stock
                </div>
              </Card>
              <Card title="Verification queue" action={link(3)}>
                {queue.length ? (
                  <ReportList rows={queue} short inspect={inspect} />
                ) : (
                  <Empty>All reports reviewed in this area.</Empty>
                )}
              </Card>
              <Card title="Recent activity" action={link(6)}>
                <Feed events={d.events} short />
              </Card>
            </div>
            <Card
              title="Allocation summary"
              action={link(4, "Plan allocation")}
            >
              <Pages
                rows={summary(scope)}
                headers={[
                  "Resource",
                  "Allocated",
                  "Outstanding",
                  "Network stock",
                  "Shortage",
                ]}
                render={({ g, i, demand, stock, gap }) => (
                  <tr key={g}>
                    <td>
                      <Resource i={i} />
                      {!i ? " (L)" : ""}
                    </td>
                    <td>
                      {fmt(
                        alloc.reduce(
                          (s, a) => s + (a.item === i ? a.qty : 0),
                          0,
                        ),
                      )}
                    </td>
                    <td>{fmt(demand)}</td>
                    <td>{fmt(stock)}</td>
                    <td>{fmt(gap)}</td>
                  </tr>
                )}
              />
            </Card>
          </>
        ) : page === 1 ? (
          <Card
            title="Operational coverage"
            cls="full mapcard"
            action={
              <Select
                title="Map resource"
                value={mapResource}
                options={["All resources", ...goods]}
                onChange={setMapResource}
              />
            }
          >
            {map}
            <div className="note">
              {active.length} active requests · {scope.centres.length} centres ·{" "}
              {scope.transfers.length} proposed transfers. Select a marker for
              details. Dashed links show the network plan across all areas,
              filtered by destination. Select a link to inspect the request in
              the planner.
            </div>
          </Card>
        ) : page === 2 || page === 3 ? (
          <Card
            title={page === 2 ? "Report register" : "Awaiting human review"}
            action={
              page === 2 && (
                <Select
                  title="Report status"
                  options={[
                    "All statuses",
                    "Verified",
                    "Pending",
                    "Rejected",
                    "Duplicate",
                  ]}
                  value={filter}
                  onChange={setFilter}
                />
              )
            }
          >
            <div className="inset">
              <input
                type="search"
                aria-label="Search reports"
                placeholder="Search by ID, area, message or resource"
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            </div>
            <ReportList
              key={page + query + filter}
              rows={(page === 2 ? d.reports : pending).filter(
                (r) =>
                  (filter === "All statuses" || r.status === filter) &&
                  (
                    "#" +
                    r.id +
                    " " +
                    label(r.place) +
                    " " +
                    r.text +
                    " " +
                    goods[r.item]
                  )
                    .toLowerCase()
                    .includes(query.trim().toLowerCase()),
              )}
              inspect={inspect}
            />
          </Card>
        ) : page === 4 ? (
          <>
            <Allocation d={d} initial={target} confirm={confirm} />
            <Flow transfers={plan(d)} />
          </>
        ) : page === 5 ? (
          <Lab />
        ) : page === 7 ? (
          <Intelligence {...{ d, useParam, ParamAction, inspect }} />
        ) : page === 8 ? (
          <Scenario d={d} />
        ) : page === 9 ? (
          <Ledger {...{ d, cloud, inspect }} />
        ) : (
          <Card title="All operational events">
            <Feed events={d.events} />
          </Card>
        )}
      </>
    );
  }
  return (
    <Language.Provider value={language}>
      <div
        className={
          "app " +
          (dark ? "dark " : "") +
          (collapsed ? "collapsed " : "") +
          (mobile ? "mobile" : "")
        }
        lang="en"
      >
        {mobile && <div className="shade" onClick={() => drawer(false)} />}
        <aside ref={nav}>
          <div className="brand">
            <svg viewBox="0 0 40 40" width="36">
              <path fill="#0D9488" d="M13 2h14v11H13v14H2V13h11z" />
              <path fill="currentColor" d="M27 38H13V27h14V13h11v14H27z" />
              <rect x="16" y="16" width="8" height="8" rx="2" fill="#0D9488" />
            </svg>
            <strong>
              SAHAY <em>GRID</em>
            </strong>
            <button
              className="mobileonly"
              title="Close menu"
              onClick={() => drawer(false)}
            >
              <X />
            </button>
          </div>
          <nav>
            {pages.map((p, i) => {
              let Icon = icons[i];
              return (
                <React.Fragment key={p}>
                  {[0, 3, 5].includes(i) && (
                    <small>
                      {i === 0
                        ? "Workspace"
                        : i === 3
                          ? "Operations"
                          : "Insights"}
                    </small>
                  )}
                  <button
                    title={p}
                    aria-current={page === i ? "page" : undefined}
                    onClick={() => go(i)}
                  >
                    <Icon />
                    <span>
                      {{
                        1: copy[language][17],
                        2: copy[language][16],
                        3: copy[language][18],
                      }[i] || p}
                    </span>
                    {i === 3 && counts > 0 && <b>{counts}</b>}
                  </button>
                </React.Fragment>
              );
            })}
          </nav>
          <div className="bottom">
            <button
              title="BharatGen Cloud status"
              onClick={() => {
                drawer(false);
                show({ type: "BharatGen Cloud" });
              }}
            >
              <Radio />
              <span>BharatGen Cloud</span>
              <ChevronRight />
            </button>
            <button
              title="Language preferences"
              onClick={() => {
                drawer(false);
                show({ type: "Language preferences" });
              }}
            >
              <Languages />
              <span>Language</span>
              <ChevronRight />
            </button>
            <div className="status" aria-live="polite">
              {indicators}
            </div>
          </div>
        </aside>
        <div className="shell" inert={mobile || undefined}>
          <div className="top">
            <button
              className="desk"
              title="Toggle sidebar"
              onClick={() => collapse(!collapsed)}
            >
              <PanelLeft />
            </button>
            <button
              className="mobileonly"
              title="Open menu"
              onClick={() => drawer(true)}
            >
              <Menu />
            </button>
            <div className="crumb">
              Workspace <ChevronRight size={15} />
              <b>{pages[page]}</b>
            </div>
            <button
              className="search"
              title="Search"
              onClick={() => show({ type: "Search" })}
            >
              <Search />
              <span>Search across grid…</span>
              <kbd>Ctrl K</kbd>
            </button>
            <button
              title="Switch theme"
              onClick={() => {
                localStorage.theme = dark ? "light" : "dark";
                theme(!dark);
              }}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            <button
              className="bell"
              title="Pending reviews"
              onClick={() => go(3)}
            >
              <Bell />
              {!!counts && <i />}
            </button>
            <button
              className="avatar"
              title="Account and demo roles"
              onClick={() => show({ type: "Workspace access" })}
            >
              {user.name.slice(0, 2).toUpperCase()}
            </button>
          </div>
          <main>
            <div className="status compactStatus" aria-live="polite">
              {indicators}
            </div>
            {err && (
              <div role="alert" className="between bad">
                {err}
                <button onClick={() => sync()}>
                  <RefreshCw />
                  Retry
                </button>
              </div>
            )}
            {d
              ? view()
              : !err && (
                  <div className="skeleton" aria-label="Loading operations" />
                )}
          </main>
        </div>
        {notice && (
          <div role="status" className="toast">
            <CheckCircle2 />
            {notice}
          </div>
        )}
        {modal && d && (
          <Modal key={modal.type} title={modal.type} close={close}>
            {modal.body ? (
              <div className="stack">
                <p>{modal.message}</p>
                <div className="row">
                  <button className="outline" onClick={() => show(modal.prev)}>
                    Cancel
                  </button>
                  <button
                    disabled={busy}
                    className="primary"
                    onClick={() => sync(modal.body)}
                  >
                    Confirm
                  </button>
                </div>
              </div>
            ) : modal.r ? (
              <Review r={modal.r} d={d} confirm={confirm} allocate={allocate} />
            ) : modal.s ? (
              <div className="stack">
                {goods.map((g, i) => (
                  <div key={g} className="between">
                    <Resource i={i} />
                    <b>
                      {modal.s.stock[i]} {units[i]}
                    </b>
                  </div>
                ))}
                <button className="primary" onClick={() => go(4)}>
                  Allocation planner
                </button>
              </div>
            ) : modal.type === "Workspace access" ? (
              <div className="stack">
                <h3>
                  {user.name} · {user.role}
                </h3>
                {controls}
                <small>Prototype only · No official emergency dispatch</small>
              </div>
            ) : modal.type === "BharatGen Cloud" ? (
              <CloudStatus state={cloud} refresh={refreshCloud} />
            ) : modal.type === "New report" ? (
              <>
                {err && (
                  <p className="bad inset" role="alert">
                    {err}
                  </p>
                )}
                <ReportForm save={sync} busy={busy} />
              </>
            ) : modal.type === "Search" ? (
              <SearchBox d={d} inspect={inspect} go={go} />
            ) : (
              <div className="stack">
                <label>
                  Interface language
                  <LanguagePicker language={language} change={prefer} />
                </label>
                <p>
                  Key citizen forms, navigation and resource labels use fixed
                  translations. Specialist tools remain in English. Original
                  messages are preserved.
                </p>
                <div lang={language}>{translations[language].join(" · ")}</div>
              </div>
            )}
          </Modal>
        )}
      </div>
    </Language.Provider>
  );
}
createRoot(document.querySelector("#root")).render(
  <Access {...{ App, ReportForm, Language, Lab }} />,
);
