import { useState } from "react";
import { Link } from "react-router";
import { GUEST_ASSISTANT, LIVE_SQL, TASTE_OPT_IN } from "../config";
import { useAuth } from "../lib/auth";
import { useCity } from "../lib/city";
import { useMyLocation } from "../lib/pubHooks";
import {
  askAssistant, askAssistantGuest, assistantRequest, CHOICE_KEY, GUEST_JOBS, GUEST_PER_DAY, GuestRefused, LEARN_LABEL, LEARN_TEXT, footnote, isMissing, JOBS, UNAVAILABLE, useAlerts, useExperience, useTasteProfile,
  type AssistantAnswer, type GuestAnswer, type Job,
} from "../lib/aiCore";
import { Toggle } from "./Toggle";
import { Turnstile, type CheckState } from "./Turnstile";

// AI core screens shared by several pages (the app's AICore.swift, word for word). See src/lib/aiCore.ts.

/** The welcome's last step: the opt-in, OFF until chosen, with what it means in one line */
export function LearnToggle() {
  const [on, setOn] = useState(() => { try { return localStorage.getItem(CHOICE_KEY) === "true"; } catch { return false; } });
  return (
    <div className="card stack-s" data-testid="onboarding-learn">
      <Toggle label={LEARN_LABEL} checked={on}
        onChange={(v) => { setOn(v); try { localStorage.setItem(CHOICE_KEY, String(v)); } catch { /* fine */ } }} />
      <p className="muted small" data-testid="learn-text">{LEARN_TEXT} <Link to="/privacy">Privacy policy</Link></p>
    </div>
  );
}

const FORWARD: Record<string, { title: string; to: string }> = {
  price_scout: { title: "Price Scout", to: "/account/price-scout" },
  report_price: { title: "Report a price", to: "/prices/report" },
  passport: { title: "Pint passport", to: "/account/passport" },
  crawls: { title: "Pub crawls", to: "/account/crawls" },
  friends: { title: "Friends", to: "/friends" },
  practice_market: { title: "Practice market", to: "/market" },
  pint_stats: { title: "Pint Stats", to: "/market/stats" },
  best_rated: { title: "Best rated", to: "/prices/best" },
  your_taste: { title: "Your taste", to: "/account/taste" },
  // match_day: no screen of its own yet, so left out (as on the app)
};

/** Up to 3 shortcuts at the top of For you, from the plan's bring_forward; each opens a screen the site already has */
export function BringForwardChips() {
  const plan = useExperience();
  const keys = plan.bring_forward.filter((k) => FORWARD[k]).slice(0, 3);
  if (!keys.length) return null;
  return (
    <nav className="chips forward-chips" aria-label="Shortcuts" data-testid="home-forward">
      {keys.map((k) => (
        <Link key={k} className="chip forward-chip" to={FORWARD[k].to} data-testid={`forward-${k}`}>{FORWARD[k].title}</Link>
      ))}
    </nav>
  );
}

/** Ask the assistant (signed in; above the search, which works as before) */
export function AssistantSection() {
  const { city } = useCity();
  const me = useMyLocation();
  const [job, setJob] = useState<Job>("find_pub");
  const [text, setText] = useState("");
  const [answer, setAnswer] = useState<AssistantAnswer | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [working, setWorking] = useState(false);
  const example = JOBS.find((j) => j.job === job)!.example;

  async function ask() {
    setWorking(true); setUnavailable(false);
    try {
      setAnswer(await askAssistant(assistantRequest(job, text, city.id, me.at)));   // the location only if already known
    } catch {
      // Not deployed (404), over a limit, offline or broken: say so plainly; search below still works
      setAnswer(null); setUnavailable(true);
    } finally { setWorking(false); }
  }

  const note = answer ? footnote(answer.source) : null;
  return (
    <section className="card stack-s" aria-labelledby="assistant-title" data-testid="assistant">
      <h2 id="assistant-title">Ask the assistant</h2>
      <div className="chips" role="group" aria-label="What to ask">
        {JOBS.map((j) => (
          <button key={j.job} type="button" className={`chip${j.job === job ? " on" : ""}`} aria-pressed={j.job === job}
            data-testid={`assistant-job-${j.job}`} onClick={() => setJob(j.job)}>{j.title}</button>
        ))}
      </div>
      <form className="stack-s" onSubmit={(e) => { e.preventDefault(); ask(); }}>
        <textarea rows={2} aria-label={JOBS.find((j) => j.job === job)!.title} placeholder={example} value={text}
          onChange={(e) => setText(e.target.value)} maxLength={400} data-testid="assistant-field" />
        <button className="primary" disabled={working} data-testid="assistant-ask">{working ? "Asking…" : "Ask"}</button>
      </form>
      <p className="muted tiny">Sends only your words, the city and, if your browser already knows it, roughly where you are (to about 100 m).</p>
      {unavailable && <p className="small" role="status" data-testid="assistant-unavailable">{UNAVAILABLE}</p>}
      {answer && (
        <div className="stack-s" aria-live="polite">
          <p data-testid="assistant-answer">{answer.text}</p>
          {answer.pubs.length > 0 && (
            <ul className="rows">
              {answer.pubs.map((p) => (
                <li key={p.id}>
                  <Link className="link-row" to={`/prices/pub/${p.id}`} data-testid="assistant-pub">
                    <strong className="block">{p.name}</strong>
                    {p.area && <span className="muted small">{p.area}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {note && <p className="muted tiny" data-testid="assistant-source">{note}</p>}
        </div>
      )}
    </section>
  );
}

/** Signed in and on this server: the assistant above Ask's search; guests get 3 questions a day (30 Dec) */
export function AssistantIfAvailable() {
  const { session, ready } = useAuth();
  if (LIVE_SQL.aiCore && session) return <AssistantSection />;
  return ready && !session && GUEST_ASSISTANT ? <GuestAssistantSection /> : null;
}

/** Ask the assistant as a guest: 3 questions a day in this browser, an "are you human?" check on each, then sign up */
export function GuestAssistantSection() {
  const { city } = useCity();
  const me = useMyLocation();
  const [job, setJob] = useState<Job>("find_pub");
  const [text, setText] = useState("");
  const [answer, setAnswer] = useState<GuestAnswer | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [used, setUsed] = useState(false);
  const [working, setWorking] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [check, setCheck] = useState<CheckState>("loading");
  const [resetKey, setResetKey] = useState(0);
  const jobs = JOBS.filter((j) => GUEST_JOBS.includes(j.job));
  const example = jobs.find((j) => j.job === job)!.example;

  async function ask() {
    if (!token) return;
    setWorking(true); setProblem(null);
    try {
      const a = await askAssistantGuest(assistantRequest(job, text, city.id, me.at), token);
      setAnswer(a);
      if (a.left === 0) setUsed(true);
    } catch (e) {
      setAnswer(null);
      if (e instanceof GuestRefused) { setProblem(e.message); if (e.limit) setUsed(true); } else setProblem(UNAVAILABLE);
    } finally { setWorking(false); setToken(null); setResetKey((k) => k + 1); }   // each question needs a fresh check
  }

  const note = answer ? footnote(answer.source) : null;
  return (
    <section className="card stack-s" aria-labelledby="assistant-title" data-testid="assistant-guest">
      <h2 id="assistant-title">Ask the assistant</h2>
      <p className="muted small">Try it without an account: {GUEST_PER_DAY} questions a day.</p>
      {!used && (
        <>
          <div className="chips" role="group" aria-label="What to ask">
            {jobs.map((j) => (
              <button key={j.job} type="button" className={`chip${j.job === job ? " on" : ""}`} aria-pressed={j.job === job}
                data-testid={`assistant-job-${j.job}`} onClick={() => setJob(j.job)}>{j.title}</button>
            ))}
          </div>
          <form className="stack-s" onSubmit={(e) => { e.preventDefault(); ask(); }}>
            <textarea rows={2} aria-label={jobs.find((j) => j.job === job)!.title} placeholder={example} value={text}
              onChange={(e) => setText(e.target.value)} maxLength={300} data-testid="assistant-field" />
            <Turnstile onToken={(t, state) => { setToken(t); setCheck(state); }} resetKey={resetKey} />
            <button className="primary" disabled={working || !token || check !== "done"} data-testid="assistant-ask">{working ? "Asking…" : "Ask"}</button>
          </form>
          <p className="muted tiny">Sends only your words, the city and, if your browser already knows it, roughly where you are (to about 100 m).</p>
        </>
      )}
      {problem && <p className="small" role="status" data-testid="assistant-problem">{problem}</p>}
      {answer && (
        <div className="stack-s" aria-live="polite">
          <p data-testid="assistant-answer">{answer.text}</p>
          {answer.pubs.length > 0 && (
            <ul className="rows">
              {answer.pubs.map((p) => (
                <li key={p.id}>
                  <Link className="link-row" to={`/prices/pub/${p.id}`} data-testid="assistant-pub">
                    <strong className="block">{p.name}</strong>
                    {p.area && <span className="muted small">{p.area}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {note && <p className="muted tiny" data-testid="assistant-source">{note}</p>}
          {answer.left != null && answer.left > 0 && <p className="muted small" data-testid="assistant-left">{answer.left === 1 ? "1 question left today." : `${answer.left} questions left today.`}</p>}
        </div>
      )}
      {used && <Link to="/account?create=1" className="button primary" data-testid="assistant-sign-up">Sign up for more</Link>}
    </section>
  );
}

/** One Me panel (the same look as AccountPage's MeCard) */
function Row({ to, title, detail, testid, badge }: { to: string; title: string; detail: string; testid: string; badge?: React.ReactNode }) {
  return (
    <Link to={to} className="card card-link me-card" data-testid={testid}>
      <span className="me-card-body"><span className="strong">{title}</span><span className="muted small block">{detail}</span></span>
      <span className="me-card-end">{badge}<span className="chev" aria-hidden="true">›</span></span>
    </Link>
  );
}

/** Me › What we think you like (signed in; hidden while 47c isn't on the server) */
export function TasteRow() {
  const q = useTasteProfile();
  if (!LIVE_SQL.aiCore || (q.error && isMissing(q.error))) return null;
  if (!TASTE_OPT_IN && !q.data?.learning) return null;   // on live only for someone already learning, until Michael approves
  return (
    <Row to="/account/taste" testid="me-taste-profile" title="What we think you like"
      detail={q.data?.learning ? "Learned from your ratings. See it, reset it or turn it off." : "Off. Switch on to let Pint Trader learn from your ratings."} />
  );
}

/** Me › Alerts (signed in; hidden while 47e isn't on the server), with a dot while any is unread */
export function AlertsRow() {
  const q = useAlerts();
  if (!LIVE_SQL.aiCore || (q.error && isMissing(q.error))) return null;
  const unread = (q.data ?? []).filter((a) => !a.is_read).length;
  return (
    <Row to="/account/alerts" testid="me-alerts" title="Alerts"
      detail="Only the kinds you choose, at most 3 a day. Each says why you're seeing it."
      badge={unread > 0 ? <span className="unread-dot" role="img" aria-label={`${unread} unread`} data-testid="me-alerts-unread" /> : null} />
  );
}
