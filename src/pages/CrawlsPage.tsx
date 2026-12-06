import { lazy, Suspense, useDeferredValue, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { money, useCity } from "../lib/city";
import { searchPubs } from "../lib/pubs";
import { serverMessage } from "../lib/sim";
import {
  createCrawl, fetchCrawl, fetchCrawlChoices, fetchMyCrawls, joinCrawl, leaveCrawl, LIKE_TYPES, likesFromPreferences, likesLine,
  PACE_NOTE, replanCrawl, shareText, stopDetails, voteCrawlSwap, walkMinutes, type CrawlStop,
} from "../lib/crawls";
import { Card, PageHeader } from "../components/PageHeader";

const CrawlMap = lazy(() => import("../components/CrawlMap"));

function SignUpFirst({ title }: { title: string }) {
  return (
    <div className="stack">
      <PageHeader title={title} back="/account" backLabel="Me" />
      <section className="card empty"><h2>Sign up to plan a crawl</h2>
        <Link className="button primary" to="/account?create=1" data-testid="sign-up-nudge">Sign up or sign in</Link></section>
    </div>
  );
}

const longWhen = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));
const shortWhen = (iso: string, timeZone: string) =>
  new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));

/** Me > Pub crawls: your crawls, join one with a code, or plan one (the app's CrawlsView) */
export function CrawlsPage() {
  const { session, ready } = useAuth();
  const { city } = useCity();
  const navigate = useNavigate();
  const mine = useQuery({ queryKey: ["my_crawls", session?.user.id], queryFn: fetchMyCrawls, enabled: !!session });
  const [code, setCode] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [planning, setPlanning] = useState(false);
  if (!ready) return <PageHeader title="Pub crawls" back="/account" backLabel="Me" />;
  if (!session) return <SignUpFirst title="Pub crawls" />;

  async function join() {
    try { const c = await joinCrawl(code); navigate(`/crawl/${c}`); } catch (e) { setMessage(serverMessage(e)); }
  }
  return (
    <div className="stack">
      <PageHeader title="Pub crawls" back="/account" backLabel="Me" />
      <Card>
        <p className="muted">Plan an evening with friends: short walks, prices and deals at each stop.</p>
        {planning ? <PlanCrawl onCancel={() => setPlanning(false)} /> : <button className="primary" onClick={() => setPlanning(true)}>Plan a crawl</button>}
      </Card>
      <Card>
        <form className="inline-form" onSubmit={(e) => { e.preventDefault(); if (code.trim()) join(); }}>
          <input aria-label="Join with a code" placeholder="Join with a code" value={code} onChange={(e) => setCode(e.target.value)} autoCapitalize="characters" autoCorrect="off" spellCheck={false} />
          <button className="secondary" disabled={!code.trim()}>Join</button>
        </form>
        <p className="muted small">Joining shares the drink types you picked as favourites with this crawl only, so the plan suits everyone.</p>
      </Card>
      {message && <p className="error" role="alert">{message}</p>}
      {(mine.data?.length ?? 0) > 0 && (
        <section className="card" aria-label="Your crawls">
          <h2>Your crawls</h2>
          <ul className="rows">
            {mine.data!.map((c) => (
              <li key={c.code}><Link className="link-row row-between" to={`/crawl/${c.code}`}>
                <span><strong className="block">{c.title}</strong>
                  <span className="muted small">{shortWhen(c.starts_at, city.time_zone)} · {c.stops} stops · {c.members} {c.members === 1 ? "person" : "people"}</span></span>
                <span className="muted">›</span></Link></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

/** Plan a crawl: title, start time, stops, minutes at each, the first pub, and what you like */
function PlanCrawl({ onCancel }: { onCancel: () => void }) {
  const { city } = useCity();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [title, setTitle] = useState("Pub crawl");
  const inAnHour = new Date(Date.now() + 60 * 60_000);
  inAnHour.setMinutes(0, 0, 0);
  const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
  const [startsAt, setStartsAt] = useState(local(inAnHour));
  const [stops, setStops] = useState(3);
  const [minutes, setMinutes] = useState(60);
  const [likes, setLikes] = useState<string[]>(likesFromPreferences);
  const [search, setSearch] = useState("");
  const typed = useDeferredValue(search.trim());
  const found = useQuery({ queryKey: ["pub-search", city.id, typed], queryFn: () => searchPubs(typed, city), enabled: typed.length >= 2 });
  const [start, setStart] = useState<{ id: number; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function plan() {
    if (!start) return;
    setBusy(true);
    try {
      const code = await createCrawl({ title: title.trim() || "Pub crawl", startPub: start.id, startsAt: new Date(startsAt).toISOString(), stops, minutes, likes });
      qc.invalidateQueries({ queryKey: ["my_crawls"] });
      navigate(`/crawl/${code}`);
    } catch (e) { setMessage(serverMessage(e)); setBusy(false); }
  }
  return (
    <section className="form stack-s" aria-label="Plan a crawl">
      <label>Name<input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} /></label>
      <label>Starts<input type="datetime-local" value={startsAt} min={local(new Date())} max={local(new Date(Date.now() + 14 * 86_400_000))} onChange={(e) => setStartsAt(e.target.value)} /></label>
      <label>Stops
        <select value={stops} onChange={(e) => setStops(Number(e.target.value))}>{[2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} stops</option>)}</select></label>
      <label>Minutes at each
        <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>{[45, 60, 75, 90, 105, 120].map((n) => <option key={n} value={n}>{n} minutes</option>)}</select></label>
      <h3>Start at</h3>
      {start ? <p className="row-between"><strong>{start.name}</strong><button type="button" className="link" onClick={() => setStart(null)}>Change</button></p> : (
        <>
          <input type="search" aria-label="Search pubs" placeholder="Search pubs" value={search} onChange={(e) => setSearch(e.target.value)} />
          <ul className="rows">{(found.data ?? []).slice(0, 8).map((p) => (
            <li key={p.id}><button type="button" className="plain-button" onClick={() => { setStart({ id: p.id, name: p.name }); setSearch(""); }}>
              <strong className="block">{p.name}</strong><span className="muted small">{p.area ?? ""}</span></button></li>
          ))}</ul>
        </>
      )}
      <h3>What you like</h3>
      <div className="chips wrap" role="group" aria-label="What you like">
        {LIKE_TYPES.map((t) => <button key={t} type="button" className={`chip ${likes.includes(t) ? "on" : ""}`} aria-pressed={likes.includes(t)}
          onClick={() => setLikes(likes.includes(t) ? likes.filter((x) => x !== t) : [...likes, t])}>{t}</button>)}
      </div>
      <p className="muted tiny">Shared with this crawl only, as counts ("2 like Stout"), never who chose what.</p>
      <p className="muted tiny">{PACE_NOTE}</p>
      {message && <p className="error" role="alert">{message}</p>}
      <div className="button-row start">
        <button type="button" className="primary narrow" disabled={!start || busy} onClick={plan}>{busy ? "Planning…" : "Plan"}</button>
        <button type="button" className="link" onClick={onCancel}>Cancel</button>
      </div>
    </section>
  );
}

/** One crawl (#/crawl/CODE, the link in the app's invite): the map, the stops, who's coming, swap votes */
export function CrawlPage() {
  const code = (useParams().code ?? "").toUpperCase();
  const { session, ready } = useAuth();
  const { city } = useCity();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const crawl = useQuery({ queryKey: ["crawl", code, session?.user.id], queryFn: () => fetchCrawl(code), enabled: !!session, retry: false });
  const [swapping, setSwapping] = useState<CrawlStop | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [shared, setShared] = useState<string | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["crawl", code] });

  if (!ready) return <PageHeader title="Pub crawl" back="/account/crawls" backLabel="Pub crawls" />;
  if (!session) return <SignUpFirst title="Pub crawl" />;

  async function act(work: () => Promise<unknown>, leaving = false) {
    try { await work(); setMessage(null); qc.invalidateQueries({ queryKey: ["my_crawls"] }); if (leaving) navigate("/account/crawls"); else refresh(); }
    catch (e) { setMessage(serverMessage(e)); }
  }
  async function share(text: string) {
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); setShared("Copied. Paste it into a message to your friends."); }
    } catch { /* closed */ }
  }

  const c = crawl.data;
  if (crawl.isError) {
    // Not in this crawl yet (an invite link): offer to join
    return (
      <div className="stack">
        <PageHeader title="Pub crawl" back="/account/crawls" backLabel="Pub crawls" />
        <section className="card stack-s">
          <h2>Join this crawl?</h2>
          <p className="muted">Code {code}. Joining shares the drink types you picked as favourites with this crawl only, so the plan suits everyone.</p>
          <button className="primary" onClick={() => act(() => joinCrawl(code))}>Join the crawl</button>
          {message && <p className="error" role="alert">{message}</p>}
        </section>
      </div>
    );
  }
  return (
    <div className="stack">
      <PageHeader title={c?.title ?? "Pub crawl"} back="/account/crawls" backLabel="Pub crawls" />
      {!c ? <p className="muted">Loading…</p> : (
        <>
          <Suspense fallback={<div className="crawl-map" />}><CrawlMap stops={c.stops} /></Suspense>
          <section className="card" aria-label="Stops">
            <h2 className="small">{longWhen(c.starts_at, city.time_zone)} · {c.minutes_per_stop} min a stop</h2>
            <ul className="rows">
              {c.stops.map((s) => (
                <li key={s.position} className="row" data-testid={`crawl-stop-${s.position}`} style={{ alignItems: "flex-start" }}>
                  <span className="stop-number" aria-hidden="true">{s.position}</span>
                  <span className="grow">
                    <Link className="strong block" to={`/prices/pub/${s.pub_id}`}>{s.pub}</Link>
                    <span className="muted small block">{stopDetails(s, city.time_zone)}</span>
                    {s.cheapest && <span className="small block">{s.cheapest.name} {money(s.cheapest.price, city)}{s.deal_percent != null ? ` · deal ${Math.round(s.deal_percent)}% off then` : ""}</span>}
                    {s.votes > 0 && <span className="accent tiny block">{s.votes} {s.votes === 1 ? "vote" : "votes"} to swap</span>}
                  </span>
                  {s.position > 1 && <button className="secondary small" data-testid={`crawl-swap-${s.position}`} onClick={() => setSwapping(s)}>Swap</button>}
                </li>
              ))}
            </ul>
            <p className="muted tiny">Prices are today's; deals are the pub's own at that time. Hours from OpenStreetMap.</p>
          </section>
          {swapping && <SwapStop code={code} stop={swapping} onDone={() => { setSwapping(null); refresh(); }} />}
          <section className="card" aria-label="Who's coming">
            <h2>Who's coming</h2>
            <p data-testid="crawl-members">{c.members.join(", ")}</p>
            {Object.keys(c.likes).length > 0 && <p className="muted small">{likesLine(c.likes)}</p>}
            <button className="secondary" data-testid="crawl-share" onClick={() => share(shareText(c))}>Invite friends (code {c.code})</button>
            {shared && <p className="muted small" role="status">{shared}</p>}
          </section>
          <section className="card stack-s">
            {c.is_organiser ? (
              <>
                <button className="secondary" onClick={() => act(() => replanCrawl(code))}>Re-plan with everyone's likes</button>
                <button className="secondary danger" onClick={() => { if (confirm("Cancel the crawl for everyone?")) act(() => leaveCrawl(code), true); }}>Cancel the crawl</button>
              </>
            ) : <button className="secondary danger" onClick={() => act(() => leaveCrawl(code), true)}>Leave the crawl</button>}
            <p className="muted tiny">{PACE_NOTE}</p>
          </section>
          {message && <p className="error" role="alert">{message}</p>}
        </>
      )}
    </div>
  );
}

/** Vote to swap a stop: pubs near the stop before; more than half the group agreeing swaps it */
function SwapStop({ code, stop, onDone }: { code: string; stop: CrawlStop; onDone: () => void }) {
  const choices = useQuery({ queryKey: ["crawl_choices", code, stop.position], queryFn: () => fetchCrawlChoices(code, stop.position) });
  const [message, setMessage] = useState<string | null>(null);
  async function vote(pubId: number) {
    try {
      const r = await voteCrawlSwap(code, stop.position, pubId);
      if (r === "swapped") onDone(); else setMessage("Vote counted. It swaps when more than half the group agrees.");
    } catch (e) { setMessage(serverMessage(e)); }
  }
  return (
    <section className="card" aria-label={`Swap stop ${stop.position}`}>
      <div className="row-between"><h2>Swap stop {stop.position}</h2><button className="link" onClick={onDone}>Done</button></div>
      <ul className="rows">
        {(choices.data ?? []).map((ch) => (
          <li key={ch.pub_id}><button type="button" className="plain-button row-between" data-testid="crawl-choice" onClick={() => vote(ch.pub_id)}>
            <span><span className="block">{ch.pub}</span><span className="muted small">{walkMinutes(ch.walk_m)} min walk from the stop before</span></span>
            <span>{stop.my_vote === ch.pub_id && <span className="accent">✓ </span>}{ch.votes > 0 && <strong className="small">{ch.votes}</strong>}</span>
          </button></li>
        ))}
      </ul>
      <p className="muted tiny">More than half the group voting for the same pub swaps it.</p>
      {message && <p className="small" role="status">{message}</p>}
    </section>
  );
}
