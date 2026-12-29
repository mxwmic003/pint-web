import { SignUpNudge } from "./SignUpNudge";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { fetchPubScores, metres, type Pub } from "../lib/pubs";
import { serverMessage } from "../lib/sim";
import {
  CONDITION, distanceWords, fetchHereRadius, fetchRatingStatus, noteTitle, ratePint, ratePub, ratingsHere, reportRating, TASTE, visitText, type RatingStatus,
} from "../lib/ratings";
import { Card } from "./PageHeader";
import { ProgressButton, useProgress } from "./ProgressButton";
import { MOTION, reducedMotion } from "../lib/motion";

// A pub's ratings (the app's PubRatingsSection): scores from real visits, and rating after you've been. "I'm here":
// the browser checks you're within about 150 m of the pub; only "I'm here at this pub" is sent, never your location.

const one = (v: number | null | undefined) => (v == null ? "–" : v.toFixed(1));

/** Where you are right now, asked for once on a tap; never sent, never stored */
function whereAmI(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) { reject(new Error("This browser can't share your location.")); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => reject(new Error("Allow location for this site (in your browser's settings) so it can check you're at the pub.")),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  });
}

/** openRating: "Rate" from Home, Rate where you've been or a map pin opens the drink list straight away (2 Dec) */
/** hereSignal: the pub header's "I'm here" button (KPub) counts up; each new value runs the same check as the button here */
export function PubRatings({ pub, openRating = false, hereSignal = 0 }: { pub: Pub; openRating?: boolean; hereSignal?: number }) {
  const { session } = useAuth();
  const qc = useQueryClient();
  const scores = useQuery({ queryKey: ["pub_scores", pub.id], queryFn: () => fetchPubScores(pub.id) });
  const status = useQuery({ queryKey: ["ratings_status", pub.id, session?.user.id], queryFn: () => fetchRatingStatus(pub.id), enabled: !!session });
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState<"pint" | "pub" | null>(null);
  const [report, setReport] = useState<{ drink: string | null } | null>(null);
  const [how, setHow] = useState(false);
  const s = scores.data;
  const st = status.data;
  const opened = useRef(false);
  useEffect(() => {
    if (openRating && !opened.current && st?.can_rate && !st.own_pub) { opened.current = true; setForm("pint"); }
  }, [openRating, st]);

  async function imHere() {
    setChecking(true);
    setMessage(null);
    try {
      const at = await whereAmI();
      const radius = await qc.fetchQuery({ queryKey: ["im_here_radius_m"], queryFn: fetchHereRadius, staleTime: 10 * 60_000 });
      if (metres(at.lat, at.lng, pub.latitude, pub.longitude) > radius) {
        setMessage(`You need to be at the pub (within about ${distanceWords(radius)}) to use "I'm here".`);
        return;
      }
      qc.setQueryData(["ratings_status", pub.id, session?.user.id], await ratingsHere(pub.id));
      setMessage("You're here: you can rate this pub and its pints, and confirm prices.");
      setForm("pint"); // two taps (2 Dec): I'm here, then the pub's drinks pop up to rate
    } catch (e) {
      setMessage(e instanceof Error && !("code" in e) ? e.message : serverMessage(e));
    } finally { setChecking(false); }
  }
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!hereSignal) return;
    box.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    imHere();
  }, [hereSignal]); // eslint-disable-line react-hooks/exhaustive-deps
  const hereButton = <button className="secondary" onClick={imHere} disabled={checking}>{checking ? "Checking…" : "📍 I'm here"}</button>;
  const refresh = () => { qc.invalidateQueries({ queryKey: ["ratings_status", pub.id] }); qc.invalidateQueries({ queryKey: ["pub_scores", pub.id] }); qc.invalidateQueries({ queryKey: ["my_recent_visits"] }); };
  const done = () => { setForm(null); refresh(); };

  return (
    <Card title="Ratings" subtitle="From people who've been here" boxRef={box} label="Ratings">
      {s?.pub?.score != null ? (
        <div className="row-between">
          <span><span className="big-score">{one(s.pub.score)}</span><span className="muted small"> / 10</span></span>
          <span className="muted small">Service {one(s.pub.service)} · Atmosphere {one(s.pub.atmosphere)} · Value {one(s.pub.value)}</span>
        </div>
      ) : <p className="muted small">No pub score yet: it shows once {s?.min_raters ?? 3} people have rated.</p>}
      {s?.pub?.score != null && (
        <p className="muted tiny">{s.pub.raters} ratings · {s.pub.verified} from verified visits · <button className="link tiny" onClick={() => setReport({ drink: null })}>This score looks wrong</button></p>
      )}
      {(s?.drinks ?? []).map((d) => (
        <div key={d.drink} className="row compact">
          <span className="grow"><strong>{d.drink}</strong>
            {d.tags.length > 0 && <span className="muted small block">{d.tags.slice(0, 3).map((t) => `${noteTitle(t.tag)} ${t.pct}%`).join(" · ")}</span>}
            <span className="muted tiny block">{d.raters} ratings · {d.verified} verified · <button className="link tiny" onClick={() => setReport({ drink: d.drink })}>This score looks wrong</button></span></span>
          <span className="mono strong">{one(d.score)}</span>
        </div>
      ))}

      {report && <ReportScore pubId={pub.id} drink={report.drink} onDone={() => setReport(null)} />}

      <div className="stack-s rating-actions">
        {!session ? <SignUpNudge text="Sign up to rate pints and pubs you've been to." />
          : !st ? null
          : st.own_pub ? <p className="muted small">You can't rate your own pub.</p>
          : st.can_rate ? (
            <>
              {st.verified === false || !st.visit || st.visit === "unverified"
                ? <p className="notice small" data-testid="unverified">Unverified: we can't see a visit, so this rating counts much less. At the pub? Tap "I'm here" first.</p>
                : <p className="muted small">{visitText(st.visit)}{st.until ? ` You can rate here until ${new Date(st.until).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}.` : ""}</p>}
              <div className="button-row start">
                <button className="button small" onClick={() => setForm("pint")}>{(st.pints_left ?? 0) > 0 ? "⭐ Rate a pint" : "Change a pint rating"}</button>
                <button className="button small" disabled={st.pub_rating?.editable === false} onClick={() => setForm("pub")}>{st.pub_rating ? "Change your pub rating" : "🏠 Rate this pub"}</button>
                {!["pint", "photo", "check_in_nearby", "nearby"].includes(st.visit ?? "") && hereButton}
              </div>
            </>
          ) : (
            <>
              <p className="muted small">You can rate after you've been here: redeem a pint, scan the menu or a receipt, or tap "I'm here" while you're at the pub.</p>
              {hereButton}
            </>
          )}
        {message && <p className="small strong" role="status">{message}</p>}
      </div>

      {form === "pint" && st && <RatePint pub={pub} status={st} onDone={done} onSaved={refresh} />}
      {form === "pub" && <RatePub pub={pub} status={st} onDone={done} />}

      <button className="link small" aria-expanded={how} onClick={() => setHow(!how)}>ⓘ How ratings work</button>
      {how && <HowRatingsWork />}
    </Card>
  );
}

function Scores({ label, value, onChange, from = 0 }: { label: string; value: number | null; onChange: (v: number | null) => void; from?: number }) {
  return (
    <div className="score-buttons" role="group" aria-label={label}>
      {Array.from({ length: 11 - from }, (_, i) => i + from).map((n) => (
        <button key={n} type="button" className={value === n ? "on" : ""} aria-pressed={value === n} aria-label={`${label}: ${n} out of 10`}
          onClick={() => onChange(value === n ? null : n)}>{n}</button>
      ))}
    </div>
  );
}

// Two taps (2 Dec): a drink, then a score, and it's saved; tasting notes below are optional
function RatePint({ pub, status, onDone, onSaved }: { pub: Pub; status: RatingStatus; onDone: () => void; onSaved: () => void }) {
  const names = [...new Set([...pub.drinks.map((d) => d.name), ...(status.rated_drinks ?? []).map((d) => d.drink)])];
  const rated = (n: string) => status.rated_drinks?.find((d) => d.drink.toLowerCase() === n.toLowerCase());
  const [drink, setDrink] = useState<string | null>(null);
  const [score, setScore] = useState<number | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const toggle = (n: string) => setNotes((x) => (x.includes(n) ? x.filter((y) => y !== n) : [...x, n]));
  async function save(close: boolean, d = drink, sc = score) {
    if (!d || sc == null) return;
    setSaving(true);
    try {
      await ratePint(pub.id, d, sc, notes);
      setSaved(`Saved: ${d} ${sc}/10${status.verified === false ? " (unverified)" : ""}`);
      setMessage(null);
      if (close) onDone(); else onSaved();
    } catch (e) { setMessage(serverMessage(e)); } finally { setSaving(false); }
  }
  // Tapping a score saves it (when a drink is chosen)
  const pickScore = (v: number | null) => { setScore(v); if (v != null && drink) save(false, drink, v); };
  return (
    <section className="form rate-form" aria-label="Rate a pint">
      <h3>Which pint?</h3>
      {names.length === 0 && <p className="muted">This pub has no drinks listed yet.</p>}
      <div className="chips wrap">
        {names.map((n) => {
          const earlier = rated(n);
          const off = earlier?.editable === false || (!earlier && (status.pints_left ?? 0) === 0);
          return (
            <button key={n} type="button" className={`chip ${drink === n ? "on" : ""}`} aria-pressed={drink === n} disabled={off}
              onClick={() => { setDrink(n); if (earlier) { setScore(earlier.score); setNotes(earlier.tags); } }}>
              {n}{earlier ? (earlier.editable ? ` · you gave ${earlier.score}` : " · rated") : ""}
            </button>
          );
        })}
      </div>
      <h3>Out of 10</h3>
      <Scores label="Pint score" value={score} onChange={pickScore} />
      <p className="muted tiny">0 = undrinkable, 10 = perfect. Tapping a score saves it.</p>
      {saved && <p className="good small strong" role="status" data-testid="rate-saved">✓ {saved}</p>}
      <h3>Taste (optional)</h3>
      <div className="chips wrap">{TASTE.map((n) => <button key={n} type="button" className={`chip ${notes.includes(n) ? "on" : ""}`} aria-pressed={notes.includes(n)} onClick={() => toggle(n)}>{noteTitle(n)}</button>)}</div>
      <h3>How it was kept (optional)</h3>
      <div className="chips wrap">{CONDITION.map((n) => <button key={n} type="button" className={`chip ${notes.includes(n) ? "on" : ""}`} aria-pressed={notes.includes(n)} onClick={() => toggle(n)}>{noteTitle(n)}</button>)}</div>
      {message && <p className="error" role="alert">{message}</p>}
      <div className="button-row start">
        <button className="primary" disabled={saving || !drink || score == null} onClick={() => save(true)}>{saving ? "Saving…" : saved ? "Save with tasting notes" : "Save rating"}</button>
        <button className="link" onClick={onDone}>{saved ? "Done" : "Cancel"}</button>
      </div>
      <p className="muted tiny">You can change it for 24 hours. Ratings are anonymous: only totals are shown, never who rated.</p>
    </section>
  );
}

function RatePub({ pub, status, onDone }: { pub: Pub; status?: RatingStatus; onDone: () => void }) {
  const e = status?.pub_rating;
  const [overall, setOverall] = useState<number | null>(e?.overall ?? null);
  const [service, setService] = useState<number | null>(e?.service ?? null);
  const [atmosphere, setAtmosphere] = useState<number | null>(e?.atmosphere ?? null);
  const [value, setValue] = useState<number | null>(e?.value ?? null);
  const [toilets, setToilets] = useState<number | null>(null);
  const progress = useProgress();   // button → progress → tick (Standard §5.1 #6), then the form closes
  const [message, setMessage] = useState<string | null>(null);
  async function save() {
    if (overall == null) return;
    try {
      await progress.run(() => ratePub(pub.id, { overall, service, atmosphere, value, toilets }));
      window.setTimeout(onDone, reducedMotion() ? 0 : MOTION.standard * 3);   // let the tick show
    } catch (err) { setMessage(serverMessage(err)); }
  }
  return (
    <section className="form rate-form" aria-label={`Rate ${pub.name}`}>
      <h3>Overall, out of 10</h3><Scores label="Overall" value={overall} onChange={setOverall} />
      <h3>Service (optional)</h3><Scores label="Service" value={service} onChange={setService} />
      <h3>Atmosphere (optional)</h3><Scores label="Atmosphere" value={atmosphere} onChange={setAtmosphere} />
      <h3>Value (optional)</h3><Scores label="Value" value={value} onChange={setValue} />
      <h3>Clean toilets (optional)</h3><Scores label="Toilets" value={toilets} onChange={setToilets} from={1} />
      <p className="muted tiny">1 = awful, 10 = spotless. This adds to the pub's toilet score under "What's here".</p>
      {message && <p className="error" role="alert">{message}</p>}
      <div className="button-row start">
        <ProgressButton state={progress.state} label="Save rating" working="Saving…" done="Saved" disabled={overall == null} onClick={save} />
        <button className="link" onClick={onDone}>Cancel</button>
      </div>
      <p className="muted tiny">You can change it for 24 hours. Only your latest rating of this pub counts.</p>
    </section>
  );
}

function ReportScore({ pubId, drink, onDone }: { pubId: number; drink: string | null; onDone: () => void }) {
  const { session } = useAuth();
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  if (!session) return <p className="muted small"><Link to="/account">Sign in</Link> to report a score. <button className="link" onClick={onDone}>Close</button></p>;
  return (
    <section className="form rate-form" aria-label="Report a score">
      <h3>{drink ? `${drink}'s score looks wrong?` : "The pub's score looks wrong?"}</h3>
      <textarea rows={2} maxLength={300} placeholder="What looks wrong (optional)" value={reason} onChange={(e) => setReason(e.target.value)} />
      <p className="muted tiny">If a score looks fake or wrong, we'll look at the ratings behind it.</p>
      {message ? <p className="good small strong" role="status">{message}</p> : (
        <div className="button-row start">
          <button className="button small" onClick={async () => { try { await reportRating(pubId, drink, reason.trim() || null); setMessage("Thanks, we'll take a look."); } catch (e) { setMessage(serverMessage(e)); } }}>Report it</button>
          <button className="link" onClick={onDone}>Cancel</button>
        </div>
      )}
    </section>
  );
}

/** How ratings work (the law expects us to explain how scores are made and checked) */
export function HowRatingsWork() {
  return (
    <ul className="ticks small">
      <li>Only people who've been to the pub in the last 48 hours. A redeemed Pint Trader pint or a photo of the menu or a receipt counts most. Your phone being at the pub ("I'm here") counts less, and a check-in on its own least, because nothing checks where a check-in was made. A check-in together with "I'm here" counts in between.</li>
      <li>Pub owners can't rate their own pubs. Nobody is ever paid, rewarded or given points for rating.</li>
      <li>A score shows once 3 people have rated (5 for a pub on the map and in "Best pubs" lists). Until there are plenty of ratings, a score is pulled toward the city average, so one 10 out of 10 can't top a list.</li>
      <li>Ratings from the last 12 months count, and the last 90 days count double. New accounts count half. Each person's latest rating of a drink or a pub is the one that counts.</li>
      <li>"Verified" means the rating came from a redeemed pint or a menu or receipt photo.</li>
      <li>Sudden bursts of ratings from new accounts, and runs of extreme scores from weak visits, stop counting until we've looked at them. People whose scores are always far from everyone else's count a little less. You can report any score that looks wrong.</li>
      <li>Ratings are anonymous. Only totals are shown, never who rated or when, and pubs see the same totals as everyone else. You can see and delete your own ratings in Account. Ratings are deleted after 12 months.</li>
    </ul>
  );
}
