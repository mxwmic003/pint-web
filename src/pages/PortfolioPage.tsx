import { useState } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { fetchAttribution, fetchMyTrades, fetchPerformance, fetchSimAccount, STARTING_CREDITS } from "../lib/sim";
import { gbp, percentText } from "../lib/format";
import { useAuth } from "../lib/auth";
import { Card, PageHeader, Segmented } from "../components/PageHeader";
import { PerformanceChart } from "../components/charts/PerformanceChart";

const RANGES = [{ label: "1D", value: 1 }, { label: "1W", value: 7 }, { label: "1M", value: 30 }, { label: "All", value: 3650 }];
const money = (v: number) => `${v >= 0 ? "+" : "−"}${gbp(Math.abs(v))}`;
const when = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// Your practice portfolio, analysed like a real fund (the app's PortfolioView)
export function PortfolioPage() {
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

  const slices = [...rows.filter((r) => r.value > 0).map((r) => ({ name: r.drink_name, value: r.value })), { name: "Cash", value: cash }]
    .filter((s) => s.value > 0).sort((a, b) => b.value - a.value);
  const contribution = (r: { unrealised: number; realised: number }) => r.unrealised + r.realised;
  const byDrink = [...rows].sort((a, b) => Math.abs(contribution(b)) - Math.abs(contribution(a)));
  const byType = Object.entries(rows.reduce<Record<string, number>>((m, r) => ({ ...m, [r.drink_type]: (m[r.drink_type] ?? 0) + contribution(r) }), {}))
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  const metric = (title: string, v: number) => (
    <div><div className="hero-muted small">{title}</div><div className={`mono strong ${v >= 0 ? "hero-good" : "hero-bad"}`}>{percentText(v)}</div></div>
  );

  return (
    <div className="stack">
      <PageHeader title="Portfolio" back="/market" backLabel="Market" />
      <section className="hero">
        <div className="label">TOTAL VALUE</div>
        <div className="hero-number"><span>{gbp(total)}</span></div>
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
        <Card title="Allocation">
          {slices.map((s) => (
            <div key={s.name} className="alloc">
              <div className="row-between small"><span>{s.name}</span><span className="mono">{gbp(s.value)} · {((s.value / total) * 100).toFixed(0)}%</span></div>
              <div className="alloc-bar"><span style={{ width: `${(s.value / total) * 100}%` }} className={s.name === "Cash" ? "muted-bg" : "accent-bg"} /></div>
            </div>
          ))}
        </Card>
      )}

      {byDrink.length > 0 && (
        <Card title="What made (or lost) you money">
          {byDrink.map((r) => (
            <div key={r.drink_name} className="row compact">
              <span className="grow">{r.drink_name}{r.quantity > 0 && <span className="muted small"> · {r.quantity} held</span>}</span>
              <span className={`mono strong ${contribution(r) >= 0 ? "down" : "up"}`}>{money(contribution(r))}</span>
            </div>
          ))}
          <h3>By type of drink</h3>
          {byType.map(([type, v]) => (
            <div key={type} className="row compact"><span className="grow">{type}</span><span className={`mono strong ${v >= 0 ? "down" : "up"}`}>{money(v)}</span></div>
          ))}
          <p className="muted small">Includes profit already taken (sold) and profit on paper (still held).</p>
        </Card>
      )}

      {(trades.data?.length ?? 0) > 0 && (
        <Card title="Your trades">
          {trades.data!.map((t, i) => (
            <div key={i} className="row compact">
              <span className="grow">
                <span className="strong">{t.side === "buy" ? "Bought" : "Sold"} {t.quantity} {t.drink_name}</span>
                <span className="muted small block">{gbp(t.price)} each · {when.format(new Date(t.traded_at))}</span>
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
