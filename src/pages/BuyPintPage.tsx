import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { IS_TEST_PROJECT } from "../config";
import { useAuth } from "../lib/auth";
import { money, useCity } from "../lib/city";
import { usePcRate } from "../lib/barPrice";
import { fetchPub, isClosedTonight, isDeal, livePrice, type DrinkRow, type Pub } from "../lib/pubs";
import { fetchBoughtPint, fetchCreditBalance, saving, total as pintTotal, type HeldPint } from "../lib/wallet";
import {
  adultConfirmed, buyingOpen, confirmAdult, confirmPurchase, fetchOffers, maxQuantity, offerLeft, offerLive,
  orderPreview, returnUrl, startPayment, takeCheckoutReturn, type Offer,
} from "../lib/payments";
import { isTestKey, stripeFor, type StripeElements, type StripeLike } from "../lib/stripe";
import { PageHeader } from "../components/PageHeader";
import { PourLoader } from "../components/k/PourLoader";

// Buy a pint (#/buy/:pubId/:drinkId, optional ?offer=): the app's BuyPintView, word for word (WEB_CHECKOUT_PLAN.md).
// Choose how many pints, use any Pint Trader credit, pay the rest by card in Stripe's own form. The pint lands in the
// Wallet. Buying is a commitment, like a ticket: can't use it? Sell it on before it expires.
// Everything about money shown here is a PREVIEW; create-payment prices the order and decides the credit.
export function BuyPintPage() {
  const pubId = Number(useParams().pubId);
  const drinkId = Number(useParams().drinkId);
  const offerId = Number(useSearchParams()[0].get("offer")) || null;
  const pub = useQuery({ queryKey: ["pub", pubId], queryFn: () => fetchPub(pubId), enabled: Number.isFinite(pubId) });
  const offers = useQuery({ queryKey: ["offers", pubId], queryFn: () => fetchOffers(pubId), enabled: !!offerId });

  if (pub.isPending || (offerId && offers.isPending)) return <><PageHeader title="Buy a pint" back="/market" backLabel="Market" /><PourLoader label="Loading…" /></>;
  const p = pub.data;
  const drink = p?.drinks.find((d) => d.id === drinkId);
  const offer = offerId ? offers.data?.find((o) => o.id === offerId && o.drink_id === drinkId) ?? null : null;
  if (!p || !drink) return <><PageHeader title="Buy a pint" back="/market" backLabel="Market" /><p className="muted">That pint isn't on Pint Trader.</p></>;
  return <BuyPint pub={p} drink={drink} offer={offer} offerWanted={!!offerId} />;
}

type Stage = { kind: "order" } | { kind: "card"; stripe: StripeLike; elements: StripeElements; intent: string; amount: number; test: boolean }
  | { kind: "bought"; pint: HeldPint };

function BuyPint({ pub, drink, offer, offerWanted }: { pub: Pub; drink: DrinkRow; offer: Offer | null; offerWanted: boolean }) {
  const { city } = useCity();
  const rate = usePcRate(city);
  const { session } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const back = `/prices/pub/${pub.id}`;
  const credit = useQuery({ queryKey: ["credit_balance"], queryFn: fetchCreditBalance, enabled: !!session });
  const [quantity, setQuantity] = useState(1);
  const [useCredit, setUseCredit] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [askingAge, setAskingAge] = useState(false);
  const [stage, setStage] = useState<Stage>({ kind: "order" });
  const adult = useRef<boolean | null>(null);
  const starting = useRef(false);   // one payment at a time, even with two quick taps before the button greys out
  const cardBox = useRef<HTMLDivElement>(null);

  const unitPrice = offer?.offer_price ?? livePrice(drink);
  const most = maxQuantity(offer);
  const balance = credit.data ?? 0;
  const o = orderPreview(unitPrice, quantity, balance, useCredit);
  const closed = isClosedTonight(pub);
  const open = buyingOpen(rate.live) && city.buying_enabled;   // Cape Town: not yet (42a)
  const canBuy = open && pub.on_pint_trader === true && drink.available !== false && (!offerWanted || (!!offer && offerLive(offer)));
  const gbp = (n: number) => money(n, city);

  // Back from a bank's own check (3-D Secure): finish the purchase once, then show Bought
  useEffect(() => {
    const id = takeCheckoutReturn();
    if (id) void finish(id);
  }, []);

  // Stripe's card form goes in once its stage is showing (and comes out when it isn't)
  useEffect(() => {
    if (stage.kind !== "card" || !cardBox.current) return;
    const element = stage.elements.create("payment", { layout: "tabs" });
    element.mount(cardBox.current);
    return () => element.destroy();
  }, [stage]);

  async function finish(intent: string) {
    setBusy(true);
    setError(null);
    try {
      const id = await confirmPurchase(intent);
      await done(id);
    } catch (e) { setError(e instanceof Error ? e.message : "Couldn't finish the purchase."); setStage({ kind: "order" }); }
    finally { setBusy(false); }
  }

  /** The pint exists now: show it. If it can't be read back, it's still bought, so go to the Wallet (never an error
   *  that could make someone buy twice) */
  async function done(voucherId: string) {
    const pint = await fetchBoughtPint(voucherId).catch(() => null);
    qc.invalidateQueries({ queryKey: ["wallet"] });
    qc.invalidateQueries({ queryKey: ["credit_balance"] });
    qc.invalidateQueries({ queryKey: ["offers", pub.id] });
    if (pint) setStage({ kind: "bought", pint });
    else navigate("/wallet");
  }

  /** The 18+ question once per account, before the first purchase (40a; the same wording as the app). The server
   *  checks too: create-payment refuses until it's answered. */
  async function buyAfterAgeCheck() {
    if (busy || starting.current) return;
    setError(null);
    try {
      if (adult.current === null) adult.current = await adultConfirmed();
    } catch { setError("Couldn't check your account. Please try again."); return; }
    if (adult.current) await buy(); else setAskingAge(true);
  }

  async function yesAdult() {
    setAskingAge(false);
    try { await confirmAdult(); adult.current = true; await buy(); }
    catch { setError("Couldn't save your answer. Please try again."); }
  }

  async function buy() {
    if (starting.current) return;
    starting.current = true;
    setBusy(true);
    setError(null);
    try {
      const start = await startPayment(drink.id, quantity, useCredit);
      // Credit covered everything: the pint already exists, no card form
      if (start.paidWithCredit && start.voucherID) { await done(start.voucherID); return; }
      if (!start.clientSecret || !start.publishableKey || !start.paymentIntentID) throw new Error("Couldn't start the payment. Please try again.");
      const stripe = await stripeFor(start.publishableKey);
      const elements = stripe.elements({ clientSecret: start.clientSecret, appearance: { theme: "night", variables: { colorPrimary: "#FFB81C" } } });
      setStage({ kind: "card", stripe, elements, intent: start.paymentIntentID, amount: start.cardAmount ?? start.total, test: isTestKey(start.publishableKey) });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't start the payment. Please try again.");
    } finally { setBusy(false); starting.current = false; }
  }

  async function pay() {
    if (stage.kind !== "card" || busy || starting.current) return;
    starting.current = true;
    setBusy(true);
    setError(null);
    try {
      const submitted = await stage.elements.submit();
      if (submitted.error) { setError(submitted.error.message ?? "Please check your card details."); return; }
      const r = await stage.stripe.confirmPayment({ elements: stage.elements, redirect: "if_required",
        confirmParams: { return_url: returnUrl(pub.id, drink.id, stage.intent, offer?.id) } });
      if (r.error) { setError(r.error.message ?? "The card payment didn't go through."); return; }
      if (r.paymentIntent?.status === "succeeded") await finish(r.paymentIntent.id);
      // a few banks take a moment: Stripe's webhook makes the pint when it clears, so never say "nothing was bought"
      else if (r.paymentIntent?.status === "processing") setError("Your bank is still processing the payment. The pint will reach your Wallet when it's done.");
      else setError("The card payment didn't go through. Nothing was bought.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "The card payment didn't go through.");
    } finally { setBusy(false); starting.current = false; }
  }

  if (stage.kind === "bought") return <Bought pint={stage.pint} pub={pub} gbp={gbp} />;

  return (
    <div className="stack k-buy-pint">
      <PageHeader title="Buy a pint" back={back} backLabel="Cancel" />
      <section className="hero" aria-label="The pint">
        <div className="label">{offer ? `LIMITED OFFER · ${offerLeft(offer)} LEFT` : isDeal(drink) ? "▼ DEAL ON NOW" : "MARKET PRICE"}</div>
        <h2 className="hero-title">{drink.name}</h2>
        <p className="hero-muted">{pub.name}</p>
        <div className="hero-number"><span data-testid="buy-unit-price">{gbp(unitPrice)}</span>
          {(isDeal(drink) || offer) && <s className="hero-muted small mono">{gbp(drink.price)}</s>}</div>
      </section>

      {closed && <p className="notice strong">🌙 {pub.name} is closed tonight. You can still buy now for another night: your pint lasts 30 days.</p>}

      {!open ? <p className="notice" data-testid="buying-not-open">{buyingOpen(rate.live) ? `Buying isn't open in ${city.name} yet` : "Buying pints with real money isn't open yet. It opens at launch."}</p>
       : !canBuy ? <p className="notice" data-testid="cant-buy">{offerWanted ? "That offer has ended." : drink.available === false ? `${drink.name} is out of stock here.` : "Pints can't be bought ahead at this pub yet."}</p>
       : stage.kind === "order" ? (
        <>
          <section className="card k-buy-order" aria-label="Your order">
            <div className="row-between k-buy-qty">
              <strong data-testid="buy-quantity">{quantity} {quantity === 1 ? "pint" : "pints"}</strong>
              <span className="k-stepper">
                <button type="button" className="secondary" aria-label="One fewer pint" disabled={quantity <= 1} onClick={() => setQuantity((q) => Math.max(1, q - 1))}>−</button>
                <button type="button" className="secondary" aria-label="One more pint" disabled={quantity >= most} onClick={() => setQuantity((q) => Math.min(most, q + 1))}>＋</button>
              </span>
            </div>
            <div className="row-between"><span className="muted">Booking fee</span><span className="mono">{gbp(0.25)}</span></div>
            {balance > 0 && (
              <label className="row-between k-buy-credit">
                <span><span className="block">Use Pint Trader credit</span><span className="muted small">You have {gbp(balance)}</span></span>
                <input type="checkbox" role="switch" checked={useCredit} onChange={(e) => setUseCredit(e.target.checked)} data-testid="use-credit" />
              </label>
            )}
            {o.creditToUse > 0 && <div className="row-between"><span className="muted">Credit</span><span className="mono good">−{gbp(o.creditToUse)}</span></div>}
            <div className="row-between k-buy-total"><strong>{o.creditToUse > 0 ? "To pay by card" : "Total"}</strong><span className="number" data-testid="buy-card-total">{gbp(o.cardToPay)}</span></div>
          </section>

          <p className="muted small strong">🏪 Sold by {pub.name}. Pint Trader takes the booking for the pub.</p>
          <p className="muted small">🎟️ Buying is like buying a ticket: you're charged now and redeem at the bar within 30 days. Can't make it? Sell it on in the app before it expires. No refunds for changing your mind, and an unused pint isn't refunded.</p>
          {IS_TEST_PROJECT && <p className="muted small">ⓘ Test mode: use UK card 4000 0082 6000 0000, any future date, any CVC and postcode. No real money moves.</p>}
          {error && <p className="error" role="alert">{error}</p>}

          {askingAge && (
            <section className="card" role="alertdialog" aria-labelledby="age-q" aria-describedby="age-why" data-testid="age-question">
              <h2 id="age-q">Are you 18 or over?</h2>
              <p id="age-why" className="muted">You must be 18 or over to buy alcohol on Pint Trader. The pub may ask for ID at the bar (Challenge 25).</p>
              <div className="button-row">
                <button type="button" className="primary" onClick={yesAdult}>Yes, I'm 18 or over</button>
                <button type="button" className="secondary" onClick={() => { setAskingAge(false); setError("Sorry, you need to be 18 or over to buy pints."); }}>No</button>
              </div>
            </section>
          )}

          {session ? (
            !askingAge && <button type="button" className="primary" data-testid="buy-button" disabled={busy} aria-busy={busy} onClick={buyAfterAgeCheck}>
              {busy ? "Pouring…" : o.cardToPay === 0 ? `Buy with credit · ${gbp(o.total)}` : `Buy ${quantity === 1 ? "pint" : `${quantity} pints`} · ${gbp(o.cardToPay)}`}
            </button>
          ) : <p className="strong muted">Sign in on <Link to="/account">Me</Link> to buy pints.</p>}
        </>
      ) : (
        <section className="card k-buy-card" aria-label="Pay by card">
          <h2>Pay by card</h2>
          <div ref={cardBox} className="k-stripe-box" data-testid="stripe-card-form" />
          {stage.test && <p className="muted small">ⓘ Test mode: use UK card 4000 0082 6000 0000, any future date, any CVC and postcode. No real money moves.</p>}
          {error && <p className="error" role="alert">{error}</p>}
          <button type="button" className="primary" data-testid="pay-button" disabled={busy} aria-busy={busy} onClick={pay}>{busy ? "Paying…" : `Pay ${gbp(stage.amount)}`}</button>
          <button type="button" className="link" disabled={busy} onClick={() => { setStage({ kind: "order" }); setError(null); }}>Cancel</button>
          <p className="muted tiny">Your card details go straight to Stripe, who handles the payment. Pint Trader never sees them.</p>
        </section>
      )}
    </div>
  );
}

/** Bought: "In your Wallet" (the app's success screen) */
function Bought({ pint, pub, gbp }: { pint: HeldPint; pub: Pub; gbp: (n: number) => string }) {
  const saved = saving(pint);
  return (
    <div className="stack k-bought" data-testid="bought">
      <PageHeader title="Bought" back={`/prices/pub/${pub.id}`} backLabel="Done" />
      <section className="card center">
        <p className="k-bought-seal good" aria-hidden="true">✓</p>
        <h2>In your Wallet</h2>
        <p className="muted">{pint.quantity} × {pint.drink_name} at {pub.name} for {gbp(pintTotal(pint))}.</p>
        {saved > 0 && <p className="mono good">You saved {gbp(saved)}</p>}
        {isClosedTonight(pub) && <p className="small strong accent">{pub.name} is closed tonight, so use it another night.</p>}
        <p className="muted small">Show the QR code in the Wallet at the bar.</p>
        <Link className="button primary" to={`/prices/pub/${pub.id}`}>Done</Link>
      </section>
    </div>
  );
}
