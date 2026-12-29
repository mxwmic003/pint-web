import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useCity } from "../lib/city";
import { changePercent } from "../lib/format";
import { fetchSimMarket } from "../lib/sim";
import { usePcRate } from "../lib/barPrice";
import { useMyLocation } from "../lib/pubHooks";
import { PageHeader } from "../components/PageHeader";
import { PracticeTag } from "../components/PracticeTag";
import { MarketRows } from "../components/MarketRows";
import { SkeletonRows } from "../components/Skeleton";

// Market > "Buy a pint" while practice-only (9 Dec, parity with the app's design-k): "Buy a practice pint". Pick a drink
// and its practice drink page buys it with Pint Credits (the existing sim_trade / order book). Nothing goes in the
// Wallet and nothing is collected at a bar. At launch (pc_rates().real_money_live) the button becomes "Buy at a pub".
export function BuyPracticePage() {
  const { city } = useCity();
  const rate = usePcRate(city);
  const me = useMyLocation();
  const market = useQuery({ queryKey: ["sim_market", city.id], queryFn: () => fetchSimMarket(city), refetchInterval: 10_000 });
  const rows = useMemo(() => (market.data ?? []).map((d) => ({ ...d, change: changePercent(d.price, d.open_price) }))
    .sort((a, b) => a.drink_name.localeCompare(b.drink_name)), [market.data]);
  return (
    <div className="stack">
      <PageHeader title="Buy a practice pint" back="/market" backLabel="Market" />
      <PracticeTag />
      <p className="muted">Pick a drink. You buy it with Pint Credits on the practice market: no real money, nothing to collect at a bar.</p>
      {market.isPending ? <SkeletonRows rows={6} label="Opening the practice market…" />
        : market.isError ? <p className="error">The market couldn't load. <button className="link" onClick={() => market.refetch()}>Try again</button></p>
        : <section className="card" aria-label="Practice drinks"><MarketRows rows={rows} city={city} rate={rate} at={me.at} /></section>}
    </div>
  );
}
