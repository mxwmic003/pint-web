import { useState } from "react";
import { Link, Navigate } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { useCity } from "../lib/city";
import { fetchPracticePrices } from "../lib/sim";
import { Sparkline } from "../components/Sparkline";
import { pc, percentText } from "../lib/format";
import { guestBuy, guestSell, guestWorth, loadGuest, saveGuest, fresh, type GuestPractice } from "../lib/guestPractice";
import { sellerFee } from "../lib/ticket";
import { Card, PageHeader } from "../components/PageHeader";
import { SkeletonRows } from "../components/Skeleton";
import { Odometer } from "../components/Odometer";
import { toast } from "../lib/toast";

// "Try the market" (#/market/try; Michael, 30 Dec): a guest trades the real practice market's prices with 100 practice
// Pint Credits kept in this browser only. Nothing is saved on the server; "Sign up to keep it" starts a real practice
// account. Signed-in people go to the real market.

export function TryMarketPage() {
  const { session, ready } = useAuth();
  const { city } = useCity();
  const market = useQuery({ queryKey: ["practice_prices", city.id], queryFn: () => fetchPracticePrices(city), refetchInterval: 30_000 });
  const [g, setG] = useState<GuestPractice>(loadGuest);
  if (ready && session) return <Navigate to="/market" replace />;

  const drinks = market.data ?? [];
  const prices = Object.fromEntries(drinks.map((d) => [d.drink_name, d.price]));
  const worth = guestWorth(g, prices);
  const change = (next: GuestPractice | null, said: string) => {
    if (!next) return;
    setG(next); saveGuest(next);
    toast({ key: "try-market", text: said, testid: "try-toast" });
  };
  const held = Object.entries(g.holdings);

  return (
    <div className="stack" data-testid="try-market">
      <PageHeader title="Try the market" back="/market" backLabel="Market" />
      <Card>
        <p className="muted small">Practice only: 100 Pint Credits (PC), kept in this browser. PC aren't money. The prices are the real practice market's, live.</p>
        <div className="row-between"><span className="muted">Your practice total</span>
          <strong className="mono"><Odometer text={pc(worth)} testid="try-worth" /></strong></div>
        <div className="row-between"><span className="muted">Cash</span><span className="mono" data-testid="try-cash">{pc(g.cash)}</span></div>
        <Link to="/account?create=1" className="button primary" data-testid="try-sign-up">Sign up to keep it</Link>
      </Card>

      {held.length > 0 && (
        <Card title="You hold">
          <ul className="rows" data-testid="try-holdings">
            {held.map(([name, h]) => (
              <li key={name} className="row-between"><span>{name}</span><span className="mono">{h.qty} at avg {pc(h.avg)}</span></li>
            ))}
          </ul>
        </Card>
      )}

      <Card title="Drinks">
        {market.isPending ? <SkeletonRows rows={6} card={false} label="Loading the market" />
          : market.isError ? <p className="notice small" role="status">The market didn't load. Check your connection and try again.</p>
          : drinks.length === 0 ? <p className="muted small" role="status" data-testid="try-empty">{city.name}'s practice market opens when 3 bars list the same drink.</p>
          : (
            <ul className="rows" data-testid="try-drinks">
              {drinks.map((d) => {
                const h = g.holdings[d.drink_name];
                const move = d.open_price ? ((d.price - d.open_price) / d.open_price) * 100 : 0;
                return (
                  <li key={d.drink_name} className="try-row" data-testid="try-row">
                    <span className="grow">
                      <span className="row-title block">{d.drink_name}</span>
                      {d.points.length > 1 && <span className="try-spark block" aria-hidden="true"><Sparkline values={d.points} height={22} /></span>}
                      <span className="muted small block"><span className="mono">{pc(d.price)}</span> · {percentText(move)}{h ? ` · you hold ${h.qty}` : ""}</span>
                    </span>
                    <span className="button-row tight">
                      <button type="button" className="secondary small-button" disabled={!h}
                        aria-label={`Sell 1 ${d.drink_name} at ${pc(d.price)}, fee ${pc(sellerFee(d.price, 1))}`}
                        onClick={() => change(guestSell(g, d.drink_name, d.price), `Sold 1 ${d.drink_name} at ${pc(d.price)}`)}>Sell</button>
                      <button type="button" className="primary small-button" disabled={d.price > g.cash}
                        aria-label={`Buy 1 ${d.drink_name} at ${pc(d.price)}`}
                        onClick={() => change(guestBuy(g, d.drink_name, d.price), `Bought 1 ${d.drink_name} at ${pc(d.price)}`)}>Buy</button>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        <p className="muted small">Selling costs a 2% fee (at least PC 0.05), as on the real practice market.</p>
      </Card>
      {g.trades > 0 && <button type="button" className="link small" onClick={() => { const f = fresh(); setG(f); saveGuest(f); }}>Start again with 100 PC</button>}
    </div>
  );
}
