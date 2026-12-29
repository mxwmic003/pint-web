import { useState } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { money, useCity, type City } from "../lib/city";
import { pc } from "../lib/format";
import { PracticeTag } from "../components/PracticeTag";
import {
  changeClass, fetchPintStats, fetchStatsLeaderboard, pubsText, signedPercent, valueText,
  type AreaStat, type IndexSeries, type PintStat, type PintStats, type PriceSpread, type PriceSummary, type ShareCardContent,
  type StatsLeader, type TradingStats, type ValuePub,
} from "../lib/stats";
import { PageHeader, Segmented } from "../components/PageHeader";
import { ShareButton } from "../components/ShareCard";
import { LeaderboardNameControl } from "../components/LeaderboardNameControl";
import { useAuth } from "../lib/auth";
import { useStartCash } from "../lib/pubHooks";
import { PubLink } from "../components/PubLink";
import { Odometer } from "../components/Odometer";

// Pint Stats (the app's PintStatsView): the city's pint prices and the practice market, worked out every hour, each
// card shareable as a picture.
export function PintStatsPage() {
  const { city } = useCity();
  const [part, setPart] = useState<"prices" | "trading">("prices");
  const stats = useQuery({ queryKey: ["pint_stats", city.id], queryFn: () => fetchPintStats(city), refetchInterval: 5 * 60_000 });
  const leaders = useQuery({ queryKey: ["stats_leaderboard", city.id], queryFn: () => fetchStatsLeaderboard(city), refetchInterval: 60_000 });
  const s = stats.data;
  return (
    <div className="stack">
      <PageHeader title="Pint Stats" back="/market" backLabel="Market" />
      <Segmented label="Stats" value={part} onChange={setPart} options={[{ label: "Prices", value: "prices" }, { label: "Trading", value: "trading" }]} />
      {stats.isPending && <p className="muted">Counting {city.name}'s pints…</p>}
      {stats.isError && <p className="error">Couldn't load Pint Stats. <button className="link" onClick={() => stats.refetch()}>Try again</button></p>}
      {s && (
        <>
          <p className="muted small">{s.updated_at ? `Updated ${new Date(s.updated_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })} · worked out every hour` : "Worked out every hour"}</p>
          {part === "prices" ? <PriceStats stats={s} city={city} /> : <Trading trading={s.trading} leaders={leaders.data ?? []} city={city} />}
        </>
      )}
    </div>
  );
}

function StatCard({ title, subtitle, basedOn, share, children, label }: {
  title: string; subtitle?: string; basedOn?: string | null; share?: ShareCardContent | null; children: React.ReactNode; label?: string;
}) {
  return (
    <section className="card stat-card" aria-label={label ?? title}>
      <div className="row-between"><h2>{title}</h2>{share && <ShareButton content={share} />}</div>
      {subtitle && <p className="muted small">{subtitle}</p>}
      {children}
      {basedOn && <p className="muted tiny">{basedOn}</p>}
    </section>
  );
}

// MARK: prices
function PriceStats({ stats, city }: { stats: PintStats; city: City }) {
  const p = stats.prices;
  const CITY = city.name.toUpperCase();
  return (
    <>
      <Link className="banner" to="/prices/best"><span aria-hidden>⭐</span><span className="grow strong">Best rated near you</span><span className="muted">›</span></Link>
      {stats.unlocked && p ? (
        <>
          <p className="muted small" data-testid="stats-based-on">Based on {pubsText(stats.priced_pubs)} with a Reliable or Likely price in {city.name}. The more pubs, the steadier these numbers.</p>
          {p.summary && <Summary s={p.summary} city={city} />}
          <Indices indices={stats.indices ?? []} city={city} />
          <Areas areas={p.areas ?? []} avg={p.summary?.avg ?? null} city={city} />
          <Spread spread={p.spread ?? null} summary={p.summary ?? null} city={city} />
          {p.cheapest && <PintList title="Cheapest pints" subtitle="Each pub's cheapest pint, cheapest first" kicker={`CHEAPEST PINTS IN ${CITY}`} pints={p.cheapest} priced={stats.priced_pubs} city={city} />}
          {p.priciest && <PintList title="Priciest pints" subtitle="Each pub's priciest pint, priciest first" kicker={`PRICIEST PINTS IN ${CITY}`} pints={p.priciest} priced={stats.priced_pubs} city={city} />}
          {p.best_value && <BestValue pubs={p.best_value} city={city} />}
        </>
      ) : (
        <>
          <section className="hero" aria-label="Price stats locked">
            <div className="label">{CITY} PRICE STATS</div>
            <h2 className="hero-title">Unlocking at {stats.needed} priced pubs</h2>
            <p className="hero-muted small">{city.name}-wide averages need enough pubs to be fair, so they appear once {stats.needed} pubs have a Reliable or Likely price.</p>
            <div className="progress"><span style={{ width: `${Math.min(100, (stats.priced_pubs / Math.max(stats.needed, 1)) * 100)}%` }} /></div>
            <p className="hero-muted small strong">{stats.priced_pubs} of {stats.needed} pubs so far. Report a price from any pub page to help.</p>
          </section>
          {[["Pint Index", `The ${city.name} basket, plus one index per drink and drink type`], ["By area", "Average pint in each postcode district"], ["Price spread", "How many pints cost each amount, in 50p steps"]].map(([t, sub]) => (
            <StatCard key={t} title={`${t === "Pint Index" ? `${city.name} ` : ""}${t}`} subtitle={sub}>
              <p className="muted small">Building up: {city.name} price charts appear at {stats.needed} priced pubs ({stats.priced_pubs} so far). Check back soon.</p>
            </StatCard>
          ))}
        </>
      )}
      {stats.pub_names && <PubNames names={stats.pub_names} city={city} />}
      <p className="muted small">ⓘ Only Reliable and Likely prices between {money(2.5, city)} and {money(15, city)} count; Unconfirmed ones never do. Normal menu prices, not deals. From drinkers, pubs on Pint Trader and pubs' own websites.</p>
    </>
  );
}

function Summary({ s, city }: { s: PriceSummary; city: City }) {
  const share: ShareCardContent = {
    kicker: `THE AVERAGE ${city.name.toUpperCase()} PINT`, headline: money(s.avg ?? 0, city), caption: `What a pint costs in ${city.name} right now`,
    rows: [["Middle price", money(s.median ?? 0, city)], ["Cheapest", money(s.low ?? 0, city)], ["Priciest", money(s.high ?? 0, city)]],
    basedOn: `Based on ${pubsText(s.pubs)}`,
  };
  return (
    <section className="hero" aria-label="The average pint">
      <div className="row-between"><div className="label">THE AVERAGE {city.name.toUpperCase()} PINT</div><ShareButton content={share} /></div>
      <div className="hero-number"><span>{money(s.avg ?? 0, city)}</span></div>
      <p className="hero-muted small">Middle price {money(s.median ?? 0, city)} · from {money(s.low ?? 0, city)} to {money(s.high ?? 0, city)}</p>
      <p className="hero-muted tiny">Based on {pubsText(s.pubs)} · {s.prices.toLocaleString("en-GB")} prices · {s.drinks.toLocaleString("en-GB")} drinks</p>
    </section>
  );
}

function Indices({ indices, city }: { indices: IndexSeries[]; city: City }) {
  const basket = indices.find((i) => i.kind === "basket");
  const [chosen, setChosen] = useState<string | null>(null);
  const line = indices.find((i) => i.name === chosen) ?? basket ?? indices[0];
  if (!line) return null;
  const title = (i: IndexSeries) => (i.kind === "basket" ? `${city.name} basket` : `${i.name} Index`);
  const share: ShareCardContent = {
    kicker: `${city.name.toUpperCase()} PINT INDEX`, headline: signedPercent(line.change_pct),
    caption: `${title(line)}: change in pint prices since ${new Date(line.since).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`,
    rows: indices.filter((i) => i.kind !== "basket" && i.enough).slice(0, 5).map((i) => [title(i), signedPercent(i.change_pct)]),
    basedOn: `Based on ${pubsText(line.pubs)}`,
  };
  return (
    <StatCard title={`${city.name} Pint Index`} subtitle="How pint prices have moved since we started, drink by drink" share={share}
      basedOn={`Based on ${pubsText(line.pubs)} now · same-pub price changes only`}>
      <div className="row-between"><strong>{title(line)}</strong><span className={`mono strong ${changeClass(line.change_pct)}`}>{signedPercent(line.change_pct)}</span></div>
      <LineChart points={line.points.map((p) => p.change_pct)} label={`${title(line)} over time`} />
      <div className="chips wrap">
        {indices.map((i) => (
          <button key={i.name} className={`chip ${i.name === line.name ? "on" : ""}`} aria-pressed={i.name === line.name} onClick={() => setChosen(i.name)}>
            {title(i)} <span className={changeClass(i.change_pct)}>{signedPercent(i.change_pct)}</span>
          </button>
        ))}
      </div>
    </StatCard>
  );
}

function LineChart({ points, label }: { points: number[]; label: string }) {
  if (points.length < 2) return <p className="muted small">The line starts after a few hours of prices.</p>;
  const min = Math.min(0, ...points), max = Math.max(0, ...points), span = max - min || 1;
  const xy = points.map((v, i) => `${(i / (points.length - 1)) * 300},${100 - ((v - min) / span) * 100}`).join(" ");
  const zero = 100 - ((0 - min) / span) * 100;
  return (
    <svg className="line-chart" viewBox="0 -4 300 108" role="img" aria-label={label} preserveAspectRatio="none">
      <line x1="0" x2="300" y1={zero} y2={zero} className="zero" />
      <polyline points={xy} className="line" />
    </svg>
  );
}

function Areas({ areas, avg, city }: { areas: AreaStat[]; avg: number | null; city: City }) {
  const [priciest, setPriciest] = useState(false);
  const ordered = [...areas].sort((a, b) => (priciest ? b.avg - a.avg : a.avg - b.avg)).slice(0, 10);
  const name = (a: AreaStat) => (a.neighbourhood ? `${a.neighbourhood} · ${a.district}` : a.district);
  const max = Math.max(...ordered.map((a) => a.avg), 1);
  const share: ShareCardContent = {
    kicker: priciest ? "PRICIEST AREAS FOR A PINT" : "CHEAPEST AREAS FOR A PINT", headline: ordered[0] ? name(ordered[0]) : "—",
    caption: ordered[0] ? `Average pint ${money(ordered[0].avg, city)}` : "", rows: ordered.slice(0, 5).map((a) => [name(a), money(a.avg, city)]),
    basedOn: `Based on ${pubsText(areas.reduce((s, a) => s + a.pubs, 0))}`,
  };
  return (
    <StatCard title="By area" subtitle="Average pint in each postcode district (5+ priced pubs)" share={share}
      basedOn={`${areas.length} areas · ${pubsText(areas.reduce((s, a) => s + a.pubs, 0))}`}>
      <Segmented label="Order" value={priciest} onChange={setPriciest} options={[{ label: "Cheapest", value: false }, { label: "Priciest", value: true }]} />
      {ordered.length === 0 ? <p className="muted small">Not enough areas with 5 priced pubs yet.</p> : (
        <ol className="bars-list">
          {ordered.map((a, i) => (
            <li key={a.district}><span className="mono accent">{i + 1}</span><span className="grow"><span className="block small strong">{name(a)}</span>
              <span className="bar"><span style={{ width: `${(a.avg / max) * 100}%` }} /></span></span><span className="mono strong">{money(a.avg, city)}</span></li>
          ))}
        </ol>
      )}
      {avg != null && <p className="muted tiny">{city.name} {money(avg, city)}</p>}
    </StatCard>
  );
}

function Spread({ spread, summary, city }: { spread: PriceSpread | null; summary: PriceSummary | null; city: City }) {
  if (!spread) return null;
  const max = Math.max(...spread.buckets.map((b) => b.prices), 1);
  const share: ShareCardContent = {
    kicker: `${city.name.toUpperCase()} PINT PRICE SPREAD`, headline: `${money(spread.p10 ?? 0, city)}–${money(spread.p90 ?? 0, city)}`,
    caption: `What most ${city.name} pints (8 in 10) cost`, basedOn: `Based on ${pubsText(summary?.pubs ?? 0)}`,
  };
  return (
    <StatCard title="Price spread" subtitle="How many pints cost each amount, in 50p steps" share={share}
      basedOn={`Based on ${pubsText(summary?.pubs ?? 0)} · ${(summary?.prices ?? 0).toLocaleString("en-GB")} prices`}>
      <div className="histogram" role="img" aria-label="How many pints cost each amount">
        {spread.buckets.map((b) => <span key={b.from} title={`${money(b.from, city)}: ${b.prices}`} style={{ height: `${(b.prices / max) * 100}%` }} />)}
      </div>
      {spread.buckets.length > 0 && <div className="row-between tiny muted"><span>{money(spread.buckets[0].from, city)}</span><span>{money(spread.buckets[spread.buckets.length - 1].from, city)}</span></div>}
      {spread.p10 != null && spread.p90 != null && <p className="small">8 in 10 {city.name} pints cost between {money(spread.p10, city)} and {money(spread.p90, city)}.</p>}
    </StatCard>
  );
}

function PintList({ title, subtitle, kicker, pints, priced, city }: { title: string; subtitle: string; kicker: string; pints: PintStat[]; priced: number; city: City }) {
  const share: ShareCardContent = {
    kicker, headline: pints[0] ? money(pints[0].price, city) : "—", caption: pints[0] ? `${pints[0].drink} at ${pints[0].pub}` : "",
    rows: pints.slice(1, 6).map((p) => [`${p.drink} · ${p.pub}`, money(p.price, city)]), basedOn: `Out of ${pubsText(priced)}`,
  };
  return (
    <StatCard title={title} subtitle={subtitle} share={share} basedOn={`Out of ${pubsText(priced)}`}>
      <ul className="rows">
        {pints.slice(0, 10).map((p) => (
          <li key={p.pub_id}><PubLink className="link-row row compact" pubId={p.pub_id}>
            <span className="grow"><span className="strong block">{p.pub}{p.on_app && <span className="tag"> ON APP</span>}</span><span className="muted small">{p.drink}{p.area ? ` · ${p.area}` : ""}</span></span>
            <span className="mono strong">{money(p.price, city)}</span></PubLink></li>
        ))}
      </ul>
    </StatCard>
  );
}

function BestValue({ pubs, city }: { pubs: ValuePub[]; city: City }) {
  const share: ShareCardContent = {
    kicker: `BEST-VALUE PUBS IN ${city.name.toUpperCase()}`, headline: pubs[0]?.pub ?? "—",
    caption: pubs[0] ? `${valueText(pubs[0].vs_london_pct)} the ${city.name} average for the same pints` : "",
    rows: pubs.slice(1, 6).map((p) => [p.pub, valueText(p.vs_london_pct, true)]), basedOn: "Compared drink by drink",
  };
  return (
    <StatCard title="Best-value pubs" subtitle="Compared with the city average for the same drinks, so cheap lager alone doesn't win" share={share}
      basedOn="Pubs with 3 or more comparable pints">
      {pubs.length === 0 ? <p className="muted small">Not enough pubs to compare yet.</p> : (
        <ul className="rows">{pubs.slice(0, 10).map((p) => (
          <li key={p.pub_id}><PubLink className="link-row row compact" pubId={p.pub_id}>
            <span className="grow"><span className="strong block">{p.pub}</span><span className="muted small">{p.area ?? ""} · {p.drinks} pints compared</span></span>
            <span className={`mono strong ${p.vs_london_pct < 0 ? "down" : "up"}`}>{valueText(p.vs_london_pct, true)}</span></PubLink></li>
        ))}</ul>
      )}
    </StatCard>
  );
}

function PubNames({ names, city }: { names: NonNullable<PintStats["pub_names"]>; city: City }) {
  const top = names.common[0];
  const share: ShareCardContent = {
    kicker: `${city.name.toUpperCase()}'S MOST COMMON PUB NAME`, headline: top?.name ?? "—",
    caption: top ? `${top.pubs} pubs in ${city.name} share this name` : "", rows: names.common.slice(1, 6).map((n) => [n.name, `${n.pubs} pubs`]),
    basedOn: `Out of ${pubsText(names.pubs)}`,
  };
  return (
    <StatCard title="Pub names" subtitle={`${names.pubs.toLocaleString("en-GB")} ${city.name} pubs, ${names.names.toLocaleString("en-GB")} different names`}
      share={share} basedOn="Every pub we know, from OpenStreetMap">
      <ol className="bars-list">
        {names.common.map((n, i) => (
          <li key={n.name}><span className="mono accent">{i + 1}</span><span className="grow strong small">{n.name}</span>
            <span className="muted small">{n.pubs} pubs{n.avg != null ? ` · ${money(n.avg, city)}` : ""}</span></li>
        ))}
      </ol>
      {names.common.some((n) => n.avg != null) && <p className="muted tiny">Prices are the average pint at pubs with that name (3 or more priced).</p>}
      <h3 className="small">Favourite words</h3>
      <div className="chips wrap">{names.words.map((w) => <span key={w.word} className="chip small-chip">{w.word} <span className="muted mono">{w.pubs}</span></span>)}</div>
    </StatCard>
  );
}

// MARK: trading (the practice market: Pint Credits, not money)
function Trading({ trading, leaders, city }: { trading: TradingStats | null; leaders: StatsLeader[]; city: City }) {
  const start = useStartCash();
  const { session } = useAuth();
  const v = trading?.volume;
  const hourly = v?.hourly ?? [];
  const maxH = Math.max(...hourly.map((h) => h.pints), 1);
  const movers = trading?.movers ?? [];
  const traded = trading?.most_traded ?? [];
  const wanted = trading?.most_wanted ?? [];
  const me = leaders.find((l) => l.is_me);
  const change = v && v.pints_before > 0 ? ((v.pints - v.pints_before) / v.pints_before) * 100 : null;
  return (
    <>
      <PracticeTag />
      <section className="hero" aria-label="Pints traded in 24 hours">
        <div className="row-between"><div className="label">PINTS TRADED · 24 HOURS</div>
          <ShareButton content={{ kicker: "PINTS TRADED IN 24 HOURS", headline: (v?.pints ?? 0).toLocaleString("en-GB"),
            caption: "Drinks traded like stocks on Pint Trader's practice market", basedOn: `Based on ${(v?.traders ?? 0).toLocaleString("en-GB")} traders`, isPractice: true }} /></div>
        <div className="hero-number"><span><Odometer text={(v?.pints ?? 0).toLocaleString("en-GB")} /></span>
          {change != null && <small className={change >= 0 ? "hero-good" : "hero-bad"}>{signedPercent(change, 0)} on the day before</small>}</div>
        <p className="hero-muted small">{pc(v?.value ?? 0)} traded · {(v?.trades ?? 0).toLocaleString("en-GB")} trades</p>
        <div className="histogram hero-hist" role="img" aria-label="Pints traded each hour">
          {hourly.map((h) => <span key={h.hour} style={{ height: `${(h.pints / maxH) * 100}%` }} />)}
        </div>
        <p className="hero-muted tiny">Pints traded each hour · based on {(v?.traders ?? 0).toLocaleString("en-GB")} {v?.traders === 1 ? "trader" : "traders"}</p>
      </section>

      <StatCard title="Biggest movers" subtitle="Practice prices now vs 24 hours ago" basedOn={`${movers.length} drinks on the practice market`}
        share={movers[0] ? { kicker: "BIGGEST MOVER TODAY", headline: signedPercent(movers[0].change_pct),
          caption: `${movers[0].drink}: ${pc(movers[0].before)} → ${pc(movers[0].price)} in 24 hours`,
          rows: movers.slice(1, 6).map((m) => [m.drink, signedPercent(m.change_pct)]), basedOn: `${movers.length} drinks on the practice market`, isPractice: true } : null}>
        <ul className="rows">{movers.slice(0, 10).map((m) => (
          <li key={m.drink}><Link className="link-row row compact" to={`/market/drink/${encodeURIComponent(m.drink)}`}>
            <span className="grow strong">{m.drink}</span><span className="muted small mono">{pc(m.before)} → {pc(m.price)}</span>
            <span className={`mono strong ${changeClass(m.change_pct)}`}>{signedPercent(m.change_pct)}</span></Link></li>
        ))}</ul>
        <p className="muted tiny">Red = dearer, green = cheaper, like the rest of the app.</p>
      </StatCard>

      <StatCard title="Most traded" subtitle="Pints traded by people in the last 7 days" basedOn={`${traded.reduce((s, d) => s + d.trades, 0).toLocaleString("en-GB")} trades`}
        share={traded[0] ? { kicker: "MOST TRADED DRINK THIS WEEK", headline: traded[0].drink, caption: `${traded[0].pints.toLocaleString("en-GB")} pints traded on the practice market`,
          rows: traded.slice(1, 6).map((d) => [d.drink, `${d.pints} pints`]), basedOn: `${traded.reduce((s, d) => s + d.trades, 0)} trades`, isPractice: true } : null}>
        {traded.length === 0 ? <p className="muted small">No trades this week yet. Be the first on the practice market.</p> : (
          <ol className="bars-list">{traded.map((d, i) => (
            <li key={d.drink}><span className="mono accent">{i + 1}</span><span className="grow strong small">{d.drink}</span><span className="muted small">{d.pints} pints · {d.trades} trades</span></li>
          ))}</ol>
        )}
      </StatCard>

      <StatCard title="Most-wanted pubs" subtitle="Pubs not on Pint Trader yet that the most people want"
        basedOn={'Live · people who tapped "I\'d buy here: ask them to join" or bid "I\'d buy here at £X" (last 30 days) · counts only, never who'}
        share={wanted[0] ? { kicker: `${city.name.toUpperCase()}'S MOST-WANTED PUB`, headline: wanted[0].pub,
          caption: `${wanted[0].people} ${wanted[0].people === 1 ? "person wants" : "people want"} it on Pint Trader`,
          rows: wanted.slice(1, 6).map((w) => [w.pub, `${w.people} people`]), basedOn: '"I\'d buy here" taps and bids' } : null}>
        {wanted.length === 0 ? <p className="muted small">No bids yet. Tap "I'd buy here" on a pub not on Pint Trader.</p> : (
          <ul className="rows">{wanted.map((w) => (
            <li key={w.pub_id}><PubLink className="link-row row compact" pubId={w.pub_id}>
              <span className="grow"><span className="strong block">{w.pub}</span><span className="muted small">{w.area ?? ""}{w.top_drink ? ` · mostly ${w.top_drink}` : ""}</span></span>
              <span className="muted small">{w.people} {w.people === 1 ? "person" : "people"}</span></PubLink></li>
          ))}</ul>
        )}
      </StatCard>

      <StatCard title="Leaderboard" subtitle={`Everyone started with ${start} Pint Credits (PC). Names only for traders who chose to show them.`}
        basedOn="Traders with at least one trade · live"
        share={me ? { kicker: "PRACTICE LEADERBOARD", headline: `#${me.rank}`, caption: "My place on Pint Trader's practice market",
          rows: [["Total", pc(me.total)], ["Gain", signedPercent(me.gain_pct)], ["Trades", String(me.trades)]], basedOn: `Out of ${leaders.length}+ traders`, isPractice: true } : null}>
        {leaders.length === 0 ? <p className="muted small">Nobody has traded yet. Make a practice trade to appear here.</p> : (
          <ol className="bars-list">{leaders.map((l) => (
            <li key={l.rank} className={l.is_me ? "me" : ""}><span className="mono accent">{l.rank}</span>
              <span className="grow strong small">{l.display_name}{l.is_me ? " (you)" : ""}</span>
              <span className="muted small">{pc(l.total)}</span><span className={`mono small ${changeClass(-l.gain_pct)}`}>{signedPercent(l.gain_pct)}</span></li>
          ))}</ol>
        )}
      </StatCard>

      {session && (
        <StatCard title="Your leaderboard name" subtitle="Off by default. Also on Me."><LeaderboardNameControl /></StatCard>
      )}
    </>
  );
}
