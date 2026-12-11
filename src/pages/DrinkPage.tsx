import { useState } from "react";
import { PracticeTag } from "../components/PracticeTag";
import { Link, useParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  cancelOrder, fetchHoldings, fetchInstrument, fetchMarketStats, fetchMyOrders, fetchOrderBook, fetchRecentTrades,
  fetchSimAccount, fetchSimHistory, fetchSimMarket, joinSimMarket, placeOrder, serverMessage, tradeAtBest,
} from "../lib/sim";
import { changePercent, gbp, percentText, pc } from "../lib/format";
import { bestPrice, sellerFee } from "../lib/ticket";
import { useAuth } from "../lib/auth";
import { useStored } from "../lib/stored";
import { report } from "../lib/monitoring";
import { Ago, Card, PageHeader, Segmented } from "../components/PageHeader";
import { Toggle } from "../components/Toggle";
import { OrderBook } from "../components/OrderBook";
import { SimpleChart } from "../components/charts/SimpleChart";
import { ProChart } from "../components/charts/ProChart";
import { DepthChart } from "../components/charts/DepthChart";
import { useCity } from "../lib/city";
import { useStartCash } from "../lib/pubHooks";

const RANGES = [{ label: "1H", value: 1 }, { label: "1D", value: 24 }, { label: "1W", value: 24 * 7 }];

// One drink on the practice market: chart, order book, your position and the trade ticket (the app's SimDrinkView)
export function DrinkPage() {
  const { city } = useCity();
  const name = decodeURIComponent(useParams().name ?? "");
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const [proCharts, setProCharts] = useStored("proCharts", false);
  const [hours, setHours] = useState(1);

  const market = useQuery({ queryKey: ["sim_market", city.id], queryFn: () => fetchSimMarket(city), refetchInterval: 10_000 });
  const drink = market.data?.find((d) => d.drink_name === name);
  const history = useQuery({ queryKey: ["history", city.id, name, hours], queryFn: () => fetchSimHistory(name, hours, city), refetchInterval: 30_000 });
  const trades = useQuery({ queryKey: ["recent_trades", city.id, name], queryFn: () => fetchRecentTrades(name, city), refetchInterval: 10_000 });
  const instrument = useQuery({ queryKey: ["instrument", city.id, name], queryFn: () => fetchInstrument(name, city), staleTime: Infinity });
  const id = instrument.data ?? null;
  const book = useQuery({ queryKey: ["book", id], queryFn: () => fetchOrderBook(id!), enabled: id != null, refetchInterval: 10_000 });
  const stats = useQuery({ queryKey: ["stats", id], queryFn: () => fetchMarketStats(id!), enabled: id != null, refetchInterval: 10_000 });
  const account = useQuery({ queryKey: ["sim_account", session?.user.id, city.id], queryFn: () => fetchSimAccount(city), enabled: !!session, refetchInterval: 10_000 });
  const holdings = useQuery({ queryKey: ["holdings", session?.user.id, city.id], queryFn: () => fetchHoldings(city), enabled: !!account.data, refetchInterval: 10_000 });
  const orders = useQuery({ queryKey: ["my_orders", session?.user.id, city.id], queryFn: () => fetchMyOrders(city), enabled: !!account.data, refetchInterval: 10_000 });

  const refresh = () => queryClient.invalidateQueries();

  if (market.data && !drink) {
    return (
      <div className="stack">
        <PageHeader title="Not found" back="/market" backLabel="Market" />
        <p>{name} isn't on the practice market. <Link to="/market">Back to the market</Link></p>
      </div>
    );
  }

  const change = drink ? changePercent(drink.price, drink.open_price) : 0;
  const holding = holdings.data?.find((h) => h.drink_name === name);
  const waiting = (orders.data ?? []).filter((o) => o.instrument_id === id && o.status === "open");

  return (
    <div className="stack">
      <PageHeader title={name} back="/market" backLabel="Market" />
      <PracticeTag />
      <section>
        <div className="label-accent">PRACTICE MARKET</div>
        {drink && (
          <>
            <div className="big-price">
              <span className="mono">{pc(drink.price)}</span>
              <span className={`mono strong ${change > 0.05 ? "up" : change < -0.05 ? "down" : "muted"}`}>
                {drink.price - drink.open_price >= 0 ? "+" : "−"}{pc(Math.abs(drink.price - drink.open_price))} ({percentText(change)})
              </span>
            </div>
            <p className="muted small">Today · real London price {gbp(drink.real_price)}</p>
            {drink.news && <p className="accent small strong">📰 {drink.news}</p>}
          </>
        )}
      </section>

      <Toggle label="Pro charts" checked={proCharts} onChange={setProCharts} />
      {proCharts ? (
        <ProChart drinkName={name} />
      ) : (
        <>
          <SimpleChart points={history.data ?? []} />
          <Segmented label="Chart range" value={hours} onChange={setHours} options={RANGES} />
        </>
      )}

      <OrderBook levels={book.data ?? []} stats={stats.data ?? null} />
      {proCharts && id != null && <DepthChart instrument={id} />}

      <TradeTicket
        name={name}
        instrument={id}
        marketPrice={drink?.price ?? 0}
        book={book.data ?? []}
        signedIn={!!session}
        hasAccount={!!account.data}
        cash={account.data?.cash ?? null}
        holding={holding ? { quantity: holding.quantity, avg: holding.avg_cost } : null}
        onDone={refresh}
      />

      {waiting.length > 0 && (
        <Card title="Your waiting orders">
          {waiting.map((o) => (
            <div key={o.id} className="row">
              <div>
                <div className={`mono strong ${o.side === "bid" ? "up" : "down"}`}>
                  {o.side === "bid" ? "Buy" : "Sell"} {o.quantity - o.filled} at {pc(o.price ?? 0)}
                </div>
                {o.filled > 0 && <div className="muted small">{o.filled} of {o.quantity} already filled</div>}
              </div>
              <button className="link" onClick={async () => { try { await cancelOrder(o.id); } catch (e) { report(e, "practice-market"); } refresh(); }}>Cancel</button>
            </div>
          ))}
        </Card>
      )}

      {(trades.data?.length ?? 0) > 0 && (
        <Card title="Latest trades">
          {trades.data!.map((t, i) => (
            <div key={i} className="row compact">
              <span className={`strong ${t.side === "buy" ? "up" : "down"}`}>{t.side === "buy" ? "▲ Bought" : "▼ Sold"}</span>
              <span className="mono">{t.quantity} at {pc(t.price)}</span>
              <span className="muted small grow-right"><Ago iso={t.traded_at} /></span>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}

function TradeTicket({ name, instrument, marketPrice, book, signedIn, hasAccount, cash, holding, onDone }: {
  name: string; instrument: number | null; marketPrice: number; book: { side: "bid" | "ask"; price: number }[];
  signedIn: boolean; hasAccount: boolean; cash: number | null; holding: { quantity: number; avg: number } | null;
  onDone: () => void;
}) {
  const { city } = useCity();
  const [buying, setBuying] = useState(true);
  const [myPrice, setMyPrice] = useState(false);
  const [limit, setLimit] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [working, setWorking] = useState(false);
  const start = useStartCash();
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);

  const best = bestPrice(book, buying);
  const limitValue = Number(limit);
  const price = myPrice ? (Number.isFinite(limitValue) && limitValue > 0 ? limitValue : 0) : best ?? marketPrice;
  const qty = Math.min(50, Math.max(1, Math.round(quantity) || 1));

  function chooseMyPrice(mine: boolean) {
    setMyPrice(mine);
    if (mine) setLimit((Math.round((best ?? marketPrice) * 100) / 100).toFixed(2));
  }

  async function join() {
    setWorking(true);
    try { await joinSimMarket(city); onDone(); } catch (e) { setMessage({ text: serverMessage(e), error: true }); } finally { setWorking(false); }
  }

  async function trade() {
    setWorking(true);
    setMessage(null);
    try {
      if (myPrice && instrument != null) {
        // My price: fills now if someone matches, otherwise waits in the book
        const order = await placeOrder(instrument, buying, Math.round(price * 100) / 100, qty);
        const verb = buying ? "Bought" : "Sold";
        setMessage({ error: false, text: order.filled === order.quantity ? `${verb} ${qty} ${name} ✓`
          : order.filled > 0 ? `${verb} ${order.filled} of ${qty}. The rest waits in the book at ${pc(price)}.`
          : `Your order is waiting in the book at ${pc(price)}.` });
      } else {
        await tradeAtBest(name, buying, qty, city);
        setMessage({ error: false, text: `${buying ? "Bought" : "Sold"} ${name} at the best price ✓` });
      }
      onDone();
    } catch (e) {
      const text = serverMessage(e);
      if (text.startsWith("Something went wrong")) report(e, "practice-market");
      setMessage({ error: true, text: /account/i.test(text) ? "Open a practice account first." : text });
    } finally {
      setWorking(false);
    }
  }

  return (
    <section className="card form">
      <Segmented label="Buy or sell" value={buying} onChange={setBuying} options={[{ label: "Buy", value: true }, { label: "Sell", value: false }]} />
      <Segmented label="Price" value={myPrice} onChange={chooseMyPrice}
        options={[{ label: "Best price now", value: false }, { label: "My price", value: true }]} />
      {myPrice && (
        <label>{buying ? "Buy at up to (PC)" : "Sell at least (PC)"}
          <input type="number" inputMode="decimal" step="0.01" min="0.01" value={limit} onChange={(e) => setLimit(e.target.value)} />
        </label>
      )}
      <label>Pints (1 to 50)
        <div className="stepper">
          <button type="button" className="secondary" aria-label="One fewer" onClick={() => setQuantity(Math.max(1, qty - 1))}>−</button>
          <input type="number" inputMode="numeric" min={1} max={50} value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} />
          <button type="button" className="secondary" aria-label="One more" onClick={() => setQuantity(Math.min(50, qty + 1))}>+</button>
        </div>
      </label>
      <div className="row-between"><span className="muted">{buying ? (myPrice ? "Holds back" : "Cost about") : "You get about"}</span>
        <span className="mono strong">{qty} × {pc(price)} = {pc(price * qty)}</span></div>
      {!buying && <div className="row-between"><span className="muted">Seller's fee (2%, min 5p)</span><span className="mono">−{pc(sellerFee(price, qty))}</span></div>}
      {hasAccount && (
        <>
          <div className="row-between"><span className="muted">You hold</span>
            <span className="mono">{holding?.quantity ?? 0}{holding ? ` at avg ${pc(holding.avg)}` : ""}</span></div>
          {cash != null && <div className="row-between"><span className="muted">Cash</span><span className="mono">{pc(cash)}</span></div>}
        </>
      )}
      {!signedIn ? (
        <Link to="/account?create=1" className="button primary" data-testid="sign-up-nudge">Sign up to trade</Link>
      ) : !hasAccount ? (
        <button className="primary" disabled={working} onClick={join}>{working ? "Opening…" : `Start with ${start} Pint Credits (PC)`}</button>
      ) : (
        <button className="primary" disabled={working || price <= 0} onClick={trade}>
          {working ? "Sending…" : myPrice ? `Place order: ${buying ? "buy" : "sell"} ${qty} at ${pc(price)}` : `${buying ? "Buy" : "Sell"} ${qty} at best price`}
        </button>
      )}
      {message && <p className={message.error ? "error" : "good strong small"} role="status">{message.text}</p>}
      <p className="muted small">
        Prices come from the order book: other players and the market's bots. Best price fills straight away. My price
        waits in the book until someone matches it, and holds back your Pint Credits until then. Sellers pay a 2% fee
        (min 5p). Your trades nudge the price too.
      </p>
    </section>
  );
}
