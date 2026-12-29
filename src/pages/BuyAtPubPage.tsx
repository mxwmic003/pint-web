import { useCallback, useMemo, useState } from "react";
import { Link, Navigate, useParams } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { money, useCity, type City } from "../lib/city";
import { CityPrice } from "../components/CityPrice";
import { usePcRate } from "../lib/barPrice";
import { buyingOpen } from "../lib/payments";
import { matchesType, loadTypeFilter, saveTypeFilter } from "../lib/drinkTypes";
import { matchesSearch, noMatchText } from "../lib/search";
import { changePercentOf, changeText, fetchCheapestPubs, fetchMarketHistory, fetchMarketOverview, MARKET_RANGES, MARKET_SORTS, sortMarket, type MarketDrink, type MarketSort } from "../lib/realMarket";
import { isDeal, livePrice, type Pub } from "../lib/pubs";
import { PageHeader } from "../components/PageHeader";
import { TypeFilterBar } from "../components/TypeFilterBar";
import { Segmented } from "../components/PageHeader";
import { SimpleChart } from "../components/charts/SimpleChart";
import { SkeletonChart, SkeletonRows } from "../components/Skeleton";

// Market > Buy at a pub (#/market/pubs; the app's MarketView in "Buy at a pub" mode): every drink at London's pubs at
// real prices. Tap one for the pubs selling it, cheapest first; the pub page has the Buy buttons. Only while buying is
// open (real money switched on, or the TEST project): otherwise it goes back to the Market.
export function BuyAtPubPage() {
  const { city } = useCity();
  const rate = usePcRate(city);
  const [sort, setSort] = useState<MarketSort>("Movers");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState(loadTypeFilter);
  const market = useQuery({ queryKey: ["market_overview", city.id], queryFn: () => fetchMarketOverview(city), refetchInterval: 60_000, enabled: buyingOpen(rate.live) });
  const shown = useMemo(() => sortMarket((market.data ?? []).filter((d) => matchesType(d.drink_type, typeFilter)
    && (!search.trim() || matchesSearch(d.drink_name, search, {}))), sort), [market.data, typeFilter, search, sort]);
  if (!buyingOpen(rate.live)) return <Navigate to="/market" replace />;

  return (
    <div className="stack">
      <PageHeader title="Buy at a pub" back="/market" backLabel="Market" />
      <ModeExplainer />
      {!city.buying_enabled && <NotOpenHere name={city.name} />}
      <input type="search" className="search" placeholder="Search drinks or breweries" aria-label="Search drinks or breweries"
        value={search} onChange={(e) => setSearch(e.target.value)} />
      <TypeFilterBar selected={typeFilter} available={(market.data ?? []).map((d) => d.drink_type)}
        onChange={(v) => { setTypeFilter(v); saveTypeFilter(v); }} />
      <div className="segmented" role="group" aria-label="Sort">
        {MARKET_SORTS.map((s) => <button key={s} type="button" className={sort === s ? "on" : ""} aria-pressed={sort === s} onClick={() => setSort(s)}>{s}</button>)}
      </div>
      <section className="card" aria-label="Drinks">
        {market.isPending && <SkeletonRows rows={6} card={false} label="Opening the market…" />}
        {market.isError && <p className="error">Couldn't load the market. <button className="link" onClick={() => market.refetch()}>Try again</button></p>}
        {market.data && shown.length === 0 && <p className="muted" role="status">{search ? noMatchText(search, typeFilter) : "No drinks here yet."}</p>}
        <ul className="rows" data-testid="buy-drinks">
          {shown.map((d) => <DrinkRow key={d.drink_name} d={d} city={city} />)}
        </ul>
      </section>
    </div>
  );
}

function ModeExplainer() {
  return (
    <section className="card row k-mode-explainer">
      <span aria-hidden="true">🍺</span>
      <span><strong className="block">Buying a pint to drink at a pub</strong>
        <span className="muted small">Live prices from real pubs. Pick a pub, pay in the app and redeem at that pub's bar.</span></span>
    </section>
  );
}

/** Cape Town (42a): prices to look at, but no buying until the city's buying_enabled is switched on */
export function NotOpenHere({ name }: { name: string }) {
  return <p className="notice small" role="status" data-testid="buying-not-open-city">Buying isn't open in {name} yet</p>;
}

function DrinkRow({ d, city }: { d: MarketDrink; city: City }) {
  const pct = changePercentOf(d);
  return (
    <li>
      <Link className="row link-row" to={`/market/pubs/${encodeURIComponent(d.drink_name)}`} data-testid="buy-drink-row">
        <span className="grow"><span className="row-title block">{d.drink_name}</span>
          <span className="muted small">{d.pubs} {d.pubs === 1 ? "pub" : "pubs"}{d.buyable_pubs > 0 ? ` · ${d.buyable_pubs} on Pint Trader` : ""}</span></span>
        <span className="row-right"><span className="number">{money(d.low_price, city)}</span>
          {Math.abs(pct) >= 0.05 && <span className={`small mono ${pct > 0 ? "up" : "down"}`}>{pct > 0 ? "▲" : "▼"} {Math.abs(pct).toFixed(1)}%</span>}</span>
      </Link>
    </li>
  );
}

/** One drink (#/market/pubs/:drink; the app's DrinkMarketView): the numbers, then where to buy it, cheapest first */
export function BuyDrinkPage() {
  const name = decodeURIComponent(useParams().drink ?? "");
  const { city } = useCity();
  const rate = usePcRate(city);
  const open = buyingOpen(rate.live);
  const market = useQuery({ queryKey: ["market_overview", city.id], queryFn: () => fetchMarketOverview(city), enabled: open });
  const buyHere = useQuery({ queryKey: ["cheapest_pubs_for", city.id, name, true], queryFn: () => fetchCheapestPubs(name, city, 10, true), enabled: open });
  const notYet = useQuery({ queryKey: ["cheapest_pubs_for", city.id, name, false], queryFn: () => fetchCheapestPubs(name, city, 5, false), enabled: open });
  const [hours, setHours] = useState(24);
  const axisMoney = useCallback((n: number) => money(n, city), [city]);
  const history = useQuery({ queryKey: ["market_history", city.id, name, hours], queryFn: () => fetchMarketHistory(name, hours, city), enabled: open });
  if (!open) return <Navigate to="/market" replace />;
  const d = market.data?.find((x) => x.drink_name === name);
  const points = history.data ?? [];
  const first = points[0]?.price ?? d?.avg_price ?? 0;
  const last = points[points.length - 1]?.price ?? d?.avg_price ?? 0;
  const moved = changeText(first, last);

  return (
    <div className="stack">
      <PageHeader title={name} back="/market/pubs" backLabel="Buy at a pub" />
      {d && (
        <>
          <section className="hero">
            <div className="label">{(d.drink_type ?? "Drink").toUpperCase()} · {city.name.toUpperCase()}</div>
            <div className="hero-number"><span data-testid="drink-price">{money(last, city)}</span>
              <span className={`mono strong small ${moved === "No change" ? "muted" : last > first ? "up" : "down"}`} data-testid="drink-change">{moved}</span></div>
            <p className="hero-muted small">Average across {d.pubs} {d.pubs === 1 ? "pub" : "pubs"}</p>
          </section>
          {history.isPending ? <SkeletonChart label="Loading the chart…" />
            : <SimpleChart points={points} format={axisMoney} emptyText="Not enough history yet. Prices started recording on 19 Nov, so this chart fills in as prices move." />}
          <Segmented label="Chart range" value={hours} onChange={setHours} options={MARKET_RANGES} />
          <div className="k-stat-grid">
            {([["Lowest now", money(d.low_price, city)], ["Highest now", money(d.high_price, city)], ["Normal avg", money(d.normal_price, city)],
               ["Pubs", String(d.pubs)], ["On deal", String(d.deals)], ["Traded 24h", String(d.pints_24h)]] as const).map(([t, v]) => (
              <div key={t} className="card k-stat"><span className="muted small block">{t}</span><span className="number">{v}</span></div>
            ))}
          </div>
        </>
      )}
      <section className="card" aria-label="Buy on Pint Trader">
        <h2>Buy on Pint Trader</h2>
        {!city.buying_enabled && <NotOpenHere name={city.name} />}
        <p className="muted small">Cheapest first. Pay in the app, redeem at the bar.</p>
        {buyHere.isPending && <SkeletonRows rows={3} card={false} label="Finding pubs…" />}
        {buyHere.data?.length === 0 && <p className="muted">No pubs on Pint Trader sell {name} yet. Ask one of the pubs below to join.</p>}
        <ul className="rows" data-testid="buy-here">{(buyHere.data ?? []).map((p) => <PubLink key={p.id} pub={p} drink={name} city={city} />)}</ul>
      </section>
      {!!notYet.data?.length && (
        <section className="card k-not-yet" aria-label="Not on Pint Trader yet">
          <h2>Not on Pint Trader yet</h2>
          <p className="muted small">Prices only. You can't buy here in the app yet.</p>
          <ul className="rows">{notYet.data.map((p) => <PubLink key={p.id} pub={p} drink={name} city={city} />)}</ul>
        </section>
      )}
    </div>
  );
}

function PubLink({ pub, drink, city }: { pub: Pub; drink: string; city: City }) {
  const match = pub.drinks.find((x) => x.name === drink);
  return (
    <li>
      <Link className="row link-row" to={`/prices/pub/${pub.id}`}>
        <span className="grow"><span className="row-title block">{pub.name}</span><span className="muted small">{pub.area}</span></span>
        {match && <span className="row-right"><CityPrice price={livePrice(match)} ml={match.serving_ml} city={city} />
          {isDeal(match) && <span className="deal-tag tiny">DEAL</span>}</span>}
        <span className="muted" aria-hidden="true">›</span>
      </Link>
    </li>
  );
}
