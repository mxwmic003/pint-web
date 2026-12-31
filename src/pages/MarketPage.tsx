import { buyingOpen } from "../lib/payments";
import { useCity } from "../lib/city";
import { NEW_NAV } from "../nav/flag";
import { LIVE_SQL } from "../config";
import { useMemo, useState } from "react";
import { PracticeTag } from "../components/PracticeTag";
import { CityChip } from "../components/CityChip";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router";
import { fetchHoldings, fetchNewsFeed, fetchSimAccount, fetchSimMarket, joinSimMarket, serverMessage, STARTING_CREDITS } from "../lib/sim";
import { changePercent, pc } from "../lib/format";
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
import { MarketRows } from "../components/MarketRows";
import { marketPrice, practiceValue, usePcRate } from "../lib/barPrice";
import { useMyLocation } from "../lib/pubHooks";
import { Ticker } from "../components/k/Ticker";
import { useStartCash } from "../lib/pubHooks";
import { Bone, Skeleton, SkeletonRows } from "../components/Skeleton";
import { Icon } from "../components/k/Icon";
import { Odometer } from "../components/Odometer";

// The practice market: trade drinks with 100 Pint Credits (PC) (the app's Practice screen)
export function MarketPage() {
  const start = useStartCash();
  const { city } = useCity();
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const [typeFilter, setTypeFilter] = useState(loadTypeFilter);
  const [search, setSearch] = useState("");
  const searching = search.trim().length > 0;
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rate = usePcRate(city);
  const me = useMyLocation();   // only if the browser already knows; never asked here, never sent

  const market = useQuery({ queryKey: ["sim_market", city.id], queryFn: () => fetchSimMarket(city), refetchInterval: 10_000 });
  const news = useQuery({ queryKey: ["news", city.id, 10], queryFn: () => fetchNewsFeed(city, 10), refetchInterval: 60_000 });
  const account = useQuery({ queryKey: ["sim_account", session?.user.id, city.id], queryFn: () => fetchSimAccount(city), enabled: !!session, refetchInterval: 10_000 });
  const holdings = useQuery({ queryKey: ["holdings", session?.user.id, city.id], queryFn: () => fetchHoldings(city), enabled: !!account.data, refetchInterval: 10_000 });

  const names = (market.data ?? []).map((d) => d.drink_name);
  const catalogue = useQuery({ queryKey: ["catalogue-for", names.join("|")], queryFn: () => fetchCatalogueFor(names), enabled: names.length > 0, staleTime: 3600_000 });
  const shown = useMemo(() => (market.data ?? [])
    .filter((d) => matchesType(d.drink_type, typeFilter) && matchesSearch(d.drink_name, search, catalogue.data ?? {}))
    .map((d) => ({ ...d, change: changePercent(d.price, d.open_price) }))
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change)), [market.data, typeFilter, search, catalogue.data]);

  // The ticker: the biggest moves today, whatever the filter
  const moves = useMemo(() => (market.data ?? []).map((d) => ({ name: d.drink_name, price: marketPrice(d.price, rate, city), change: changePercent(d.price, d.open_price) }))
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change)).slice(0, 8), [market.data, rate, city]);

  const holdingsValue = (holdings.data ?? []).reduce((sum, h) => sum + h.price * h.quantity, 0);
  const total = (account.data?.cash ?? 0) + holdingsValue;
  const gain = total - (account.data?.start_cash ?? STARTING_CREDITS);

  // The one story most worth reading: the most talked-about live story, else the latest
  const live = (news.data ?? []).filter((n) => n.is_live);
  const top = live.length ? live.reduce((a, b) => (b.cheers + b.comments > a.cheers + a.comments ? b : a)) : news.data?.[0];

  async function join() {
    setJoining(true);
    try {
      await joinSimMarket(city);
      await queryClient.invalidateQueries();
    } catch (e) { setError(serverMessage(e)); } finally { setJoining(false); }
  }

  return (
    <div className="stack">
      <PageHeader title="Market" action={<CityChip />} display={<FlapText text="Market" size="sm" />} />
      {NEW_NAV && (
        <Link to="/wallet" className="banner" data-testid="nav-your-pints">
          <span className="grow"><strong><Icon name="pint" /> Your pints</strong><span className="muted small block">Pints you've bought, ready to show at the bar</span></span>
          <span className="muted" aria-hidden="true">›</span>
        </Link>
      )}
      <PracticeTag />
      <Ticker items={moves} />
      {session && account.data ? (
        <section className="hero">
          <div className="label">YOUR PRACTICE ACCOUNT</div>
          <div className="hero-number">
            <span><Odometer text={pc(total)} testid="market-total" /></span><span className="pc-currency" data-testid="pc-currency">{practiceValue(total, rate, city)}</span>
            <small className={gain >= 0 ? "hero-good" : "hero-bad"}>{gain >= 0 ? "▲ +" : "▼ −"}{pc(Math.abs(gain))}</small>
          </div>
          <p className="hero-muted small">Cash {pc(account.data.cash)} · Drinks {pc(holdingsValue)}</p>
          <p className="hero-muted small" data-testid="practice-money-note">Practice money, worth nothing in real {city.currency_symbol} · <Link to="/market/portfolio">Where it went</Link></p>
        </section>
      ) : session && account.isPending ? (
        <section className="hero" aria-busy="true">
          <div className="label">YOUR PRACTICE ACCOUNT</div>
          <Skeleton label="Opening your account…"><Bone w="55%" h={34} /><Bone w="35%" h={12} /></Skeleton>
        </section>
      ) : (
        <section className="hero">
          <div className="label">PRACTICE TRADING</div>
          <h2 className="hero-title">Trade drinks like stocks with {start} Pint Credits (PC)</h2>
          <p className="hero-muted">Practice money, worth nothing in real {city.currency_symbol}. Prices move all day with demand, news and other traders. See if you can top the leaderboard.</p>
          {session ? (
            <button className="button primary-on-hero" disabled={joining} onClick={join}>
              {joining ? "Opening…" : `Start with ${start} Pint Credits (PC)`}
            </button>
          ) : (
            <div className="button-row">
              <Link to="/market/try" className="button primary-on-hero" data-testid="try-market-link">Try the market</Link>
              <Link to="/account?create=1" className="button secondary-on-hero" data-testid="sign-up-nudge">Sign up</Link>
            </div>
          )}
        </section>
      )}
      {error && <p className="error">{error}</p>}

      {/* above the list, so it never moves while the rows and bar lines load */}
      <div className="k-board-actions">
        {/* Buy at a pub (real pints) while buying is open: real money on, or the TEST project (the app's Market toggle) */}
        {buyingOpen(rate.live) && <Link to="/market/pubs" className="button k-buy" data-testid="market-buy-at-pub">Buy at a pub</Link>}
        {!rate.live && <Link to="/market/buy" className="button k-buy" data-testid="market-buy-pint">Buy a pint</Link>}
        {LIVE_SQL.auctions && <Link to="/market/auctions" className="button secondary-button">Auctions</Link>}
      </div>


      <input type="search" className="search" placeholder="Search drinks or breweries" aria-label="Search drinks or breweries"
        value={search} onChange={(e) => setSearch(e.target.value)} />
      <TypeFilterBar selected={typeFilter} available={(market.data ?? []).map((d) => d.drink_type)}
        onChange={(v) => { setTypeFilter(v); saveTypeFilter(v); }} />
      {typeFilter && !searching && <TypeIndexCard type={typeFilter} />}

      <Card title="Practice market" subtitle="Prices move every 30 seconds. Tap a drink to trade.">
        {market.isPending && <SkeletonRows rows={6} card={false} label="Opening the practice market…" />}
        {market.isError && <p className="error">The market couldn't load. <button className="link" onClick={() => market.refetch()}>Try again</button></p>}
        {market.data && shown.length === 0 && (
          <p className="muted" role="status">{searching ? noMatchText(search, typeFilter)
            : typeFilter ? `No ${typeFilter.toLowerCase()} on the practice market yet.` : "No drinks on the practice market yet."}</p>
        )}
        <MarketRows rows={shown} city={city} rate={rate} at={me.at} />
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
                  <span className={`mono strong small ${g >= 0 ? "up" : "down"}`}>{g >= 0 ? "+" : "−"}{pc(Math.abs(g))}</span></div>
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
