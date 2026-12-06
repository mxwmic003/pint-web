import { useState } from "react";
import { PracticeTag } from "../components/PracticeTag";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { fetchAttribution, fetchMyTrades, fetchPerformance, fetchSimAccount, STARTING_CREDITS } from "../lib/sim";
import { percentText, pc } from "../lib/format";
import { useAuth } from "../lib/auth";
import { Card, PageHeader, Segmented } from "../components/PageHeader";
import { PerformanceChart } from "../components/charts/PerformanceChart";
import { RingChart } from "../components/charts/RingChart";
import { profitSlices, ringSlices } from "../lib/portfolio";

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
  const [ringType, setRingType] = useState<string | null>(null);
  const [profitType, setProfitType] = useState<string | null>(null);
  const { session } = useAuth();
  const [days, setDays] = useState(7);
  const uid = session?.user.id;
  const account = useQuery({ queryKey: ["sim_account", uid], queryFn: fetchSimAccount, enabled: !!session });
  const perf = useQuery({ queryKey: ["performance", uid, days], queryFn: () => fetchPerformance(days), enabled: !!account.data, refetchInterval: 60_000 });
  const attribution = useQuery({ queryKey: ["attribution", uid], queryFn: fetchAttribution, enabled: !!account.data, refetchInterval: 30_000 });
  const trades = useQuery({ queryKey: ["my_trades", uid], queryFn: fetchMyTrades, enabled: !!account.data });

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
  const allTime = (total / STARTING_CREDITS - 1) * 100;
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
        <div className="hero-number"><span>{pc(total)}</span></div>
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
