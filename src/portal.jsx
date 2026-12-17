import React, { useState, useEffect } from "react";
import {
  ArrowRight,
  Radio,
  ShieldCheck,
  LogOut,
  Sun,
  Moon,
  MapPin,
  PackageCheck,
  Languages,
} from "lucide-react";
import { places, goods, units, label, plan, offer } from "./core.mjs";
import { copy, locale } from "./languages.mjs";

export async function api(path, body) {
  const res = await fetch(
    "/api" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : { cache: "no-store" },
  );
  const result = await res.json();
  if (!res.ok) throw Error(result.error || "Request failed");
  return result;
}
export function LanguagePicker({ language, change }) {
  return (
    <select
      aria-label="Resource language"
      value={language}
      onChange={(e) => {
        localStorage.language = e.target.value;
        change(e.target.value);
      }}
    >
      {Object.entries(copy).map(([k, v]) => (
        <option key={k} value={k}>
          {v[0]}
        </option>
      ))}
    </select>
  );
}
function Wordmark() {
  return (
    <div className="wordmark">
      <svg width="34" viewBox="0 0 36 36" aria-hidden="true">
        <path fill="#32d8be" d="M12 1h12v11H12v12H1V12h11Z" />
        <path fill="white" d="M24 35H12V24h12V12h11v12H24Z" />
        <rect x="15" y="15" width="6" height="6" rx="2" fill="#32d8be" />
      </svg>
      SAHAY <em>GRID</em>
    </div>
  );
}
const warning =
  "Relief coordination prototype · Simulated operations only · No official emergency dispatch";
export function Access({ App, ReportForm, Language, Lab }) {
  const [user, set] = useState(),
    [err, error] = useState(""),
    [busy, lock] = useState(false),
    [register, toggle] = useState(false),
    [role, choose] = useState("Citizen"),
    [dark, theme] = useState(localStorage.theme === "dark");
  useEffect(() => {
    api("/session")
      .then(set)
      .catch((e) => {
        error(e.message);
        set(null);
      });
  }, []);
  async function session(body) {
    lock(true);
    error("");
    try {
      const u = await api("/session", body);
      location.hash = "";
      toggle(false);
      theme(localStorage.theme === "dark");
      set(u);
    } catch (e) {
      error(e.message);
    } finally {
      lock(false);
    }
  }
  const switchTheme = () => {
    localStorage.theme = dark ? "light" : "dark";
    theme(!dark);
  };
  const demo = (
    <button
      className="primary"
      disabled={busy}
      onClick={() => session({ action: "demo", guided: true })}
    >
      Start guided demo <ArrowRight />
    </button>
  );
  const explore = (
    <button
      className="outline"
      disabled={busy}
      onClick={() => session({ action: "demo" })}
    >
      Explore command centre
    </button>
  );
  const controls = (
    <div className="row wrap">
      {user?.demo && (
        <label>
          Demo role{" "}
          <select
            aria-label="Demo role"
            value={user.role}
            onChange={(e) =>
              session({ action: "switch", role: e.target.value })
            }
          >
            <option>Citizen</option>
            <option>NGO</option>
            <option>Coordinator</option>
          </select>
        </label>
      )}
      <button className="outline" onClick={() => session({ action: "logout" })}>
        <LogOut /> Sign out
      </button>
    </div>
  );
  const banner = err && (
    <div className="bad" role="alert">
      {err}
    </div>
  );
  if (user === undefined)
    return <div className="app stack">Opening workspace…</div>;
  if (user && !user.guided && user.role === "Coordinator")
    return (
      <App
        user={user}
        controls={
          <>
            {banner}
            {controls}
            {user.demo && demo}
          </>
        }
      />
    );
  return (
    <div className={"app gateway " + (dark ? "dark" : "")}>
      <header className="mast">
        <Wordmark />
        <div className="row">
          <button title="Switch theme" onClick={switchTheme}>
            {dark ? <Sun /> : <Moon />}
          </button>
          {user?.guided && (
            <button onClick={() => session({ action: "logout" })}>
              Exit <LogOut />
            </button>
          )}
        </div>
      </header>
      {!user ? (
        <div className="landing">
          <section className="pitch">
            <div className="eyebrow">
              <Radio /> KOLKATA · RELIEF COORDINATION
            </div>
            <h1>
              Many languages.
              <br />
              <em>One relief grid.</em>
            </h1>
            <p>
              Connect a local request to verified supplies. Follow the same need
              from a Hindi message to a confirmed delivery.
            </p>
            <div className="row wrap">
              {demo}
              {explore}
            </div>
            <small>
              Two-minute walkthrough · Isolated sample data · No account needed
            </small>
            <div className="route">
              <div>
                <MapPin />
                Citizen<small>शिविर में भोजन</small>
              </div>
              <i />
              <div>
                <ShieldCheck />
                Coordinator<small>Review & reserve</small>
              </div>
              <i />
              <div>
                <PackageCheck />
                Relief team<small>Confirm delivery</small>
              </div>
            </div>
          </section>
          <section className="access card">
            <div className="eyebrow">PRIVATE WORKSPACE</div>
            <h2>{register ? "Create an account" : "Sign in"}</h2>
            <p>
              Local accounts have a separate, persistent workspace. Use
              synthetic details only.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                session({
                  ...Object.fromEntries(new FormData(e.target)),
                  action: register ? "register" : "login",
                });
              }}
            >
              {register && (
                <>
                  <label>
                    Account type
                    <select
                      name="role"
                      value={role}
                      onChange={(e) => choose(e.target.value)}
                    >
                      <option>Citizen</option>
                      <option value="NGO">NGO / relief organisation</option>
                    </select>
                  </label>
                  {role === "NGO" && (
                    <>
                      <label>
                        Organisation
                        <input name="organisation" maxLength={70} required />
                      </label>
                      <label>
                        Supply centre
                        <select name="place">
                          {Object.keys(places).map((p) => (
                            <option key={p} value={p}>
                              {label(p)}
                            </option>
                          ))}
                        </select>
                      </label>
                    </>
                  )}
                </>
              )}
              <label>
                Handle
                <input
                  name="name"
                  autoComplete="username"
                  required
                  minLength={3}
                  maxLength={32}
                  placeholder="Local username"
                />
              </label>
              <label>
                Password
                <input
                  name="password"
                  type="password"
                  autoComplete={register ? "new-password" : "current-password"}
                  required
                  minLength={12}
                  maxLength={128}
                  placeholder="At least 12 characters"
                />
              </label>
              {banner}
              <button className="primary" disabled={busy}>
                {register ? "Register" : "Sign in"}
                <ArrowRight />
              </button>
              <button
                type="button"
                className="link"
                onClick={() => {
                  toggle(!register);
                  error("");
                }}
              >
                {register
                  ? "Back to sign in"
                  : "Create a citizen or NGO account"}
              </button>
            </form>
          </section>
        </div>
      ) : user.guided ? (
        <Guide session={session} explore={explore} Lab={Lab} />
      ) : (
        <Portal key={user.role} {...{ user, controls, ReportForm, Language }} />
      )}
      {user && banner}
      <footer>{warning}</footer>
    </div>
  );
}
function Portal({ user, controls, ReportForm, Language }) {
  const [d, set] = useState(),
    [language, change] = useState(locale),
    [busy, lock] = useState(false),
    [err, error] = useState(""),
    [msg, say] = useState(""),
    [place, pick] = useState(user.place || "Shibpur"),
    [item, resource] = useState(0);
  const t = copy[language],
    citizen = user.role === "Citizen";
  async function sync(b) {
    if (b) lock(true);
    try {
      const next = await api("", b ? { ...b, rev: d.rev } : null);
      set((old) => (old?.rev > next.rev ? old : next));
      error("");
      if (b)
        say(
          b.action === "add"
            ? "Request #" + next.reports[0].id + " · " + t[13]
            : "Saved · Revision " + next.rev,
        );
    } catch (e) {
      error(e.message);
    } finally {
      if (b) lock(false);
    }
  }
  useEffect(() => {
    sync();
    const timer = setInterval(() => sync(), 15000);
    return () => clearInterval(timer);
  }, []);
  const current = d?.centres.find((s) => s.place === place) || d?.centres[0];
  return (
    <Language.Provider value={language}>
      <div className="portal">
        <div className="between wrap">
          <h1>{citizen ? "Citizen portal" : "Relief organisation"}</h1>
          {controls}
        </div>
        <div className="between wrap">
          <b>
            {user.demo ? "Synthetic demo" : user.name} · {user.role}
          </b>
          <div className="row">
            <Languages />
            <LanguagePicker {...{ language, change }} />
          </div>
        </div>
        {err && (
          <div role="alert" className="bad">
            {err} <button onClick={() => sync()}>Refresh</button>
          </div>
        )}
        {msg && (
          <div role="status" className="success">
            {msg}
          </div>
        )}
        {d &&
          (citizen ? (
            <div className="portalGrid">
              <section className="card stack">
                <h2>{t[6]}</h2>
                <ReportForm key={d.reports.length} save={sync} busy={busy} />
              </section>
              <section className="card stack">
                <h2>
                  {t[7]} · {d.reports.length}
                </h2>
                {!d.reports.length && (
                  <p>Submitted requests will appear here with an identifier.</p>
                )}
                {d.reports.map((r) => {
                  const a = d.allocations.filter(
                      (x) => x.id === (r.parent || r.id),
                    ),
                    total = a.reduce((n, x) => n + x.qty, 0),
                    done = a.reduce((n, x) => n + (x.fulfilled ? x.qty : 0), 0);
                  return (
                    <article className="entry" key={r.id}>
                      <div className="between wrap">
                        <b>
                          #{r.id} · {label(r.place)}
                        </b>
                        <em>
                          {r.status === "Pending"
                            ? t[13]
                            : r.status === "Verified"
                              ? t[14]
                              : r.status}
                        </em>
                      </div>
                      <p dir="auto">{r.text}</p>
                      <small>
                        {r.disaster} · {t[1 + r.item]} · {r.qty} {units[r.item]}
                      </small>
                      {r.parent && (
                        <b>Linked to #{r.parent} · Shared incident totals</b>
                      )}
                      <progress value={done} max={Math.max(total, r.qty)} />
                      <small>
                        {total} allocated · {done} {t[15]}
                      </small>
                      {a.map((x) => (
                        <small key={x.number}>
                          {label(x.centre)} · {x.qty}{" "}
                          {x.fulfilled
                            ? t[15]
                            : x.accepted
                              ? "Accepted"
                              : "Reserved"}
                        </small>
                      ))}
                    </article>
                  );
                })}
              </section>
            </div>
          ) : (
            <div className="portalGrid">
              <section className="card stack">
                <h2>Available inventory</h2>
                {current && (
                  <>
                    <select
                      aria-label="Centre"
                      value={current.place}
                      onChange={(e) => pick(e.target.value)}
                    >
                      {d.centres.map((c) => (
                        <option key={c.place} value={c.place}>
                          {label(c.place)}
                        </option>
                      ))}
                    </select>
                    {current.stock.map((n, i) => (
                      <button
                        key={i}
                        className={
                          "between " + (item === i ? "chosen" : "outline")
                        }
                        onClick={() => resource(i)}
                      >
                        <b>{t[i + 1]}</b>
                        {n} {units[i]}
                      </button>
                    ))}
                    <form
                      key={item + current.place + d.rev}
                      onSubmit={(e) => {
                        e.preventDefault();
                        const f = new FormData(e.target);
                        sync({
                          action: f.get("mode"),
                          place: current.place,
                          item,
                          qty: +f.get("amount"),
                        });
                      }}
                    >
                      <label>
                        Update {t[item + 1]}
                        <select name="mode">
                          <option value="receive">Replenish stock</option>
                          <option value="stock">
                            Set confirmed available quantity
                          </option>
                        </select>
                      </label>
                      <label>
                        Quantity in {units[item]}
                        <input
                          type="number"
                          min="0"
                          max="100000"
                          required
                          name="amount"
                        />
                      </label>
                      <button className="primary" disabled={busy}>
                        Confirm stock
                      </button>
                    </form>
                    <h3>Verified needs within 15 km</h3>
                    {d.reports
                      .filter(
                        (r) =>
                          r.item === item &&
                          r.sent < r.qty &&
                          offer(r, current).km <= 15,
                      )
                      .map((r) => (
                        <small key={r.id}>
                          #{r.id} · {label(r.place)} · {r.qty - r.sent}{" "}
                          {units[item]} · {offer(r, current).reason}
                        </small>
                      ))}
                  </>
                )}
              </section>
              <section className="card stack">
                <h2>Proposed transfers · {d.proposals.length}</h2>
                <small>
                  Awaiting coordinator approval. Stock remains available.
                </small>
                {d.proposals.map((p) => (
                  <div key={p.id + p.from}>
                    {label(p.from)} → #{p.id} {label(p.to)} · {p.qty}{" "}
                    {units[p.item]}
                  </div>
                ))}
                <h2>Allocation history · {d.allocations.length}</h2>
                {d.allocations.map((a) => (
                  <article key={a.number} className="entry">
                    <b>
                      #{a.id} · {label(a.centre)} →{" "}
                      {label(d.reports.find((r) => r.id === a.id)?.place || "")}
                    </b>
                    <p>
                      {a.qty} {units[a.item]} ·{" "}
                      {new Date(a.time).toLocaleString()}
                    </p>
                    {a.fulfilled ? (
                      <em>
                        Fulfilled · {new Date(a.fulfilled).toLocaleString()}
                      </em>
                    ) : (
                      <button
                        className="primary"
                        disabled={busy}
                        onClick={() =>
                          sync({
                            action: a.accepted ? "fulfil" : "accept",
                            number: a.number,
                          })
                        }
                      >
                        {a.accepted
                          ? "Confirm simulated fulfilment"
                          : "Accept reservation"}
                      </button>
                    )}
                  </article>
                ))}
              </section>
            </div>
          ))}
      </div>
    </Language.Provider>
  );
}
const steps = [
  [
    "Citizen",
    "Submit a Hindi request",
    "शिविर में भोजन",
    "Submit 40 food packets",
  ],
  [
    "Coordinator",
    "Review the second message",
    "An English report arrived for the same camp. Check location, resource and quantity before verifying it.",
    "Verify English report",
  ],
  [
    "Coordinator",
    "Compare original messages",
    "Use Param 2 to compare the pending Hindi request against verified incidents.",
    "Compare with Param 2",
  ],
  [
    "Coordinator",
    "Confirm one shared need",
    "Check the cosine, time, distance and food category. Linking keeps one demand of 40 packets.",
    "Confirm duplicate link",
  ],
  [
    "NGO",
    "Register supplies",
    "Shibpur confirms 40 available food packets.",
    "Register 40 packets",
  ],
  [
    "Coordinator",
    "Discover eligible suppliers",
    "Only centres with compatible stock within 15 km qualify.",
    "Discover with Param 2",
  ],
  [
    "Coordinator",
    "Approve the proposed transfer",
    "Param 2 ranks Sealdah higher for text similarity. Shibpur is nearer and has all 40 packets. The planner uses distance and available stock. Approval reserves stock immediately.",
    "Approve reservation",
  ],
  [
    "NGO",
    "Accept the reservation",
    "Check the committed quantity before simulated dispatch.",
    "Accept reservation",
  ],
  [
    "NGO",
    "Confirm delivery",
    "The simulation records receipt at the camp.",
    "Confirm simulated fulfilment",
  ],
  [
    "Citizen",
    "Track the linked incident",
    "Both reports refer to one delivery. No duplicate demand was added.",
    "Inspect coordinator summary",
  ],
  [
    "Coordinator",
    "Reconcile the operation",
    "Compare the audit events and stock before opening the evaluation lab.",
    "Open evaluation lab",
  ],
];
function Guide({ session, explore, Lab }) {
  const [i, step] = useState(0),
    [d, set] = useState(),
    [err, error] = useState(""),
    [busy, lock] = useState(false),
    [match, score] = useState(),
    [suppliers, rank] = useState(),
    [generation, reset] = useState(0);
  const [role, title, help, cta] = steps[i] || [];
  async function restart() {
    lock(true);
    try {
      await api("/session", { action: "demo", guided: true });
      step(0);
      score(null);
      rank(null);
      set(await api(""));
      error("");
      reset(generation + 1);
    } catch (e) {
      error(e.message);
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    api("")
      .then(set)
      .catch((e) => error(e.message));
  }, []);
  const proposal = d && plan(d).find((t) => t.id === 102);
  async function advance() {
    lock(true);
    error("");
    try {
      const action = [
        {
          action: "add",
          qty: 40,
          place: "Howrah",
          text: "शिविर में भोजन",
          priority: "Critical",
          item: 1,
        },
        { action: "Verified", id: 102 },
        null,
        { action: "Duplicate", id: 101, parent: 102, method: "param2" },
        { action: "receive", place: "Shibpur", item: 1, qty: 40 },
        null,
        {
          action: "allocate",
          place: proposal?.from,
          qty: proposal?.qty,
          id: 102,
        },
        { action: "accept", number: 1 },
        { action: "fulfil", number: 1 },
      ][i];
      if (action) await api("", { ...action, rev: d.rev });
      if (i === 2)
        score(await api("/semantic", { action: "duplicates", id: 101 }));
      if (i === 5)
        rank(await api("/semantic", { action: "suppliers", id: 102 }));
      if (steps[i + 1] && steps[i + 1][0] !== role)
        await api("/session", { action: "switch", role: steps[i + 1][0] });
      set(await api(""));
      step(i + 1);
    } catch (e) {
      error(e.message);
    } finally {
      lock(false);
    }
  }
  return (
    <div className="portal" key={generation}>
      <div className="between wrap">
        <b>Guided demo · Isolated simulation</b>
        <div className="row wrap">
          <button onClick={restart} disabled={busy}>
            Reset walkthrough
          </button>
          {explore}
        </div>
      </div>
      {err && (
        <p role="alert" className="bad">
          {err} · Reset to restart.
        </p>
      )}
      {i === steps.length ? (
        <Lab />
      ) : (
        <>
          <progress max={steps.length} value={i + 1} />
          <div className="portalGrid">
            <section className="card stack">
              <div className="eyebrow">
                STEP {i + 1} / {steps.length} · {role}
              </div>
              <h1>{title}</h1>
              <p>{help}</p>
              <div className="entry">
                <b>Howrah · Flood relief</b>
                <p>40 food packets · Critical</p>
              </div>
              {match && (
                <div className="success">
                  {match.source} · cosine {match.scores[102].toFixed(3)} · 0 km
                  · minimum 0.45
                </div>
              )}
              {suppliers &&
                Object.entries(suppliers.scores).map(([p, v]) => (
                  <div key={p}>
                    {label(p)} · {suppliers.source} · {v.toFixed(3)}
                  </div>
                ))}
              {proposal && i === 6 && (
                <b>
                  {proposal.from} → Howrah · {proposal.qty} packets ·{" "}
                  {proposal.km.toFixed(1)} km
                </b>
              )}
              <button
                disabled={busy || !d || (i === 0 && !!d?.reports.length)}
                className="primary"
                onClick={advance}
              >
                {cta}
                <ArrowRight />
              </button>
              {!i && !!d?.reports.length && (
                <small>
                  Walkthrough already in progress. Reset to start again.
                </small>
              )}
              <small>
                Exact stored Param 2 comparisons · Synthetic examples · No live
                call
              </small>
            </section>
            <section className="card stack">
              <h2>Incident timeline</h2>
              {!i && <p>Submit the first request to open a case.</p>}
              {d?.reports.map((r) => (
                <article className="entry" key={r.id}>
                  <b>
                    #{r.id} · {r.status} {r.parent && "→ #" + r.parent}
                  </b>
                  <p>{r.text || goods[r.item]}</p>
                </article>
              ))}
              {d?.allocations.map((a) => (
                <div key={a.number} className="success">
                  {a.qty} packets ·{" "}
                  {a.fulfilled
                    ? "Fulfilled"
                    : a.accepted
                      ? "Accepted"
                      : "Reserved"}
                </div>
              ))}
              {d?.centres.map((c) => (
                <small key={c.place}>
                  {c.place} · {c.stock[1]} packets available
                </small>
              ))}
              {d?.events.map((e, j) => (
                <small key={j}>
                  {e.actor} · {e.text}
                </small>
              ))}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
