import { useEffect, useState } from "react";
import { Link } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { pc } from "../lib/format";
import { cancelAuction, countdown, createAuction, fetchAuctionBids, fetchAuctions, myLine, placeBid, RULES, type Auction } from "../lib/auctions";
import { fetchHoldings, serverMessage } from "../lib/sim";
import { PageHeader } from "../components/PageHeader";
import { PracticeTag } from "../components/PracticeTag";
import { useCity } from "../lib/city";

// Market > Practice auctions (35a, the app's AuctionsView): bid Pint Credits on practice pints. Pint Credits only.
export function AuctionsPage() {
  const { city } = useCity();
  const { session } = useAuth();
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["practice_auctions", session?.user.id, city.id], queryFn: () => fetchAuctions(city), refetchInterval: 10_000 });
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(t); }, []);
  const [bidding, setBidding] = useState<Auction | null>(null);
  const [selling, setSelling] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: ["practice_auctions"] });
  const all = list.data ?? [];
  const open = all.filter((a) => a.status === "open");
  const ended = all.filter((a) => a.status !== "open" && Date.parse(a.ends_at) > now - 86_400_000);

  const row = (a: Auction) => (
    <li key={a.id} className="row-between" data-testid="auction">
      <span>
        <strong className="block">{a.quantity} × {a.drink_name}</strong>
        <span className="muted small block">{a.seller} · {a.bids} {a.bids === 1 ? "bid" : "bids"}</span>
        {myLine(a) && <span className={`small strong block ${a.my_status === "outbid" ? "bad" : "practice-text"}`} data-testid="auction-mine">{myLine(a)}</span>}
      </span>
      <span className="row-right">
        <span className="mono strong practice-text">{pc(a.final_price ?? a.top_bid ?? a.start_price)}</span>
        <span className="muted small">{a.status === "open" ? countdown(a.ends_at, now) : a.status === "sold" ? "Sold" : "Not sold"}</span>
        {a.status === "open" && !a.is_mine && session && <button className="button small" onClick={() => setBidding(a)}>Bid</button>}
        {a.status === "open" && a.is_mine && a.bids === 0 && (
          <button className="secondary danger small" onClick={async () => { try { await cancelAuction(a.id); refresh(); } catch (e) { setMessage(serverMessage(e)); } }}>Cancel</button>
        )}
      </span>
    </li>
  );

  return (
    <div className="stack">
      <PageHeader title="Practice auctions" back="/market" backLabel="Market" />
      <PracticeTag />
      <section className="card stack-s">
        {session ? (selling ? <SellForm onDone={() => { setSelling(false); refresh(); }} /> : <button className="primary" onClick={() => setSelling(true)}>＋ Auction my practice pints</button>)
          : <Link className="button primary" to="/account?create=1">Sign up to bid</Link>}
        <p className="muted small">{RULES}</p>
      </section>
      {message && <p className="error" role="alert">{message}</p>}
      {bidding && <BidForm auction={bidding} onDone={() => { setBidding(null); refresh(); }} />}
      <section className="card" aria-label="On now">
        <h2>On now</h2>
        {list.isSuccess && open.length === 0 && <p className="muted">No auctions right now.</p>}
        <ul className="rows">{open.map(row)}</ul>
      </section>
      {ended.length > 0 && <section className="card" aria-label="Ended in the last day"><h2>Ended in the last day</h2><ul className="rows">{ended.map(row)}</ul></section>}
    </div>
  );
}

function BidForm({ auction, onDone }: { auction: Auction; onDone: () => void }) {
  const [amount, setAmount] = useState(auction.min_bid.toFixed(2));
  const [message, setMessage] = useState<string | null>(null);
  const bids = useQuery({ queryKey: ["practice_auction_bids", auction.id], queryFn: () => fetchAuctionBids(auction.id) });
  async function bid() {
    try { await placeBid(auction.id, Number(amount)); onDone(); } catch (e) { setMessage(serverMessage(e)); }
  }
  return (
    <section className="card form stack-s" aria-label="Bid">
      <h2>Bid: {auction.quantity} × {auction.drink_name}</h2>
      <p className="row-between small"><span className="muted">Seller</span><span>{auction.seller}</span></p>
      <p className="row-between small"><span className="muted">Lowest bid now</span><span className="mono">{pc(auction.min_bid)}</span></p>
      <label>Your bid (PC)<input type="number" inputMode="decimal" step="0.10" min={auction.min_bid} value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
      <p className="muted small"><PracticeTag /> Pint Credits only. You pay only if you win, from your practice balance.</p>
      {(bids.data?.length ?? 0) > 0 && (
        <ul className="rows small">{bids.data!.map((b, i) => <li key={i} className="row-between"><span>{b.bidder}</span><span className="mono">{pc(b.amount)}</span></li>)}</ul>
      )}
      {message && <p className="error" role="alert">{message}</p>}
      <div className="button-row start">
        <button className="primary narrow" disabled={!(Number(amount) >= auction.min_bid)} onClick={bid}>Bid</button>
        <button className="link" onClick={onDone}>Cancel</button>
      </div>
    </section>
  );
}

function SellForm({ onDone }: { onDone: () => void }) {
  const { city } = useCity();
  const holdings = useQuery({ queryKey: ["sim_portfolio", city.id], queryFn: () => fetchHoldings(city) });
  const held = (holdings.data ?? []).filter((h) => h.quantity > 0);
  const [drink, setDrink] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [start, setStart] = useState("5.00");
  const [minutes, setMinutes] = useState(60);
  const [message, setMessage] = useState<string | null>(null);
  const chosen = held.find((h) => h.drink_name === drink) ?? held[0];
  async function go() {
    if (!chosen) return;
    try { await createAuction(chosen.drink_name, quantity, Number(start), minutes, city); onDone(); } catch (e) { setMessage(serverMessage(e)); }
  }
  if (holdings.isSuccess && held.length === 0) return <p className="muted">You don't hold any practice pints yet. Buy some on the practice Market first. <button className="link" onClick={onDone}>Close</button></p>;
  return (
    <section className="form stack-s" aria-label="Auction practice pints">
      <label>Drink<select value={chosen?.drink_name ?? ""} onChange={(e) => setDrink(e.target.value)}>
        {held.map((h) => <option key={h.drink_name} value={h.drink_name}>{h.drink_name} ({h.quantity})</option>)}</select></label>
      <label>Pints<select value={quantity} onChange={(e) => setQuantity(Number(e.target.value))}>
        {Array.from({ length: Math.max(1, Math.min(10, chosen?.quantity ?? 1)) }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n} {n === 1 ? "pint" : "pints"}</option>)}</select></label>
      <label>Start at (PC)<input type="number" inputMode="decimal" step="0.10" min="0.10" max="100" value={start} onChange={(e) => setStart(e.target.value)} /></label>
      <label>Runs for<select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
        {[[15, "15 minutes"], [60, "1 hour"], [360, "6 hours"], [1440, "1 day"], [2880, "2 days"]].map(([m, l]) => <option key={m} value={m}>{l}</option>)}</select></label>
      <p className="muted small">The pints are set aside until it ends, and come back if nobody bids.</p>
      {message && <p className="error" role="alert">{message}</p>}
      <div className="button-row start">
        <button className="primary narrow" disabled={!chosen} onClick={go}>Start</button>
        <button className="link" onClick={onDone}>Cancel</button>
      </div>
    </section>
  );
}
