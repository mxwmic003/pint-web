import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { money, useCity } from "../lib/city";
import { fetchPubsIn, metres, searchPubs } from "../lib/pubs";
import { useMyLocation } from "../lib/pubHooks";
import { serverMessage } from "../lib/sim";
import { understand } from "../lib/forYou";
import { LIVE_SQL } from "../config";
import { createCrawl, createCrawlWithStops, LIKE_TYPES, likesFromPreferences, PACE_NOTE, planRoute, splitPlanWords, walkMinutes, type RoutePlan } from "../lib/crawls";
import { PageHeader } from "../components/PageHeader";
import { LineCrawl } from "../components/LineCrawl";
import { fetchTransitLines } from "../lib/lines";

// Explore > Plan a crawl (#/crawl/plan). Pick where to start (the nearest pub is filled in if the browser knows where
// you are; the location is never sent), optionally say what you want ("4 cheap pubs ending near Liverpool St"), and the
// server orders the pubs by walking route (37a, plan_crawl_route). Every stop can then be swapped, moved or removed
// before saving (create_crawl_with_stops). The words use the same AI search allowance (20 a day) as Ask.
const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

export function CrawlPlanPage() {
  const { session, ready } = useAuth();
  if (!ready) return <PageHeader title="Plan a crawl" back="/explore" backLabel="Explore" />;
  if (!session) {
    return (
      <div className="stack">
        <PageHeader title="Plan a crawl" back="/explore" backLabel="Explore" />
        <section className="card empty"><h2>Sign up to plan a crawl</h2>
          <Link className="button primary" to="/account?create=1" data-testid="sign-up-nudge">Sign up or sign in</Link></section>
      </div>
    );
  }
  return <Planner />;
}

function Planner() {
  const { city } = useCity();
  const me = useMyLocation();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const inAnHour = new Date(Date.now() + 60 * 60_000);
  inAnHour.setMinutes(0, 0, 0);
  const [title, setTitle] = useState("Pub crawl");
  const [startsAt, setStartsAt] = useState(local(inAnHour));
  const [stops, setStops] = useState(4);
  const [minutes, setMinutes] = useState(60);
  const [likes, setLikes] = useState<string[]>(likesFromPreferences);
  const [words, setWords] = useState("");
  const [search, setSearch] = useState("");
  const typed = useDeferredValue(search.trim());
  const found = useQuery({ queryKey: ["pub-search", city.id, typed], queryFn: () => searchPubs(typed, city), enabled: typed.length >= 2 });
  const [start, setStart] = useState<{ id: number; name: string } | null>(null);
  const [plan, setPlan] = useState<RoutePlan | null>(null);
  const [chosen, setChosen] = useState<{ pub_id: number; pub: string; area: string | null }[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [along, setAlong] = useState(false);   // Plan a crawl › Along a line (51a)
  // only where the city has lines (the app hides it too while a city's list is empty)
  const lines = useQuery({ queryKey: ["transit_lines", city.id], queryFn: () => fetchTransitLines(city.id), enabled: LIVE_SQL.lines, staleTime: 3600_000 });
  const hasLines = (lines.data?.length ?? 0) > 0;

  // The nearest pub as the start, when the browser already knows where you are (worked out here, never sent)
  const near = useQuery({
    queryKey: ["pubs-in-start", me.at?.lat, me.at?.lng], enabled: !!me.at,
    queryFn: () => fetchPubsIn({ minLat: me.at!.lat - 0.01, maxLat: me.at!.lat + 0.01, minLng: me.at!.lng - 0.015, maxLng: me.at!.lng + 0.015 }),
  });
  const nearest = useMemo(() => {
    if (!me.at || !near.data?.length) return null;
    return [...near.data].sort((a, b) => metres(me.at!.lat, me.at!.lng, a.latitude, a.longitude) - metres(me.at!.lat, me.at!.lng, b.latitude, b.longitude))[0];
  }, [near.data, me.at]);
  useEffect(() => { if (nearest && !start) setStart({ id: nearest.id, name: nearest.name }); }, [nearest, start]);

  async function makePlan() {
    if (!start) { setMessage("Choose where to start: type a pub's name and tap it."); return; }
    setBusy(true); setMessage(null);
    if (!LIVE_SQL.simFixes) {
      // Until 37a is live: the server plans and saves it straight away (31a), as before
      try {
        const code = await createCrawl({ title: title.trim() || "Pub crawl", startPub: start.id, startsAt: new Date(startsAt).toISOString(), stops, minutes, likes });
        qc.invalidateQueries({ queryKey: ["my_crawls"] });
        navigate(`/crawl/${code}`);
      } catch (e) { setMessage(serverMessage(e)); setBusy(false); }
      return;
    }
    try {
      const split = words.trim() ? splitPlanWords(words) : { stops: null, end: null, rest: "" };
      const query = split.rest ? await understand(split.rest, city.id) : {};
      const n = split.stops ?? stops;
      if (split.stops) setStops(split.stops);
      const p = await planRoute({ startPub: start.id, end: split.end, query: query as Record<string, unknown>, stops: n,
                                  startsAt: new Date(startsAt).toISOString(), minutes });
      setPlan(p);
      setChosen(p.stops.map((s) => ({ pub_id: s.pub_id, pub: s.pub, area: s.area })));
      if (p.stops.length < 2) setMessage("Not enough pubs matched near there. Try fewer words or another start.");
    } catch (e) { setMessage(e instanceof Error && !("code" in e) ? e.message : serverMessage(e)); }
    finally { setBusy(false); }
  }

  async function save() {
    setBusy(true); setMessage(null);
    try {
      const code = await createCrawlWithStops({ title: title.trim() || "Pub crawl", pubIds: chosen.map((c) => c.pub_id),
        startsAt: new Date(startsAt).toISOString(), minutes, likes });
      qc.invalidateQueries({ queryKey: ["my_crawls"] });
      navigate(`/crawl/${code}`);
    } catch (e) { setMessage(serverMessage(e)); setBusy(false); }
  }

  const move = (i: number, by: number) => setChosen((c) => { const n = [...c]; const [x] = n.splice(i, 1); n.splice(i + by, 0, x); return n; });
  const others = (plan?.others ?? []).filter((o) => !chosen.some((c) => c.pub_id === o.pub_id));

  return (
    <div className="stack">
      <PageHeader title="Plan a crawl" back="/explore" backLabel="Explore" />
      {LIVE_SQL.lines && hasLines && (
        <div className="segmented" role="group" aria-label="How to plan" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <button type="button" aria-pressed={!along} onClick={() => setAlong(false)}>From a pub</button>
          <button type="button" aria-pressed={along} onClick={() => setAlong(true)}>Along a line</button>
        </div>
      )}
      {along && hasLines ? <LineCrawl startsAt={startsAt} setStartsAt={setStartsAt} minutes={minutes} /> : <>
      <section className="card form stack-s" aria-label="Plan a crawl">
        {LIVE_SQL.simFixes && <>
        <label>Plan it for me (optional)
          <input value={words} onChange={(e) => setWords(e.target.value)} maxLength={200}
            placeholder="e.g. 4 cheap pubs in Shoreditch ending near Liverpool St" aria-describedby="plan-words-note" /></label>
        <p className="muted tiny" id="plan-words-note">Only these words go to Pint Trader's AI (they count towards your 20 searches a day), never your location.</p>
        </>}
        <h3>Start at</h3>
        {start ? <p className="row-between"><strong data-testid="plan-start">{start.name}</strong><button type="button" className="link" onClick={() => setStart(null)}>Change</button></p> : (
          <>
            <input type="search" aria-label="Search pubs" placeholder="Type a pub's name" value={search} onChange={(e) => setSearch(e.target.value)} />
            <ul className="rows">{(found.data ?? []).slice(0, 8).map((p) => (
              <li key={p.id}><button type="button" className="plain-button" onClick={() => { setStart({ id: p.id, name: p.name }); setSearch(""); }}>
                <strong className="block">{p.name}</strong><span className="muted small">{p.area ?? ""}</span></button></li>
            ))}</ul>
            {!me.at && <button type="button" className="link small" onClick={me.ask}>📍 Start at the pub nearest me</button>}
          </>
        )}
        <label>Name<input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} /></label>
        <label>Starts<input type="datetime-local" value={startsAt} min={local(new Date())} max={local(new Date(Date.now() + 14 * 86_400_000))} onChange={(e) => setStartsAt(e.target.value)} /></label>
        <label>Stops<select value={stops} onChange={(e) => setStops(Number(e.target.value))}>{[2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} stops</option>)}</select></label>
        <label>Minutes at each<select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>{[45, 60, 75, 90, 105, 120].map((n) => <option key={n} value={n}>{n} minutes</option>)}</select></label>
        <h3>What you like</h3>
        <div className="chips wrap" role="group" aria-label="What you like">
          {LIKE_TYPES.map((t) => <button key={t} type="button" className={`chip ${likes.includes(t) ? "on" : ""}`} aria-pressed={likes.includes(t)}
            onClick={() => setLikes(likes.includes(t) ? likes.filter((x) => x !== t) : [...likes, t])}>{t}</button>)}
        </div>
        <button type="button" className="primary" disabled={busy} onClick={makePlan}>{busy && !plan ? "Planning…" : plan ? "Plan again" : "Plan"}</button>
        {message && <p className="error" role="alert">{message}</p>}
        <p className="muted tiny">{PACE_NOTE}</p>
      </section>

      {plan && chosen.length > 0 && (
        <section className="card stack-s" aria-label="Your stops">
          <h2>Your stops</h2>
          {plan.end && <p className="muted small">Ending near {plan.end.name}</p>}
          <ol className="rows">
            {chosen.map((c, i) => {
              const s = plan.stops.find((x) => x.pub_id === c.pub_id);
              return (
                <li key={c.pub_id} className="row" data-testid="plan-stop" style={{ alignItems: "flex-start" }}>
                  <span className="stop-number" aria-hidden="true">{i + 1}</span>
                  <span className="grow">
                    <strong className="block">{c.pub}</strong>
                    <span className="muted small block">{[c.area, s && i > 0 ? `${walkMinutes(s.walk_m)} min walk` : null,
                      s?.cheapest ? `${s.cheapest.name} ${money(s.cheapest.price, city)}` : null].filter(Boolean).join(" · ")}</span>
                    {others.length > 0 && (
                      <select aria-label={`Swap stop ${i + 1}`} value="" onChange={(e) => {
                        const o = others.find((x) => x.pub_id === Number(e.target.value));
                        if (o) setChosen((cur) => cur.map((x, j) => (j === i ? { pub_id: o.pub_id, pub: o.pub, area: o.area } : x)));
                      }}>
                        <option value="">Swap for…</option>
                        {others.map((o) => <option key={o.pub_id} value={o.pub_id}>{o.pub}{o.area ? ` · ${o.area}` : ""}</option>)}
                      </select>
                    )}
                  </span>
                  <span className="button-row">
                    <button type="button" className="secondary small" aria-label={`Move stop ${i + 1} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                    <button type="button" className="secondary small" aria-label={`Move stop ${i + 1} down`} disabled={i === chosen.length - 1} onClick={() => move(i, 1)}>↓</button>
                    <button type="button" className="secondary danger small" aria-label={`Remove stop ${i + 1}`} disabled={chosen.length <= 2}
                      onClick={() => setChosen((cur) => cur.filter((_, j) => j !== i))}>✕</button>
                  </span>
                </li>
              );
            })}
          </ol>
          <p className="muted tiny">Each stop must be within about a 25-minute walk of the one before; the server checks when you save.</p>
          <button type="button" className="primary" disabled={busy || chosen.length < 2} onClick={save}>{busy ? "Saving…" : "Save the crawl"}</button>
          <p className="muted tiny">{PACE_NOTE}</p>
        </section>
      )}
      </>}
    </div>
  );
}
