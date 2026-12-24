import { NewCityBanner } from "../components/NewCityBanner";
import { useDeferredValue, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router";
import { fetchPubsIn, featured, isDeal, livePrice, metres, rankPrice, searchPubs, type Pub } from "../lib/pubs";
import { money, servingLabel, useCity } from "../lib/city";
import { applyFilters, matchPub, setFilters, useFilters } from "../lib/filters";
import { useFeatureList, useMatchInputs, useMyLocation } from "../lib/pubHooks";
import { PageHeader, Segmented } from "../components/PageHeader";
import { PubRow } from "../components/PubRow";
import { ExploreBar, ExploreSwitch } from "../components/ExplorePill";
import { CityChip } from "../components/CityChip";
import { ActiveFilterBar, FilterButton, FilterSheet } from "../components/FilterSheet";
import { SkeletonRows } from "../components/Skeleton";

type Sort = "nearest" | "cheapest" | "nearby";
const SORTS: { label: string; value: Sort }[] = [{ label: "Nearest", value: "nearest" }, { label: "Cheapest", value: "cheapest" }, { label: "Best Nearby", value: "nearby" }];

// Explore's list (the old Prices tab; the app's ContentView list): pubs near you (or the city centre), sorted, filtered, searchable
export function PricesPage() {
  const { city } = useCity();
  const me = useMyLocation();
  const [sort, setSort] = useState<Sort>("nearest");
  const [search, setSearch] = useState("");
  const [sheet, setSheet] = useState(false);
  const filters = useFilters();
  const query = useDeferredValue(search.trim());

  // Load the pubs around you, or around the city's centre until you tap "Near me" (the app loads the same box)
  const centre = me.at ?? { lat: city.centre_lat, lng: city.centre_lng };
  const box = { minLat: centre.lat - 0.02, maxLat: centre.lat + 0.02, minLng: centre.lng - 0.03, maxLng: centre.lng + 0.03 };
  const loaded = useQuery({ queryKey: ["pubs-in", box], queryFn: () => fetchPubsIn(box), refetchInterval: 60_000 });
  const found = useQuery({ queryKey: ["pub-search", city.id, query], queryFn: () => searchPubs(query, city), enabled: query.length >= 2 });

  const nearby = useMemo(() => {
    const pubs = loaded.data ?? [];
    return me.at ? pubs.filter((p) => metres(me.at!.lat, me.at!.lng, p.latitude, p.longitude) < 2000) : pubs;
  }, [loaded.data, me.at]);
  const inputs = useMatchInputs(nearby, city);
  const { data: featureList = [] } = useFeatureList();
  const filtered = useMemo(() => applyFilters(nearby, filters, inputs), [nearby, filters, inputs]);

  const sorted = useMemo(() => {
    // distance from you, or from the city centre the list is showing until you tap "Near me"
    const dist = (p: Pub) => metres(centre.lat, centre.lng, p.latitude, p.longitude);
    const price = (p: Pub) => rankPrice(featured(p)!, city);   // per 500 ml in Cape Town (42a)
    let list: Pub[];
    if (sort === "nearest") list = [...filtered].sort((a, b) => dist(a) - dist(b));
    else if (sort === "cheapest") list = filtered.filter((p) => featured(p)).sort((a, b) => price(a) - price(b));
    else list = me.at ? filtered.filter((p) => featured(p) && dist(p) < 1600).sort((a, b) => price(a) - price(b)) : [];
    return list.slice(0, 50);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtered, sort, me.at, centre.lat, centre.lng, city]);

  const searching = query.length >= 2;
  const results = useMemo(() => {
    const list = found.data ?? [];
    return me.at ? [...list].sort((a, b) => metres(me.at!.lat, me.at!.lng, a.latitude, a.longitude) - metres(me.at!.lat, me.at!.lng, b.latitude, b.longitude)) : list;
  }, [found.data, me.at]);

  return (
    <div className="stack">
      <PageHeader title="Explore" action={<CityChip />} />
      <ExploreBar />
      <ExploreSwitch showing="list" />
      <NewCityBanner />
      {!searching && <IndexCard pubs={nearby} nearMe={!!me.at} />}

      <input type="search" className="search" placeholder="Search pubs by name" aria-label="Search pubs by name" value={search}
        onChange={(e) => setSearch(e.target.value)} />

      {searching ? (
        <section className="card">
          {found.isPending ? <p className="muted">Searching…</p>
            : results.length === 0 ? <p className="muted">No pubs called "{query}" in {city.name}.</p>
            : <ul className="rows">{results.map((p) => <PubRow key={p.id} pub={p} city={city} at={me.at} />)}</ul>}
        </section>
      ) : (
        <>
          <div className="toolbar">
            <Segmented label="Sort by" value={sort} onChange={setSort} options={SORTS} />
            <div className="toolbar-row">
              <button type="button" className="secondary" onClick={me.ask} disabled={me.asking}>{me.at ? "📍 Near me ✓" : me.asking ? "Finding you…" : "📍 Near me"}</button>
              <FilterButton onOpen={() => setSheet(true)} />
              <Link className="secondary" to="/prices/best">⭐ Best rated</Link>
            </div>
            {me.problem && <p className="muted small">{me.problem}</p>}
            {!me.at && <p className="muted tiny">Showing central {city.name}. "Near me" uses your location in this browser only; it's never sent.</p>}
          </div>
          <ActiveFilterBar features={featureList} />

          <section className="card">
            {loaded.isError ? <p className="error">Couldn't load pubs. <button className="link" onClick={() => loaded.refetch()}>Try again</button></p>
              : loaded.isPending ? <SkeletonRows rows={6} card={false} label="Loading pubs…" />
              : sorted.length === 0 ? (
                filters.selected.length ? (
                  <div className="empty">
                    <h2>No pubs match these filters</h2>
                    <p className="muted">Try fewer filters, or switch on "Include unconfirmed".</p>
                    <button className="secondary" onClick={() => setFilters({ ...filters, selected: [] })}>Clear filters</button>
                  </div>
                ) : <p className="muted">{sort === "nearby" && !me.at ? 'Tap "Near me" to see the best value within a mile.' : sort === "nearest" ? "There are no pubs near you." : "No pubs with prices near you yet."}</p>
              ) : (
                <ul className="rows content-in">
                  {sorted.map((p) => <PubRow key={p.id} pub={p} city={city} at={me.at} match={filters.selected.length ? matchPub(p, filters, inputs) : undefined} />)}
                </ul>
              )}
          </section>
          <p className="muted small note">Prices are per {servingLabel(city)}, from pubs, their websites and drinkers. Pubs on Pint Trader sell pints ahead at these prices.</p>
        </>
      )}

      <FilterSheet open={sheet} onClose={() => setSheet(false)} count={sorted.length} features={featureList} pins={inputs.pins}
        sunReason={inputs.sunReason} city={city} />
    </div>
  );
}

/** The app's MarketHeader: the average featured pint around you, deals live, and the best deal right now */
export function IndexCard({ pubs, nearMe }: { pubs: Pub[]; nearMe: boolean }) {
  const { city } = useCity();
  const priced = pubs.filter((p) => featured(p));
  if (!priced.length) return null;
  const avg = priced.reduce((s, p) => s + livePrice(featured(p)!), 0) / priced.length;
  const normal = priced.reduce((s, p) => s + featured(p)!.price, 0) / priced.length;
  const deals = priced.filter((p) => isDeal(featured(p)!));
  const best = [...deals].sort((a, b) => (featured(b)!.price - livePrice(featured(b)!)) - (featured(a)!.price - livePrice(featured(a)!)))[0];
  const gap = normal - avg;
  return (
    <section className="hero">
      <div className="label">PINT INDEX · {nearMe ? "NEAR YOU" : city.name.toUpperCase()}</div>
      <div className="hero-number"><span>{money(avg, city)}</span>
        <small className={gap > 0.005 ? "hero-accent-text" : ""}>{gap > 0.005 ? `▼ ${money(gap, city)} below normal` : "At normal prices"}</small>
      </div>
      <p className="hero-muted small">Average featured {servingLabel(city)} across {priced.length} pubs · {deals.length} {deals.length === 1 ? "deal" : "deals"} live</p>
      {best && <p className="hero-muted small strong">▼ Best deal right now: {featured(best)!.name} at {best.name}, {money(livePrice(featured(best)!), city)}</p>}
    </section>
  );
}
