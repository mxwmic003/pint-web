import { useMemo, useState } from "react";
import { Link } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { useCity } from "../lib/city";
import { areasMatching, fetchAreaPoints, fetchPubsIn, metres } from "../lib/pubs";
import { serverMessage } from "../lib/sim";
import { deleteMyRating, fetchBestRated, fetchMyRatings, fetchRatedDrinks, noteTitle, searchDrinkNames } from "../lib/ratings";
import { Card, PageHeader } from "../components/PageHeader";
import { PubLink } from "../components/PubLink";

const when = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

// Account > My ratings (the app's MyRatingsView): only you can see this list
export function MyRatingsPage() {
  const { session, ready } = useAuth();
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["my_ratings", session?.user.id], queryFn: fetchMyRatings, enabled: !!session });
  const [message, setMessage] = useState<string | null>(null);
  if (!ready) return <PageHeader title="My ratings" back="/account" backLabel="Me" />;
  if (!session) return <div className="stack"><PageHeader title="My ratings" back="/account" backLabel="Me" /><section className="card empty"><h2>Sign in to see your ratings</h2><Link className="button primary" to="/account">Sign in</Link></section></div>;
  const rows = list.data ?? [];
  return (
    <div className="stack">
      <PageHeader title="My ratings" back="/account" backLabel="Me" />
      {list.isFetched && rows.length === 0 && <p className="muted">You haven't rated anything yet. Open a pub you've been to and tap Rate.</p>}
      <section className="card">
        <ul className="rows">
          {rows.map((r) => (
            <li key={r.kind + r.rating_id} className="row" aria-label={`My rating: ${r.drink ?? r.pub}`}>
              <span className="grow">
                <span className="strong block">{r.kind === "pint" ? `${r.drink} at ${r.pub}` : r.pub}</span>
                <span className="muted small block">
                  {r.kind === "pub" ? [r.service != null && `Service ${r.service}`, r.atmosphere != null && `Atmosphere ${r.atmosphere}`, r.value != null && `Value ${r.value}`].filter(Boolean).join(" · ")
                    : r.tags.map(noteTitle).join(" · ")}
                </span>
                <span className="muted tiny block">{when(r.rated_at)}{r.verified === false ? " · unverified" : ""}{r.editable ? " · you can change it on the pub page for 24 hours" : ""}</span>
              </span>
              <span className="row-right">
                <span className="mono strong">{r.score}/10</span>
                <button className="link danger-text small" onClick={async () => {
                  try { await deleteMyRating(r.kind, r.rating_id); setMessage(null); } catch (e) { setMessage(serverMessage(e)); }
                  qc.invalidateQueries({ queryKey: ["my_ratings"] });
                }}>Delete</button>
              </span>
            </li>
          ))}
        </ul>
      </section>
      {message && <p className="error" role="alert">{message}</p>}
      <p className="muted small">Only you can see this list.</p>
    </div>
  );
}

// Best rated (the app's BestRatedView): the best pubs, or the best of one drink, near you, in an area, or the whole city
export function BestRatedPage() {
  const { city } = useCity();
  const [drink, setDrink] = useState<string | null>(null);
  const [area, setArea] = useState<string | null>(null);
  const [areaInput, setAreaInput] = useState("");
  const areaPoints = useQuery({ queryKey: ["area_points", city.id], queryFn: () => fetchAreaPoints(city), enabled: areaInput.trim().length > 0, staleTime: 60 * 60_000 });
  const areaMatches = useMemo(() => areasMatching(areaPoints.data ?? [], areaInput), [areaPoints.data, areaInput]);
  const [drinkSearch, setDrinkSearch] = useState("");
  const [finding, setFinding] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const rows = useQuery({ queryKey: ["best_rated", city.id, drink, area], queryFn: () => fetchBestRated(drink, area, city) });
  const rated = useQuery({ queryKey: ["rated_drinks", city.id, area], queryFn: () => fetchRatedDrinks(area, city) });
  const searched = useQuery({ queryKey: ["drink-names", drinkSearch.trim()], queryFn: () => searchDrinkNames(drinkSearch), enabled: drinkSearch.trim().length >= 2 });
  const place = area ?? city.name;
  const title = drink ? `Best ${drink} in ${place}` : `Best pubs in ${place}`;

  // The area of the pub nearest you ("Clapham · SW4"), worked out in this browser: your location isn't sent
  function nearMe() {
    if (!("geolocation" in navigator)) { setProblem("This browser can't share your location."); return; }
    setFinding(true);
    navigator.geolocation.getCurrentPosition(async (p) => {
      const at = { lat: p.coords.latitude, lng: p.coords.longitude };
      const pubs = await fetchPubsIn({ minLat: at.lat - 0.01, maxLat: at.lat + 0.01, minLng: at.lng - 0.015, maxLng: at.lng + 0.015 }).catch(() => []);
      const nearest = [...pubs].sort((a, b) => metres(at.lat, at.lng, a.latitude, a.longitude) - metres(at.lat, at.lng, b.latitude, b.longitude))[0];
      const name = nearest?.area?.split(" · ")[0] ?? null;
      setArea(name);
      setProblem(name ? null : `No pubs near you: showing all of ${city.name}.`);
      setFinding(false);
    }, () => { setProblem("Location is off for this site. Type an area instead."); setFinding(false); }, { timeout: 10_000, maximumAge: 5 * 60_000 });
  }

  return (
    <div className="stack">
      <PageHeader title="Best rated" back="/explore" backLabel="Explore" />
      <Card title="What">
        <div className="chips wrap">
          <button className={`chip ${drink == null ? "on" : ""}`} aria-pressed={drink == null} onClick={() => setDrink(null)}>Pubs</button>
          {(rated.data ?? []).slice(0, 12).map((d) => (
            <button key={d.drink} className={`chip ${drink === d.drink ? "on" : ""}`} aria-pressed={drink === d.drink} onClick={() => setDrink(d.drink)}>{d.drink}</button>
          ))}
        </div>
        <input type="search" className="search" aria-label="Search any drink" placeholder="Search any drink" value={drinkSearch} onChange={(e) => setDrinkSearch(e.target.value)} />
        {drinkSearch.trim().length >= 2 && (
          <div className="chips wrap">
            {(searched.data ?? []).map((n) => <button key={n} className="chip" onClick={() => { setDrink(n); setDrinkSearch(""); }}>{n}</button>)}
            {searched.isFetched && searched.data?.length === 0 && <span className="muted small">No other drink called that</span>}
          </div>
        )}
      </Card>
      <Card title="Where">
        <div className="chips wrap">
          <button className="chip" onClick={nearMe} disabled={finding}>{finding ? "Finding you…" : "📍 Near me"}</button>
          <button className={`chip ${area == null ? "on" : ""}`} aria-pressed={area == null} onClick={() => setArea(null)}>All {city.name}</button>
          {area && <span className="chip on">{area}</span>}
        </div>
        <input type="search" aria-label="Area or postcode" placeholder="Area or postcode, e.g. Clapham, SW4" value={areaInput} onChange={(e) => setAreaInput(e.target.value)} />
        {areaInput.trim() && (
          <ul className="rows" aria-label="Areas">
            {areaMatches.map((m) => (
              <li key={m.name}><button type="button" className="link-row row-between plain-button" onClick={() => { setArea(m.name); setAreaInput(""); }}>
                <span>{m.name}</span><span className="muted small">{m.pubs} {m.pubs === 1 ? "pub" : "pubs"}</span></button></li>
            ))}
            {areaPoints.isError && <li className="muted small">Couldn't load the list of areas. Check your connection and try again.</li>}
            {areaPoints.isPending && <li className="muted small">Loading areas…</li>}
            {areaPoints.isSuccess && areaMatches.length === 0 && <li className="muted small">No neighbourhood or postcode district called that</li>}
          </ul>
        )}
        <p className="muted tiny">Search for any neighbourhood or postcode district, like Clapham or SW4. Worked out in this browser: your location isn't sent.</p>
        {problem && <p className="muted small">{problem}</p>}
      </Card>
      <section className="card">
        <h2>{title}</h2>
        {rows.isFetched && (rows.data ?? []).length === 0 && (
          <p className="muted">{drink ? `No ${drink} here has enough ratings yet (a pint needs 3 people).` : "No pubs here have enough ratings yet (a pub needs 5 people)."}</p>
        )}
        <ol className="rows best">
          {(rows.data ?? []).map((r) => (
            <li key={r.pub_id}>
              <PubLink className="link-row row" pubId={r.pub_id} aria-label={`${r.place}. ${r.pub}, ${r.score.toFixed(1)}`}>
                <span className="place mono accent">{r.place}</span>
                <span className="grow"><span className="row-title block">{r.pub}</span><span className="muted small">{r.area ?? ""} · {r.raters} ratings</span></span>
                <span className="mono strong">{r.score.toFixed(1)}</span>
              </PubLink>
            </li>
          ))}
        </ol>
        <p className="muted small">From ratings after real visits. A pint needs 3 people and a pub 5 before it's listed. How ratings work is on every pub page.</p>
      </section>
    </div>
  );
}
