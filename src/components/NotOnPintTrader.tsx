import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { money, type City } from "../lib/city";
import { askPubToJoin, fetchDemandDrinks, fetchDemandSummary, fetchJoinRequestCount, placeDemandBid, startingBid } from "../lib/demand";
import { featured, type Pub } from "../lib/pubs";
import { serverMessage } from "../lib/sim";
import { LIVE_SQL } from "../config";

// The pub page for a pub not on Pint Trader (the app's NotOnAppCard, PARITY gap 4): ask them to join, "I'd buy here
// at £X", where to buy its featured pint now, and "Run this bar? Claim it". Nothing is charged, ever.

const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

export function NotOnPintTrader({ pub, city }: { pub: Pub; city: City }) {
  const { session } = useAuth();
  const qc = useQueryClient();
  const count = useQuery({ queryKey: ["join_request_count", pub.id], queryFn: () => fetchJoinRequestCount(pub.id) });
  const [asked, setAsked] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const pint = featured(pub);
  const n = count.data ?? 0;

  async function ask() {
    setMessage(null);
    try {
      await askPubToJoin(pub.id);
      await qc.invalidateQueries({ queryKey: ["join_request_count", pub.id] });
      setAsked(true);
      setMessage("Thanks! We'll take this to the pub.");
    } catch (e) {
      setMessage(serverMessage(e));
    }
  }

  return (
    <section className="card stack-s" aria-labelledby="not-on-pt-title" data-testid="not-on-pint-trader">
      <h2 id="not-on-pt-title">ⓘ Not on Pint Trader yet</h2>
      <p className="muted small">You can see prices here, but can't buy pints at {pub.name} on Pint Trader yet.</p>
      {session ? (
        <button type="button" className="primary" onClick={ask} disabled={asked} data-testid="ask-to-join">
          {asked ? `Asked ✓ ${people(n)} ${n === 1 ? "wants" : "want"} this pub` : "✋ I'd buy here: ask them to join"}
        </button>
      ) : (
        <p className="small"><Link className="strong" to="/account">Sign in</Link> to ask this pub to join, or to bid what you'd pay.</p>
      )}
      {session && <DemandBid pub={pub} city={city} />}
      {pint && (
        <Link className="link-row row-between strong" to={`/market/where/${encodeURIComponent(pint.name)}`}>
          <span>Where can I buy {pint.name} now?</span><span aria-hidden="true">›</span>
        </Link>
      )}
      {LIVE_SQL.claims && <p><Link className="strong" to={`/prices/pub/${pub.id}/claim`} data-testid="claim-bar-link">Run this bar? Claim it</Link></p>}
      {message ? <p className="muted small" role="status">{message}</p>
        : n > 0 && !asked && <p className="muted small" data-testid="join-count">{people(n)} {n === 1 ? "has" : "have"} asked this pub to join</p>}
    </section>
  );
}

/** "I'd buy here at…": a drink from its menu (or a popular one in the city when we don't have the menu) and a price */
function DemandBid({ pub, city }: { pub: Pub; city: City }) {
  const qc = useQueryClient();
  const drinks = useQuery({ queryKey: ["demand_drinks", pub.id], queryFn: () => fetchDemandDrinks(pub.id) });
  const summary = useQuery({ queryKey: ["demand_summary", pub.id], queryFn: () => fetchDemandSummary(pub.id) });
  const list = drinks.data ?? [];
  const [index, setIndex] = useState(0);
  const chosen = list[index];
  const [price, setPrice] = useState("");
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => { if (chosen) setPrice(startingBid(chosen.typical_price).toFixed(2)); }, [chosen]);

  const value = Number(price);
  async function send() {
    if (!chosen || !(value > 0)) return;
    setSending(true); setMessage(null);
    try {
      await placeDemandBid(pub.id, chosen.name, value);
      await qc.invalidateQueries({ queryKey: ["demand_summary", pub.id] });
      setMessage("Thanks! Your bid is counted for 30 days. Bid again to change it.");
    } catch (e) {
      setMessage(serverMessage(e));
    } finally { setSending(false); }
  }

  const s = summary.data;
  return (
    <div className="stack-s" role="group" aria-label="I'd buy here at" data-testid="demand-bid">
      {s && s.people > 0 && <p className="strong accent small" data-testid="demand-summary">📊 {people(s.people)} bid {money(s.total, city)} here this month</p>}
      {chosen && <>
        <p className="strong small">I'd buy here at…</p>
        {!list[0].on_menu && <p className="muted small">We don't have this pub's menu yet, so pick a popular {city.name} drink.</p>}
        <label>Drink
          <select value={index} onChange={(e) => setIndex(Number(e.target.value))}>
            {list.map((d, i) => <option key={d.name} value={i}>{d.name}</option>)}
          </select>
        </label>
        <label>My price ({city.currency_symbol})
          <input type="number" inputMode="decimal" step="0.10" min="0" value={price} onChange={(e) => setPrice(e.target.value)} />
        </label>
        <button type="button" className="secondary" onClick={send} disabled={sending || !(value > 0)} data-testid="demand-send">
          {sending ? "Sending…" : `Bid ${money(value > 0 ? value : 0, city)} for a ${chosen.name}`}
        </button>
        <p className="muted small">Nothing is charged. It shows the pub what people would pay, so we can bring them on board.</p>
      </>}
      {message && <p className="small strong" role="status" data-testid="demand-message">{message}</p>}
    </div>
  );
}
