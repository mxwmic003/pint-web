import type { BookLevel, MarketStats } from "../lib/sim";
import { gbp } from "../lib/format";

// The order book ladder: sell orders on top (cheapest nearest the middle), buy orders underneath (like the app)
export function OrderBook({ levels, stats }: { levels: BookLevel[]; stats: MarketStats | null }) {
  const asks = levels.filter((l) => l.side === "ask").sort((a, b) => b.price - a.price);
  const bids = levels.filter((l) => l.side === "bid").sort((a, b) => b.price - a.price);
  const max = Math.max(1, ...levels.map((l) => l.quantity));
  const bestAsk = asks[asks.length - 1]?.price;
  const bestBid = bids[0]?.price;
  const row = (l: BookLevel) => (
    <div key={`${l.side}-${l.price}`} className="book-row">
      <span className={`bar ${l.side === "ask" ? "up-bg" : "down-bg"}`} style={{ width: `${(l.quantity / max) * 100}%` }} />
      <span className={`mono strong ${l.side === "ask" ? "up" : "down"}`}>{gbp(l.price)}</span>
      <span className="muted small">{l.side === "ask" ? "selling" : "buying"}</span>
      {l.issuer && <span className="tag">ISSUER</span>}
      <span className="mono qty">{l.quantity}</span>
    </div>
  );
  return (
    <section className="card">
      <div className="row-between">
        <h2>Order book</h2>
        {stats?.last_price != null && <span className="mono strong">Last {gbp(stats.last_price)}</span>}
      </div>
      <p className="muted small">24h volume: {stats?.volume_24h ?? 0} pints · {stats?.trades_24h ?? 0} trades</p>
      {levels.length === 0 ? (
        <p className="muted">No orders waiting right now.</p>
      ) : (
        <div className="book">
          <div className="book-head"><span>Price</span><span>Pints</span></div>
          {asks.map(row)}
          {bestAsk != null && bestBid != null && <div className="spread mono small muted">Spread {gbp(bestAsk - bestBid)}</div>}
          {bids.map(row)}
        </div>
      )}
    </section>
  );
}
