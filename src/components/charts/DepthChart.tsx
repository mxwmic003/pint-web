import { useQuery } from "@tanstack/react-query";
import { fetchOrderBook, type BookLevel } from "../../lib/sim";
import { pc } from "../../lib/format";
import { SkeletonChart } from "../Skeleton";

/** Bids from the best price down, asks from the best price up, each adding up as it goes (same as the app) */
export function depthSteps(levels: BookLevel[]) {
  const bids = levels.filter((l) => l.side === "bid").sort((a, b) => b.price - a.price);
  const asks = levels.filter((l) => l.side === "ask").sort((a, b) => a.price - b.price);
  let total = 0;
  const bidSteps = bids.map((l) => ({ price: l.price, pints: (total += l.quantity) }));
  total = 0;
  const askSteps = asks.map((l) => ({ price: l.price, pints: (total += l.quantity) }));
  return { bidSteps, askSteps };
}

// The depth chart: how many practice pints are waiting to be bought and sold at each price
export function DepthChart({ instrument }: { instrument: number }) {
  const { data: levels = [], isPending } = useQuery({
    queryKey: ["depth", instrument],
    queryFn: () => fetchOrderBook(instrument, 20),
    refetchInterval: 10_000,
  });
  const { bidSteps, askSteps } = depthSteps(levels);
  const all = [...bidSteps, ...askSteps];

  const W = 320, H = 140, padR = 34, padB = 18;
  let body = null;
  if (all.length) {
    // A little room either side, so each side's area reaches out from the middle to its edge
    const lo = Math.min(...all.map((s) => s.price)), hi = Math.max(...all.map((s) => s.price));
    const pad = Math.max((hi - lo) * 0.25, 0.05);
    const minP = lo - pad, maxP = hi + pad, spanP = maxP - minP;
    const maxQ = Math.max(...all.map((s) => s.pints));
    const x = (p: number) => ((p - minP) / spanP) * (W - padR - 4) + 2;
    const y = (q: number) => H - padB - (q / maxQ) * (H - padB - 6);
    // Stepped areas from the best prices outwards: buyers to the left edge, sellers to the right edge
    const path = (steps: { price: number; pints: number }[], edge: number) => {
      if (!steps.length) return "";
      let d = `M${x(steps[0].price)},${y(0)}`;
      steps.forEach((s, i) => {
        d += ` L${x(s.price)},${y(s.pints)}`;
        const next = steps[i + 1];
        d += ` L${next ? x(next.price) : edge},${y(s.pints)}`;
      });
      return d + ` L${edge},${y(0)} Z`;
    };
    const ticks = [lo, (lo + hi) / 2, hi];
    body = (
      <svg viewBox={`0 0 ${W} ${H}`} className="depth" role="img" aria-label="Depth chart: practice pints waiting to be bought and sold at each price">
        {[0.5, 1].map((f) => <line key={f} x1="0" x2={W - padR} y1={y(maxQ * f)} y2={y(maxQ * f)} className="gridline" />)}
        <path d={path(bidSteps, x(minP))} className="depth-bid" />
        <path d={path(askSteps, x(maxP))} className="depth-ask" />
        {ticks.map((p, i) => <text key={i} x={x(p)} y={H - 4} textAnchor="middle" className="axis">{pc(p)}</text>)}
        {[0.5, 1].map((f) => <text key={f} x={W - 2} y={y(maxQ * f) + 4} textAnchor="end" className="axis">{Math.round(maxQ * f)}</text>)}
      </svg>
    );
  }

  return (
    <section className="card">
      <div className="label-accent">DEPTH</div>
      {body ?? (isPending ? <SkeletonChart height={140} label="Loading the order book…" /> : <p className="muted small">No orders waiting right now.</p>)}
      {body && (
        <p className="legend small"><span className="dot up-bg" />Waiting to buy <span className="dot down-bg" />Waiting to sell</p>
      )}
    </section>
  );
}
