import { useEffect, useState } from "react";
import { markAlertsChosen } from "../lib/tour";
import { Link, Navigate } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LIVE_SQL, TASTE_OPT_IN } from "../config";
import { useAuth } from "../lib/auth";
import {
  alertFewer, alertRead, day, fetchAlertSettings, LEARN_LABEL, LEARN_TEXT, LIMITS_LINE, resetTaste, setAlertKind, setLearning, useAlerts, useExperience,
  useTasteProfile, type AlertKindSetting, type TasteProfileReply,
} from "../lib/aiCore";
import { Card, PageHeader } from "../components/PageHeader";
import { PourLoader } from "../components/k/PourLoader";
import { Toggle } from "../components/Toggle";

// Me › What we think you like, Me › Alerts and Choose your alerts (AI core 47c and 47e; the app's AICore.swift, word for
// word). Signed in only; nothing here exists until LIVE_SQL.aiCore is on.

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const FAILED = "That didn't work. Check your connection and try again.";

/** Me › What we think you like */
export function TastePage() {
  const { session, ready } = useAuth();
  const qc = useQueryClient();
  const q = useTasteProfile();
  const [working, setWorking] = useState(false);
  const [confirm, setConfirm] = useState<"off" | "reset" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  if (!LIVE_SQL.aiCore || (ready && !session)) return <Navigate to="/account" replace />;
  const profile = q.data;

  async function run(work: () => Promise<TasteProfileReply>) {
    setWorking(true); setMessage(null); setConfirm(null);
    try {
      qc.setQueryData(["my_taste_profile", session?.user.id], await work());
      qc.invalidateQueries({ queryKey: ["my_experience"] });
    } catch { setMessage(FAILED); }
    finally { setWorking(false); }
  }

  const item = (title: string, why: string | null | undefined, key: string) => (
    <li key={key}><strong className="block">{title}</strong>{why && <span className="muted small">From {why}</span>}</li>
  );
  const nothingYet = <p className="muted small">Nothing yet: it fills in as you rate.</p>;
  const count = profile?.not_for_me ?? 0;

  return (
    <div className="stack">
      <PageHeader title="What we think you like" back="/account" backLabel="Me" />
      {(TASTE_OPT_IN || profile?.learning) && <Card>   {/* on live only to turn it off, until Michael approves the wording */}
        <Toggle label={LEARN_LABEL} checked={!!profile?.learning} disabled={working || !profile}
          onChange={(on) => { if (on) run(() => setLearning(true)); else setConfirm("off"); }} />
        <p className="muted small" data-testid="learn-text">{LEARN_TEXT} <Link to="/privacy">Privacy policy</Link></p>
      </Card>}
      {message && <p className="notice small" role="status">{message}</p>}
      {confirm === "off" && (
        <section className="card" role="alertdialog" aria-labelledby="taste-off-title" aria-describedby="taste-off-text">
          <h2 id="taste-off-title">Turn off learning?</h2>
          <p id="taste-off-text">This deletes what we've learned.</p>
          <div className="button-row">
            <button className="secondary" onClick={() => setConfirm(null)}>Cancel</button>
            <button className="button danger-button" data-testid="taste-off-confirm" onClick={() => run(() => setLearning(false))}>Turn off and delete</button>
          </div>
        </section>
      )}
      {confirm === "reset" && (
        <section className="card" role="alertdialog" aria-labelledby="taste-reset-title" aria-describedby="taste-reset-text">
          <h2 id="taste-reset-title">Reset what we've learned?</h2>
          <p id="taste-reset-text">Your welcome answers, what we learned from your ratings and "Not for me" are cleared.</p>
          <div className="button-row">
            <button className="secondary" onClick={() => setConfirm(null)}>Cancel</button>
            <button className="button danger-button" data-testid="taste-reset-confirm" onClick={() => run(resetTaste)}>Reset</button>
          </div>
        </section>
      )}
      {!profile ? (q.isError ? <p className="notice small" role="status">{FAILED}</p> : <PourLoader />)
        : profile.learning ? (
          <>
            <Card title="Drink types">
              <div data-testid="taste-types">{profile.types?.length ? <ul className="rows">{profile.types.map((t) => item(t.name, t.why, t.name))}</ul> : nothingYet}</div>
            </Card>
            <Card title="Pub features">
              <div data-testid="taste-features">{profile.features?.length ? <ul className="rows">{profile.features.map((f) => item(f.label, f.why, f.key))}</ul> : nothingYet}</div>
            </Card>
            <Card title="Taste notes">
              <div data-testid="taste-notes">{profile.notes?.length
                ? <ul className="rows">{item(profile.notes.slice(0, 6).map(capital).join(" · "), "the notes you pick when you rate", "notes")}</ul>
                : nothingYet}</div>
            </Card>
            <Card>
              <p data-testid="taste-not-for-me">{count === 0 ? 'No pubs marked "Not for me"' : `${count} ${count === 1 ? "pub" : "pubs"} marked "Not for me"`}</p>
              <p className="muted small">They're left out of your picks.</p>
            </Card>
            <Card>
              <button className="secondary" disabled={working} data-testid="taste-reset" onClick={() => setConfirm("reset")}>Reset what we've learned</button>
              <p className="muted small">Clears everything above and starts again. Learning stays on.</p>
            </Card>
          </>
        ) : (
          <p className="muted small" data-testid="taste-off">Learning is off, so nothing about your taste is kept on Pint Trader's server. Picks in For you are still worked out in your browser.</p>
        )}
    </div>
  );
}

/** Me › Alerts: the in-app list (push comes later) */
export function AlertsPage() {
  const { session, ready } = useAuth();
  const qc = useQueryClient();
  const q = useAlerts();
  const [openWhy, setOpenWhy] = useState<Set<number>>(new Set());
  if (!LIVE_SQL.aiCore || (ready && !session)) return <Navigate to="/account" replace />;
  const key = ["my_alerts", session?.user.id];
  const markRead = (id: number) => {
    const list = q.data ?? [];
    if (!list.some((a) => a.id === id && !a.is_read)) return;
    qc.setQueryData(key, list.map((a) => (a.id === id ? { ...a, is_read: true } : a)));
    alertRead(id).catch(() => { /* the dot comes back on the next load */ });
  };
  const fewer = async (id: number) => {
    markRead(id);
    try { await alertFewer(id); } catch { /* reported by the server's logs */ }
    qc.invalidateQueries({ queryKey: ["alert_settings"] });
  };

  return (
    <div className="stack">
      <PageHeader title="Alerts" back="/account" backLabel="Me" />
      <Card>
        <Link className="link-row row-between" to="/account/alerts/choose" data-testid="alerts-settings">
          <span className="strong">Choose your alerts</span><span className="muted" aria-hidden="true">›</span>
        </Link>
        <p className="muted small" data-testid="alerts-limits">{LIMITS_LINE}</p>
      </Card>
      {!q.data?.length && (
        <p className="muted small" data-testid="alerts-empty">{q.isSuccess ? "No alerts yet. Choose the kinds you'd like, and they'll appear here." : "Loading…"}</p>
      )}
      {(q.data ?? []).map((a) => {
        const heading = (
          <span className="alert-head">
            <span className={`alert-dot${a.is_read ? "" : " on"}`} aria-hidden="true" />
            <span>
              <strong className="block">{a.title}</strong>
              <span className="block small">{a.body}</span>
              <span className="muted tiny">{day(a.created_at)}{a.is_read ? "" : " · Unread"}</span>
            </span>
          </span>
        );
        const open = openWhy.has(a.id);
        return (
          <section key={a.id} className="card stack-s" data-testid="alert">
            {a.pub_id != null
              ? <Link className="link-row" to={`/prices/pub/${a.pub_id}`} data-testid="alert-row" onClick={() => markRead(a.id)}>{heading}</Link>
              : <button type="button" className="link-row plain" data-testid="alert-row" onClick={() => markRead(a.id)}>{heading}</button>}
            <div className="button-row start">
              <button type="button" className="link small" aria-expanded={open} data-testid="alert-why-toggle"
                onClick={() => { const n = new Set(openWhy); if (open) n.delete(a.id); else { n.add(a.id); markRead(a.id); } setOpenWhy(n); }}>
                Why am I seeing this?
              </button>
              <button type="button" className="link small" data-testid="alert-fewer" onClick={() => fewer(a.id)}>Fewer like this</button>
            </div>
            {open && <p className="small" data-testid="alert-why">{a.why}</p>}
          </section>
        );
      })}
    </div>
  );
}

/** Me › Alerts › Choose your alerts: one switch per kind, every one OFF until chosen. The plan's suggestions come first,
 *  still off. */
export function AlertSettingsPage() {
  useEffect(() => { markAlertsChosen(); }, []);   // Complete setup › Choose the alerts you want (§5.3)
  const { session, ready } = useAuth();
  const qc = useQueryClient();
  const plan = useExperience();
  const q = useQuery({ queryKey: ["alert_settings", session?.user.id], queryFn: fetchAlertSettings, enabled: LIVE_SQL.aiCore && !!session });
  const [message, setMessage] = useState<string | null>(null);
  if (!LIVE_SQL.aiCore || (ready && !session)) return <Navigate to="/account" replace />;
  const settings = q.data ?? [];
  const suggested = plan.alert_kinds.map((k) => settings.find((s) => s.kind === k)).filter((s): s is AlertKindSetting => !!s);
  const others = settings.filter((s) => !plan.alert_kinds.includes(s.kind));
  const key = ["alert_settings", session?.user.id];

  async function flip(kind: string, on: boolean) {
    setMessage(null);
    const before = settings;
    qc.setQueryData(key, settings.map((s) => (s.kind === kind ? { ...s, is_on: on } : s)));
    try {
      await setAlertKind(kind, on);
      if (!on) qc.invalidateQueries({ queryKey: ["my_alerts"] });   // switching off also clears that kind's unread alerts
    } catch {
      qc.setQueryData(key, before);
      setMessage(FAILED);
    }
  }

  const row = (s: AlertKindSetting) => (
    <li key={s.kind} className="stack-s" data-testid={`alert-kind-${s.kind}`}>
      <Toggle label={s.label} checked={s.is_on} onChange={(on) => flip(s.kind, on)} />
      <span className="muted small">{s.description}</span>
      {s.is_on && s.paused_until && <span className="muted small">Paused until {day(s.paused_until)} (Fewer like this)</span>}
    </li>
  );

  return (
    <div className="stack">
      <PageHeader title="Choose your alerts" back="/account/alerts" backLabel="Alerts" />
      {message && <p className="notice small" role="status">{message}</p>}
      {!q.data && (q.isError ? <p className="notice small" role="status">{FAILED}</p> : <PourLoader />)}
      {suggested.length > 0 && <Card title="Suggested for you"><ul className="rows">{suggested.map(row)}</ul></Card>}
      {others.length > 0 && <Card title={suggested.length ? "Other alerts" : "Alerts"}><ul className="rows">{others.map(row)}</ul></Card>}
      <Card>
        <p className="small">{LIMITS_LINE}</p>
        <p className="muted small">Switching a kind off removes its unread alerts. "Fewer like this" on an alert pauses that kind for 14 days.</p>
      </Card>
    </div>
  );
}
