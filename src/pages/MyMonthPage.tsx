import { PourLoader } from "../components/k/PourLoader";
import { useState } from "react";
import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { gbp, pc } from "../lib/format";
import { fetchMyMonth, londonMonthStart, monthName } from "../lib/reports";
import { serverMessage } from "../lib/sim";
import { Card, PageHeader } from "../components/PageHeader";
import { PracticeTag } from "../components/PracticeTag";

// Me > Your month (33a): pubs explored, money saved, best-rated pints, practice trading and units. Private, never shared.
export function MyMonthPage() {
  const { session, ready } = useAuth();
  const [back, setBack] = useState(0);
  const month = londonMonthStart(back);
  const report = useQuery({ queryKey: ["my_month", month, session?.user.id], queryFn: () => fetchMyMonth(month), enabled: !!session });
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
  return (
    <div className="stack">
      <PageHeader title="Your month" back="/account" backLabel="Me" />
      <label className="card">Month
        <select value={back} onChange={(e) => setBack(Number(e.target.value))}>
          {[0, 1, 2, 3, 4, 5].map((b) => <option key={b} value={b}>{monthName(londonMonthStart(b))}</option>)}
        </select></label>
      {report.isError && <p className="error">{serverMessage(report.error, "Couldn't load your month.")}</p>}
      {r && (
        <>
          <Card title="Exploring">
            {stat("Pubs explored", String(r.pubs_explored), "month-pubs")}
            {stat("New areas", String(r.new_areas))}
            {r.new_pubs.length > 0 && <p className="muted small">{r.new_pubs.join(", ")}</p>}
          </Card>
          <Card title="Money">
            {stat("Saved with Pint Trader", gbp(r.money_saved))}
            {stat("Price Scout points", String(r.scout_points))}
          </Card>
          {r.best_pints.length > 0 && (
            <Card title="Your best-rated pints">{r.best_pints.map((p) => <div key={`${p.drink}-${p.pub}`}>{stat(`${p.drink} at ${p.pub}`, `${p.score}/10`)}</div>)}</Card>
          )}
          <section className="card">
            <div className="row-between"><h2>Practice market</h2><PracticeTag /></div>
            {stat("Practice trades", String(r.practice_trades))}
            {r.practice_change != null && stat("Practice portfolio", `${r.practice_change >= 0 ? "▲" : "▼"} ${pc(Math.abs(r.practice_change))}`)}
          </section>
          <Card title="Units">
            {stat("Pints redeemed in the app", String(r.pints_redeemed))}
            {stat("About", `${r.units_estimate.toFixed(1)} units`, "month-units")}
            {stat("A week, on average", `${r.units_per_week.toFixed(1)} units`)}
            <p className="muted small">An estimate from pints redeemed through Pint Trader only. {r.nhs_guide}</p>
          </Card>
        </>
      )}
      {!r && !report.isError && <PourLoader label="Loading…" />}
    </div>
  );
}
