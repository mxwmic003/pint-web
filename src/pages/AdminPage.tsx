import { useState } from "react";
import { Link } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { serverMessage } from "../lib/sim";
import { approveLabel, decide, fetchCounts, fetchQcStatus, fetchQueue, fetchScorecard, KINDS, kindLabel, type QcItem, type ScoreWeek } from "../lib/qc";
import { LIVE_SQL } from "../config";
import { PageHeader } from "../components/PageHeader";
import { SkeletonCard } from "../components/Skeleton";

// The data QC hub (Build Checklist row 133): one review queue, one-tap decisions, the weekly scorecard. Admins only:
// the page asks the server, and every function behind it refuses anyone who isn't an admin.
/** The hub itself: only ever loaded (code-split) after the server has said you're an admin (AdminGate) */
export default function AdminHub() { return <Hub />; }


function Hub() {
  const qc = useQueryClient();
  const [kind, setKind] = useState<string | null>(null);
  const counts = useQuery({ queryKey: ["qc_counts"], queryFn: fetchCounts, refetchInterval: 60_000 });
  const queue = useQuery({ queryKey: ["qc_queue", kind], queryFn: () => fetchQueue(kind), refetchInterval: 60_000 });
  const total = (counts.data ?? []).reduce((s, c) => s + c.waiting, 0);
  const refresh = () => { qc.invalidateQueries({ queryKey: ["qc_queue"] }); qc.invalidateQueries({ queryKey: ["qc_counts"] }); qc.invalidateQueries({ queryKey: ["qc_scorecard"] }); };

  return (
    <div className="stack">
      <PageHeader title="Data QC" back="/account" backLabel="Me" />
      <Scorecard />
      {LIVE_SQL.qcAuto && <AutomaticChecks />}
      <section className="card" aria-label="Review queue">
        <h2>Review queue · {total} waiting</h2>
        <div className="chips wrap" role="group" aria-label="Show">
          <button className={`chip ${kind == null ? "on" : ""}`} aria-pressed={kind == null} onClick={() => setKind(null)}>All ({total})</button>
          {(counts.data ?? []).map((c) => (
            <button key={c.kind} className={`chip ${kind === c.kind ? "on" : ""}`} aria-pressed={kind === c.kind} onClick={() => setKind(c.kind)}>
              {kindLabel(c.kind)} ({c.waiting})
            </button>
          ))}
        </div>
        {queue.isError && <p className="error">{serverMessage(queue.error, "Couldn't load the queue.")}</p>}
        {queue.data?.length === 0 && <p className="muted">Nothing waiting. 🎉</p>}
        <ul className="rows">
          {(queue.data ?? []).map((item) => <QcRow key={item.kind + item.ref_id} item={item} onDone={refresh} />)}
        </ul>
      </section>
    </div>
  );
}

function QcRow({ item, onDone }: { item: QcItem; onDone: () => void }) {
  const info = KINDS[item.kind];
  const [fixing, setFixing] = useState(false);
  const [value, setValue] = useState<string>(item.evidence.price != null ? String(item.evidence.price)
    : item.kind === "drink_name" ? String(item.evidence.drink ?? "")
    : item.kind === "name_drift" ? String(item.evidence.suggested ?? item.evidence.drink ?? "") : "");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function act(decision: "approve" | "fix" | "reject", fix: Record<string, unknown> | null = null) {
    setBusy(true);
    setMessage(null);
    try {
      await decide(item, decision, fix, note.trim() || null);
      onDone();
    } catch (e) { setMessage(serverMessage(e)); setBusy(false); }
  }
  const fixValue = () => {
    const f = info?.fix?.field;
    if (f === "price") return { price: Number(value) };
    if (f === "name") return { name: value.trim() };
    if (f === "value") return { value: value === "yes" };
    if (f === "remove") return { remove: Number(value) };
    return null;
  };
  const ev = item.evidence;

  return (
    <li className="qc-item" aria-label={`${kindLabel(item.kind)}: ${item.title}`}>
      <div className="row-between"><span className="tag">{kindLabel(item.kind)}</span>
        {item.pub_id && item.pub && <Link className="small strong" to={`/prices/pub/${item.pub_id}`}>{item.pub}</Link>}</div>
      <strong className="block">{item.title}</strong>
      <span className="muted small block">{item.detail}</span>
      {typeof ev.source_url === "string" && <a className="small" href={ev.source_url} target="_blank" rel="noreferrer noopener">Source ↗</a>}
      {typeof ev.menu_url === "string" && <a className="small" href={ev.menu_url} target="_blank" rel="noreferrer noopener">Menu ↗</a>}
      {info?.show && (
        <dl className="qc-evidence small">
          {info.show.filter(([k]) => ev[k] != null && ev[k] !== "").map(([k, label]) => (
            <div key={k}><dt className="muted">{label}</dt><dd>{k === "website" && typeof ev[k] === "string" && /^https?:\/\//.test(ev[k] as string)
              ? <a href={ev[k] as string} target="_blank" rel="noreferrer noopener">{String(ev[k])} ↗</a>
              : typeof ev[k] === "boolean" ? (ev[k] ? "Yes" : "No") : String(ev[k])}</dd></div>
          ))}
        </dl>
      )}
      {item.kind === "spot_check" && (
        <input aria-label="Note" placeholder="Note (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
      )}
      {info?.approveNote && (
        <label className="small">{info.approveNote}
          <input aria-label={info.approveNote} placeholder="e.g. phoned the bar's listed number, spoke to the owner" value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      )}
      {fixing && info?.fix && (
        <div className="inline-form">
          {info.fix.field === "price" && <input aria-label="Right price" type="number" step="0.05" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} />}
          {info.fix.field === "name" && <input aria-label="Right name" value={value} onChange={(e) => setValue(e.target.value)} />}
          {info.fix.field === "value" && (
            <select aria-label="Does it have it?" value={value} onChange={(e) => setValue(e.target.value)}>
              <option value="">Choose…</option><option value="yes">Yes</option><option value="no">No</option>
            </select>
          )}
          {info.fix.field === "remove" && (
            <select aria-label="Which pub to hide" value={value} onChange={(e) => setValue(e.target.value)}>
              <option value="">Choose…</option>
              <option value={String(ev.a)}>Hide {String(ev.a_name)} ({String(ev.a_drinks)} prices)</option>
              <option value={String(ev.b)}>Hide {String(ev.b_name)} ({String(ev.b_drinks)} prices)</option>
            </select>
          )}
          <button className="button small" disabled={busy || !value} onClick={() => act("fix", fixValue())}>Save</button>
        </div>
      )}
      <div className="button-row start">
        <button className="button small" disabled={busy || (!!info?.approveNote && !note.trim())} onClick={() => act("approve")}>{approveLabel(item)}</button>
        {info?.fix && !fixing && <button className="secondary small" disabled={busy} onClick={() => setFixing(true)}>{info.fix.label}</button>}
        {info?.oneTapFix && ev[info.oneTapFix.when] != null && ev[info.oneTapFix.when] !== "" && (
          <button className="secondary small" disabled={busy} onClick={() => act("fix")}>{info.oneTapFix.label}</button>
        )}
        {info?.reject && <button className="secondary danger small" disabled={busy} onClick={() => act("reject")}>{info.reject}</button>}
      </div>
      {message && <p className="error small" role="alert">{message}</p>}
    </li>
  );
}

const pct = (v: number | null | undefined) => (v == null ? "–" : `${Number(v).toFixed(0)}%`);
const days = (v: number | null | undefined) => (v == null ? "–" : `${Number(v).toFixed(1)} d`);

function Scorecard() {
  const card = useQuery({ queryKey: ["qc_scorecard"], queryFn: () => fetchScorecard(8), refetchInterval: 5 * 60_000 });
  const now: ScoreWeek | undefined = card.data?.[0];
  return (
    <section className="card" aria-label="Weekly scorecard">
      <h2>This week</h2>
      {now ? (
        <div className="metric-grid">
          <Metric label="Coverage" value={pct(now.coverage_pct)} hint="pubs with prices" />
          <Metric label="Median price age" value={days(now.median_age_days)} />
          <Metric label="Agreeing" value={pct(now.agreement_pct)} hint="reports matching the shown price" />
          <Metric label="Queue" value={String(now.queue ?? 0)} />
          <Metric label="Spot-checks right" value={pct(now.spot_accuracy_pct)} />
          <Metric label="AI misreads" value={pct(now.ai_misread_pct)} hint="of unsure reads spot-checked" />
        </div>
      ) : card.isError ? <p className="muted">Couldn't load the scorecard.</p> : <SkeletonCard lines={4} heading={false} />}
      {(card.data?.length ?? 0) > 1 && (
        <div className="table-scroll">
          <table className="score-table">
            <thead><tr><th>Week of</th><th>Coverage</th><th>Median age</th><th>Agreeing</th><th>Queue</th><th>Spot-checks</th><th>AI misreads</th><th>Decided</th></tr></thead>
            <tbody>
              {card.data!.map((w) => (
                <tr key={w.week}>
                  <td>{new Date(w.week).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</td>
                  <td>{pct(w.coverage_pct)}</td><td>{days(w.median_age_days)}</td><td>{pct(w.agreement_pct)}</td>
                  <td>{w.queue ?? "–"}</td><td>{pct(w.spot_accuracy_pct)}</td><td>{pct(w.ai_misread_pct)}</td><td>{w.decisions}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="metric" aria-label={`${label}: ${value}`}>
      <span className="muted tiny block">{label}</span>
      <span className="mono strong">{value}</span>
      {hint && <span className="muted tiny block">{hint}</span>}
    </div>
  );
}

const CHECK_NAMES: Record<string, string> = {
  sweep_ran: "Nightly sweep ran", sweep_errors: "No check failed", new_findings: "New findings", queue: "Queue size",
  median_age_days: "Median price age", coverage_drop: "Coverage (4 weeks)", spot_accuracy: "Spot-checks right",
  ai_misread_pct: "AI misreads", open_disagreements: "Open disagreements",
};

/** The automatic checks (36a): each health check against its threshold (red ones are also sent to Sentry daily) */
function AutomaticChecks() {
  const status = useQuery({ queryKey: ["qc_status"], queryFn: fetchQcStatus, refetchInterval: 5 * 60_000 });
  const s = status.data;
  return (
    <section className="card" aria-label="Automatic checks">
      <h2>Automatic checks</h2>
      {status.isError && <p className="error">Couldn't load the automatic checks.</p>}
      <ul className="rows">
        {(s?.health ?? []).map((h) => (
          <li key={h.check_name} className="row-between" data-testid="qc-health">
            <span><span aria-hidden="true">{h.ok ? "✅" : "⚠️"}</span> <strong>{CHECK_NAMES[h.check_name] ?? h.check_name}</strong>
              <span className="muted small block">{h.detail}</span></span>
            <span className={`small strong ${h.ok ? "good" : "up"}`}>{h.ok ? "OK" : "Needs a look"}</span>
          </li>
        ))}
      </ul>
      {s?.last_sweep && (
        <p className="muted small">Last nightly sweep {new Date(s.last_sweep.started_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}:
          {" "}{s.last_sweep.new_flags} new, {s.last_sweep.resolved} closed by themselves{s.last_sweep.errors ? `, ${s.last_sweep.errors} checks failed` : ""}.</p>
      )}
      {s && <p className="muted small">AI re-reads (4 weeks): {s.rechecks.menus} menus, {s.rechecks.compared} prices compared,
        {" "}{s.rechecks.mismatched} read differently from the same menu.</p>}
    </section>
  );
}
