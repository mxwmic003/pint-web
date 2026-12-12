import { PourLoader } from "../components/k/PourLoader";
import { useState } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { gbp, pc } from "../lib/format";
import { fetchMyMonth, londonMonthStart, monthName } from "../lib/reports";
import { fetchMyPints } from "../lib/wallet";
import { monthFromPints } from "../lib/monthPints";
import { serverMessage } from "../lib/sim";
import { Card, PageHeader } from "../components/PageHeader";
import { PracticeTag } from "../components/PracticeTag";
import { LONDON, useCity } from "../lib/city";

// Me > Your month (33a): pubs explored, money saved, best-rated pints, practice trading and units. Private, never shared.
export function MyMonthPage() {
  const { session, ready } = useAuth();
  const { city } = useCity();
  const [back, setBack] = useState(0);
  const month = londonMonthStart(back);
  const report = useQuery({ queryKey: ["my_month", month, session?.user.id, city.id], queryFn: () => fetchMyMonth(month, city), enabled: !!session });
  // Spent, drinks by day and the average pint come from your own Wallet history, worked out here (nothing new is sent)
  const pints = useQuery({ queryKey: ["wallet", session?.user.id], queryFn: fetchMyPints, enabled: !!session });
  if (!ready) return <PageHeader title="Your month" back="/account" backLabel="Me" />;
  if (!session) {
    return (
      <div className="stack">
        <PageHeader title="Your month" back="/account" backLabel="Me" />
        <section className="card empty"><h2>Sign up to see your month</h2><Link className="button primary" to="/account?create=1">Sign up or sign in</Link></section>
      </div>
    );
  }
  const r = report.data;
  const stat = (label: string, value: string, testid?: string) => (
    <div className="row-between"><span>{label}</span><span className="mono strong" data-testid={testid}>{value}</span></div>
  );
  const w = pints.data ? monthFromPints(pints.data, month, londonMonthStart(back + 1)) : null;
  const most = w ? Math.max(1, ...w.byDay) : 1;
  const thisMonth = back === 0;
  return (
    <div className="stack k-month">
      <PageHeader title="Your month" back="/account" backLabel="Me" />
      {/* KYourMonth (design/k-reference-2, 9 Dec): "December so far", three tiles, drinks by day, the average pint, saved */}
      <label className="k-month-pick">{thisMonth ? `${monthName(month).split(" ")[0]} so far` : monthName(month)}
        <select aria-label="Month" value={back} onChange={(e) => setBack(Number(e.target.value))}>
          {[0, 1, 2, 3, 4, 5].map((b) => <option key={b} value={b}>{monthName(londonMonthStart(b))}</option>)}
        </select></label>
      {report.isError && <p className="error">{serverMessage(report.error, "Couldn't load your month.")}</p>}
      {r && (
        <>
          <div className="k-me-tiles">
            <div className="k-tile-stat"><span className="k-ts-label">Drinks</span><span className="k-ts-value">{r.pints_redeemed}</span></div>
            <div className="k-tile-stat"><span className="k-ts-label">Units</span><span className="k-ts-value" data-testid="month-units">{Math.round(r.units_estimate)}</span></div>
            <div className="k-tile-stat"><span className="k-ts-label">Spent</span><span className="k-ts-value" data-testid="month-spent">{w ? gbp(w.spent).replace(/\.00$/, "") : "–"}</span></div>
          </div>
          {w && (
            <section className="card k-days k-tint-ruby" aria-label="Drinks by day">
              <h2 className="k-label">Drinks by day</h2>
              <div className="k-bars" role="img" aria-label={`Pints redeemed each day: ${w.byDay.map((n, i) => (n ? `${i + 1}${dayEnd(i + 1)} ${n}` : "")).filter(Boolean).join(", ") || "none yet"}`}>
                {w.byDay.map((n, i) => <span key={i} className="k-bar" style={{ height: `${(n / most) * 100}%` }} />)}
              </div>
            </section>
          )}
          {w && w.average != null && (
            <section className="card k-month-row k-tint-tan" aria-label="Average pint">
              <span><span className="k-ml">Average pint</span><span className="k-mv">{gbp(w.average)}</span></span>
              {w.previous != null && Math.abs(w.average - w.previous) >= 0.01 && (
                <span className="k-compare" data-testid="month-compare">{penceWords(Math.abs(w.average - w.previous))} {w.average < w.previous ? "cheaper" : "dearer"} than {monthName(londonMonthStart(back + 1)).split(" ")[0].slice(0, 3)}</span>
              )}
            </section>
          )}
          <section className="card k-month-row" aria-label="Saved">
            <span><span className="k-ml">Saved by drinking the cheapest nearby</span><span className="k-mv">{gbp(r.money_saved)}</span></span>
          </section>
          <Card title="Exploring">
            {stat("Pubs explored", String(r.pubs_explored), "month-pubs")}
            {stat("New areas", String(r.new_areas))}
            {r.new_pubs.length > 0 && <p className="muted small">{r.new_pubs.join(", ")}</p>}
            {stat("Price Scout points", String(r.scout_points))}
          </Card>
          {r.best_pints.length > 0 && (
            <Card title="Your best-rated pints">{r.best_pints.map((p) => <div key={`${p.drink}-${p.pub}`}>{stat(`${p.drink} at ${p.pub}`, `${p.score}/10`)}</div>)}</Card>
          )}
          <section className="card">
            <div className="row-between"><h2>{r.practice_city && r.practice_city !== LONDON ? `Practice market · ${city.name}` : "Practice market"}</h2><PracticeTag /></div>
            {stat("Practice trades", String(r.practice_trades))}
            {r.practice_change != null && stat("Practice portfolio", `${r.practice_change >= 0 ? "▲" : "▼"} ${pc(Math.abs(r.practice_change))}`)}
          </section>
          <Card title="Units">
            {stat("About", `${r.units_estimate.toFixed(1)} units`)}
            {stat("A week, on average", `${r.units_per_week.toFixed(1)} units`)}
            <p className="muted small">An estimate from pints redeemed through Pint Trader only. {r.nhs_guide}</p>
          </Card>
          <p className="muted small note">Only you can see this.</p>
        </>
      )}
      {!r && !report.isError && <PourLoader label="Loading…" />}
    </div>
  );
}

const dayEnd = (d: number) => (d % 10 === 1 && d !== 11 ? "st" : d % 10 === 2 && d !== 12 ? "nd" : d % 10 === 3 && d !== 13 ? "rd" : "th");
/** 0.31 → "31p", 1.20 → "£1.20" */
const penceWords = (pounds: number) => (pounds < 1 ? `${Math.round(pounds * 100)}p` : gbp(pounds));
