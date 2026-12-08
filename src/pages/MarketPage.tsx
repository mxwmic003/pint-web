import { useCity } from "../lib/city";
import { LIVE_SQL } from "../config";
import { useMemo, useState } from "react";
import { PracticeTag } from "../components/PracticeTag";
import { CityChip } from "../components/CityChip";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { fetchHoldings, fetchNewsFeed, fetchSimAccount, fetchSimMarket, joinSimMarket, serverMessage, STARTING_CREDITS } from "../lib/sim";
import { changePercent, gbp, pc } from "../lib/format";
import { loadTypeFilter, matchesType, saveTypeFilter } from "../lib/drinkTypes";
import { useAuth } from "../lib/auth";
import { TypeFilterBar } from "../components/TypeFilterBar";
import { TypeIndexCard } from "../components/TypeIndexCard";
import { fetchCatalogueFor, matchesSearch, noMatchText } from "../lib/search";
import { Card, PageHeader } from "../components/PageHeader";
import { LeaderboardCard } from "../components/LeaderboardCard";
import { WeekendCupCard } from "../components/WeekendCupCard";
import { TradeFeed } from "../components/TradeFeed";
import { FlapText } from "../components/k/FlapText";
import { FlipDigits } from "../components/k/FlipDigits";
import { Ticker } from "../components/k/Ticker";
import { PourLoader } from "../components/k/PourLoader";

// The practice market: trade drinks with 100 Pint Credits (PC) (the app's Practice screen)
export function MarketPage() {
  const { city } = useCity();
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const [typeFilter, setTypeFilter] = useState(loadTypeFilter);
  const [search, setSearch] = useState("");
  const searching = search.trim().length > 0;
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const market = useQuery({ queryKey: ["sim_market"], queryFn: fetchSimMarket, refetchInterval: 10_000 });
  const news = useQuery({ queryKey: ["news", 10], queryFn: () => fetchNewsFeed(10), refetchInterval: 60_000 });
  const account = useQuery({ queryKey: ["sim_account", session?.user.id], queryFn: fetchSimAccount, enabled: !!session, refetchInterval: 10_000 });
  const holdings = useQuery({ queryKey: ["holdings", session?.user.id], queryFn: fetchHoldings, enabled: !!account.data, refetchInterval: 10_000 });

  const names = (market.data ?? []).map((d) => d.drink_name);
  const catalogue = useQuery({ queryKey: ["catalogue-for", names.join("|")], queryFn: () => fetchCatalogueFor(names), enabled: names.length > 0, staleTime: 3600_000 });
  const shown = useMemo(() => (market.data ?? [])
    .filter((d) => matchesType(d.drink_type, typeFilter) && matchesSearch(d.drink_name, search, catalogue.data ?? {}))
    .map((d) => ({ ...d, change: changePercent(d.price, d.open_price) }))
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change)), [market.data, typeFilter, search, catalogue.data]);

  // The ticker: the biggest moves today, whatever the filter
  const moves = useMemo(() => (market.data ?? []).map((d) => ({ name: d.drink_name, price: d.price.toFixed(2), change: changePercent(d.price, d.open_price) }))
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change)).slice(0, 8), [market.data]);

  const holdingsValue = (holdings.data ?? []).reduce((sum, h) => sum + h.price * h.quantity, 0);
  const total = (account.data?.cash ?? 0) + holdingsValue;
  const gain = total - STARTING_CREDITS;

  // The one story most worth reading: the most talked-about live story, else the latest
  const live = (news.data ?? []).filter((n) => n.is_live);
  const top = live.length ? live.reduce((a, b) => (b.cheers + b.comments > a.cheers + a.comments ? b : a)) : news.data?.[0];

  async function join() {
    setJoining(true);
    try {
      await joinSimMarket();
      await queryClient.invalidateQueries();
    } catch (e) { setError(serverMessage(e)); } finally { setJoining(false); }
  }

  return (
    <div className="stack">
      <PageHeader title="Market" action={<CityChip />} display={<FlapText text="Market" size="sm" />} />
      <PracticeTag />
      <Ticker items={moves} />
      {session && account.data ? (
        <section className="hero">
          <div className="label">YOUR PRACTICE ACCOUNT</div>
          <div className="hero-number">
            <span>{pc(total)}</span><span className="pc-currency" data-testid="pc-currency">· practice {city.currency_symbol}</span>
            <small className={gain >= 0 ? "hero-good" : "hero-bad"}>{gain >= 0 ? "▲ +" : "▼ −"}{pc(Math.abs(gain))}</small>
          </div>
          <p className="hero-muted small">Cash {pc(account.data.cash)} · Drinks {pc(holdingsValue)}</p>
          <p className="hero-muted small" data-testid="practice-money-note">Practice money, worth nothing in real {city.currency_symbol} · <Link to="/market/portfolio">Where it went</Link></p>
        </section>
      ) : session && account.isPending ? (
        <section className="hero" aria-busy="true">
          <div className="label">YOUR PRACTICE ACCOUNT</div>
          <PourLoader label="Opening your account…" />
        </section>
      ) : (
        <section className="hero">
          <div className="label">PRACTICE TRADING</div>
          <h2 className="hero-title">Trade drinks like stocks with 100 Pint Credits (PC)</h2>
          <p className="hero-muted">Practice money, worth nothing in real {city.currency_symbol}. Prices move all day with demand, news and other traders. See if you can top the leaderboard.</p>
          {session ? (
            <button className="button primary-on-hero" disabled={joining} onClick={join}>
              {joining ? "Opening…" : "Start with 100 Pint Credits (PC)"}
            </button>
          ) : (
            <Link to="/account?create=1" className="button primary-on-hero" data-testid="sign-up-nudge">Sign up to start practice trading</Link>
          )}
        </section>
      )}
      {error && <p className="error">{error}</p>}

      <input type="search" className="search" placeholder="Search drinks or breweries" aria-label="Search drinks or breweries"
        value={search} onChange={(e) => setSearch(e.target.value)} />
      <TypeFilterBar selected={typeFilter} available={(market.data ?? []).map((d) => d.drink_type)}
        onChange={(v) => { setTypeFilter(v); saveTypeFilter(v); }} />
      {typeFilter && !searching && <TypeIndexCard type={typeFilter} />}

      <Card title="Practice market" subtitle="Prices move every 30 seconds. Tap a drink to trade.">
        {market.isPending && <PourLoader label="Opening the practice market…" />}
        {market.isError && <p className="error">The market couldn't load. <button className="link" onClick={() => market.refetch()}>Try again</button></p>}
        {market.data && shown.length === 0 && (
          <p className="muted" role="status">{searching ? noMatchText(search, typeFilter)
            : typeFilter ? `No ${typeFilter.toLowerCase()} on the practice market yet.` : "No drinks on the practice market yet."}</p>
        )}
        {shown.length > 0 && <div className="k-board-head" aria-hidden="true"><span>Drink</span><span>PC</span><span>Today</span></div>}
        <ul className="k-rows">
          {shown.map((d) => (
            <li key={d.drink_name}>
              <Link to={`/market/drink/${encodeURIComponent(d.drink_name)}`} className="k-price-row"
                aria-label={`${d.drink_name}, ${pc(d.price)}, ${d.change >= 0 ? "up" : "down"} ${Math.abs(d.change).toFixed(1)}% today, real price ${gbp(d.real_price)}`}>
                <span className="k-drink">{d.drink_name}<span className="k-sub">real {gbp(d.real_price)} · {d.trades_today} trades</span></span>
                <span><FlipDigits value={d.price.toFixed(2)} /></span>
                <span className={d.change >= 0 ? "up" : "down"}>{d.change >= 0 ? "▲" : "▼"} <FlipDigits value={`${Math.abs(d.change).toFixed(1)}%`} /></span>
              </Link>
            </li>
          ))}
        </ul>
      </Card>

      {LIVE_SQL.auctions && (
        <Link to="/market/auctions" className="banner" data-testid="auctions-link">
          <span aria-hidden="true">🔨</span>
          <span className="grow"><strong>Practice auctions</strong><span className="muted small one-line">Bid Pint Credits on practice pints</span></span>
          <span className="muted" aria-hidden="true">›</span>
        </Link>
      )}
      <Link to="/market/stats" className="banner">
        <span aria-hidden="true">📈</span>
        <span className="grow"><strong>Pint Stats</strong><span className="muted small block">Prices, areas and trading, to share</span></span>
        <span className="muted" aria-hidden="true">›</span>
      </Link>

      <Link to="/market/news" className="banner">
        <span aria-hidden="true">📰</span>
        <span className="grow">
          <span className="label-accent tiny">{top?.is_live ? "TOP STORY · LIVE" : "MARKET NEWS"}</span>
          <span className="one-line">{top?.headline ?? "See what's moving the market"}</span>
        </span>
        <span className="muted" aria-hidden="true">›</span>
      </Link>

      {account.data && (
        <Link to="/market/portfolio" className="banner">
          <span aria-hidden="true">📊</span>
          <span className="grow"><strong>Portfolio analysis</strong><span className="muted small one-line">Performance, allocation, what made you money</span></span>
          <span className="muted" aria-hidden="true">›</span>
        </Link>
      )}

      {(holdings.data?.length ?? 0) > 0 && (
        <Card title="Your portfolio">
          {holdings.data!.map((h) => {
            const g = (h.price - h.avg_cost) * h.quantity;
            return (
              <Link key={h.drink_name} to={`/market/drink/${encodeURIComponent(h.drink_name)}`} className="row link-row">
                <div><div className="strong">{h.drink_name}</div><div className="muted small">{h.quantity} at avg {pc(h.avg_cost)}</div></div>
                <div className="row-right"><span className="number">{pc(h.price * h.quantity)}</span>
                  <span className={`mono strong small ${g >= 0 ? "down" : "up"}`}>{g >= 0 ? "+" : "−"}{pc(Math.abs(g))}</span></div>
              </Link>
            );
          })}
        </Card>
      )}

      <TradeFeed />
      <LeaderboardCard />
      <WeekendCupCard />

      <p className="muted small note">ⓘ Practice only: Pint Credits aren't money and can't be cashed out.</p>
    </div>
  );
}
