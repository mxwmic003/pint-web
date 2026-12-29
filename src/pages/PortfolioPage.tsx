import { practiceValue, usePcRate } from "../lib/barPrice";
import { LIVE_SQL } from "../config";
import { useCity } from "../lib/city";
import { useEffect, useState } from "react";
import { PracticeTag } from "../components/PracticeTag";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { fetchAttribution, fetchMyTrades, fetchPcLedger, fetchPerformance, fetchSimAccount, STARTING_CREDITS } from "../lib/sim";
import { report } from "../lib/monitoring";
import { percentText, pc } from "../lib/format";
import { useAuth } from "../lib/auth";
import { Card, PageHeader, Segmented } from "../components/PageHeader";
import { PerformanceChart } from "../components/charts/PerformanceChart";
import { RingChart } from "../components/charts/RingChart";
import { profitSlices, ringSlices } from "../lib/portfolio";
import { Odometer } from "../components/Odometer";

const RANGES = [{ label: "1D", value: 1 }, { label: "1W", value: 7 }, { label: "1M", value: 30 }, { label: "All", value: 3650 }];
const money = (v: number) => `${v >= 0 ? "+" : "−"}${pc(Math.abs(v))}`;
const when = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// Your practice portfolio, analysed like a real fund (the app's PortfolioView)
/** A section title, with "All types" to go back up when a type is open */
function DrillHeader({ title, open, onBack }: { title: string; open: boolean; onBack: () => void }) {
  return (
    <div className="row-between">
      <h2 className="one-line">{title}</h2>
      {open && <button type="button" className="link" onClick={onBack}>‹ All types</button>}
    </div>
  );
}

export function PortfolioPage() {
  const { city } = useCity();
  const rate = usePcRate(city);
  const [ringType, setRingType] = useState<string | null>(null);
  const [profitType, setProfitType] = useState<string | null>(null);
  const { session } = useAuth();
  const [days, setDays] = useState(7);
  const uid = session?.user.id;
  const account = useQuery({ queryKey: ["sim_account", uid, city.id], queryFn: () => fetchSimAccount(city), enabled: !!session });
  const perf = useQuery({ queryKey: ["performance", uid, city.id, days], queryFn: () => fetchPerformance(days, city), enabled: !!account.data, refetchInterval: 60_000 });
  const attribution = useQuery({ queryKey: ["attribution", uid, city.id], queryFn: () => fetchAttribution(city), enabled: !!account.data, refetchInterval: 30_000 });
  const trades = useQuery({ queryKey: ["my_trades", uid, city.id], queryFn: () => fetchMyTrades(city), enabled: !!account.data });

  if (!session || (account.isFetched && !account.data)) {
    return (
      <div className="stack">
        <PageHeader title="Portfolio" back="/market" backLabel="Market" />
        <p>{session ? "Open a practice account on the Market tab first." : <>Please <Link to="/account">sign in</Link> to see your portfolio.</>}</p>
      </div>
    );
  }

  const rows = attribution.data ?? [];
  const points = perf.data ?? [];
  const cash = account.data?.cash ?? 0;
  const holdingsValue = rows.reduce((s, r) => s + r.value, 0);
  const total = cash + holdingsValue;
  const allTime = (total / (account.data?.start_cash ?? STARTING_CREDITS) - 1) * 100;
  const first = points[0], last = points[points.length - 1];
  const rangeReturn = first && last && first.total > 0 ? (last.total / first.total - 1) * 100 : null;
  const marketReturn = first?.market && last?.market ? (last.market / first.market - 1) * 100 : null;
  const label = RANGES.find((r) => r.value === days)!.label;

  // Drill-down, like the app: both sections open on drink types; a type opens its drinks; "All types" goes back
  const slices = ringSlices(rows, cash, ringType);
  const count = slices.filter((x) => x.name !== "Cash").length;
  const bars = profitSlices(rows, profitType);
  const biggest = Math.max(...bars.map((b) => Math.abs(b.contribution)), 0.01);
  const metric = (title: string, v: number) => (
    <div><div className="hero-muted small">{title}</div><div className={`mono strong ${v >= 0 ? "hero-good" : "hero-bad"}`}>{percentText(v)}</div></div>
  );

  return (
    <div className="stack">
      <PageHeader title="Portfolio" back="/market" backLabel="Market" />
      <PracticeTag />
      <section className="hero">
        <div className="label">TOTAL VALUE</div>
        <div className="hero-number"><span><Odometer text={pc(total)} /></span><span className="pc-currency" data-testid="pc-currency">{practiceValue(total, rate, city)}</span></div>
        <div className="metrics">
          {metric("All time", allTime)}
          {rangeReturn != null && metric(`This ${label}`, rangeReturn)}
          {marketReturn != null && metric(`Market ${label}`, marketReturn)}
        </div>
        {rangeReturn != null && marketReturn != null && (
          <p className="hero-muted small strong">
            {rangeReturn - marketReturn >= 0
              ? `You're beating the market by ${(rangeReturn - marketReturn).toFixed(1)} points`
              : `The market is ahead of you by ${(marketReturn - rangeReturn).toFixed(1)} points`}
          </p>
        )}
      </section>

      <Card title="Performance">
        <Segmented label="Range" value={days} onChange={setDays} options={RANGES} />
        <PerformanceChart points={points} />
        <p className="legend small"><span className="dot accent-bg" />You <span className="dot muted-bg" />Market</p>
        <p className="muted small">"Market" is what your starting value would be worth if it had simply followed the whole practice market.</p>
      </Card>

      {slices.length > 0 && (
        <section className="card" aria-label="Allocation">
          <DrillHeader title={ringType ? `Allocation: ${ringType}` : "Allocation"} open={!!ringType} onBack={() => setRingType(null)} />
          <RingChart slices={slices} centre={String(count)}
            centreLabel={ringType ? (count === 1 ? "drink" : "drinks") : (count === 1 ? "type" : "types")}
            onPick={ringType ? undefined : setRingType}
            detail={ringType ? (d) => (
              <span className="row-between small" data-testid="allocation-drink">
                <span className="mono muted">{pc(d.value)}</span>
                <span className={`mono strong ${d.contribution >= 0 ? "down" : "up"}`}>{money(d.contribution)}</span>
              </span>
            ) : undefined} />
          <p className="muted small">{ringType ? `Shares are of your ${ringType.toLowerCase()} holdings. Profit or loss includes pints already sold.` : "Tap a type to see the drinks inside it."}</p>
        </section>
      )}

      {bars.length > 0 && (
        <section className="card" aria-label="What made you money">
          <DrillHeader title={profitType ? `What made you money: ${profitType}` : "What made (or lost) you money"} open={!!profitType} onBack={() => setProfitType(null)} />
          <div className="bars">
            {bars.map((b) => {
              const bar = (
                <>
                  <span className="row-between">
                    <span><span className="dot9" style={{ background: b.colour, opacity: b.opacity }} /><strong>{b.name}</strong>{!profitType && <span className="muted small"> {b.drinks} {b.drinks === 1 ? "drink" : "drinks"}</span>}</span>
                    <span><span className={`mono strong ${b.contribution >= 0 ? "down" : "up"}`}>{money(b.contribution)}</span>{!profitType && <span className="muted small"> ›</span>}</span>
                  </span>
                  {profitType && <span className="muted small block">Worth {pc(b.value)} now</span>}
                  <span className="bar-track"><span className={`bar-fill ${b.contribution >= 0 ? "down-bg" : "up-bg"}`} style={{ width: `max(6px, ${(Math.abs(b.contribution) / biggest) * 100}%)` }} /></span>
                </>
              );
              return profitType
                ? <div key={b.name} className="bar-row" data-testid="profit-drink" aria-label={b.name}>{bar}</div>
                : <button key={b.name} type="button" className="bar-row" aria-label={`${b.name} ${money(b.contribution)}: show its drinks`} onClick={() => setProfitType(b.name)}>{bar}</button>;
            })}
          </div>
          <p className="muted small">{profitType ? "Includes profit already taken (sold) and profit on paper (still held)."
            : "By type of drink: tap one to see its drinks. Includes profit already taken (sold) and profit on paper (still held)."}</p>
        </section>
      )}

      {LIVE_SQL.simFixes && <WhereYourPcWent />}
      {(trades.data?.length ?? 0) > 0 && (
        <Card title="Your trades">
          {trades.data!.map((t, i) => (
            <div key={i} className="row compact">
              <span className="grow">
                <span className="strong">{t.side === "buy" ? "Bought" : "Sold"} {t.quantity} {t.drink_name}</span>
                <span className="muted small block">{pc(t.price)} each · {when.format(new Date(t.traded_at))}</span>
              </span>
              {t.realised != null && <span className={`mono strong ${t.realised >= 0 ? "down" : "up"}`}>{money(t.realised)}</span>}
            </div>
          ))}
        </Card>
      )}
      <p className="muted small note">ⓘ Practice only: Pint Credits aren't money and can't be cashed out.</p>
    </div>
  );
}

/** "Where your PC went" (37a): start, buys, fees, sales and auctions, adding up to today's cash. A gap is a bug: it
 *  says so, and it's reported (no account id) so it gets fixed. */
function WhereYourPcWent() {
  const { city } = useCity();
  const { session } = useAuth();
  const ledger = useQuery({ queryKey: ["my_pc_ledger", session?.user.id, city.id], queryFn: () => fetchPcLedger(city), enabled: !!session });
  const [all, setAll] = useState(false);
  const l = ledger.data;
  useEffect(() => {
    if (l && Math.abs(l.summary.difference) >= 0.005) report(new Error(`PC ledger doesn't add up by ${l.summary.difference.toFixed(2)}`), "pc-ledger");
  }, [l]);
  if (!l) return ledger.isError ? <Card title="Where your PC went"><p className="muted">Couldn't load it.</p></Card> : null;
  const s = l.summary;
  const row = (label: string, v: number, sign: "+" | "−" | "", cls = "") => (
    <div className={`row-between ${cls}`}><span>{label}</span><span className="mono">{sign}{pc(Math.abs(v))}</span></div>
  );
  const shown = all ? l.lines : l.lines.slice(0, 8);
  return (
    <section className="card" aria-label="Where your PC went">
      <h2>Where your PC went</h2>
      <div className="ledger-sum" data-testid="pc-ledger">
        {row("You started with", s.start, "")}
        {row("Bought drinks", s.bought, "−")}
        {row("Sold drinks", s.sold, "+")}
        {row("Sellers' fees", s.fees, "−")}
        {s.auctions_won ? row("Auctions you won", s.auctions_won, "−") : null}
        {s.auctions_sold ? row("Your pints sold at auction", s.auctions_sold, "+") : null}
        {row("Cash now", s.cash, "", "total")}
        {row("Drinks you hold, at today's prices", s.holdings_value, "+")}
        {row("Total", s.total, "", "total")}
      </div>
      {Math.abs(s.difference) >= 0.005 && (
        <p className="error small" role="alert">These don't add up: {pc(Math.abs(s.difference))} is missing from the list. We've been told and will fix it.</p>
      )}
      <ul className="rows small">
        {shown.map((x, i) => (
          <li key={i} className="row-between"><span><span className="block">{x.text}</span>
            <span className="muted tiny">{new Date(x.at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span></span>
            <span className="row-right"><span className={`mono strong ${x.amount < 0 ? "down" : "up"}`}>{x.amount < 0 ? "−" : "+"}{pc(Math.abs(x.amount))}</span>
              <span className="muted tiny">{pc(x.balance)}</span></span></li>
        ))}
      </ul>
      {l.lines.length > 8 && <button className="link small" onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${l.lines.length}`}</button>}
    </section>
  );
}
