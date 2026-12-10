import { IS_TEST_PROJECT } from "../config";
import { supabase } from "./supabase";

// Buying a real pint on the web (WEB_CHECKOUT_PLAN.md, approved 9 Dec): the same steps as the app's Payments.swift.
// The server prices the order (quote_pint), takes any credit first and makes the Stripe payment straight to the pub's
// account. The browser only shows a PREVIEW of the money; it never decides a price, the credit or the split.
// Card details go from the drinker to Stripe's own form (js.stripe.com) and never touch this site or our database.

/** Must match BOOKING_FEE in the create-payment Edge Function (and the app's bookingFee) */
export const BOOKING_FEE = 0.25;
/** Must match card_minimum in app_settings (and the app's cardMinimum): Stripe won't take a smaller card payment */
export const CARD_MINIMUM = 0.3;

/** create-payment's reply (camelCase, the same as the app's PaymentStart) */
export interface PaymentStart {
  paidWithCredit?: boolean;
  voucherID?: string;
  clientSecret?: string;
  paymentIntentID?: string;
  publishableKey?: string;
  unitPrice: number;
  bookingFee: number;
  creditUsed?: number;
  cardAmount?: number;
  total: number;
}

/** The order on the Buy screen, worked out here as a preview only (the app's BuyPintView; the server decides) */
export function orderPreview(unitPrice: number, quantity: number, credit: number, useCredit: boolean) {
  const total = round2(unitPrice * quantity + BOOKING_FEE);
  let creditToUse = 0;
  if (useCredit && credit > 0) {
    creditToUse = credit >= total ? total : Math.max(0, round2(Math.min(credit, total - CARD_MINIMUM)));
  }
  return { pints: round2(unitPrice * quantity), total, creditToUse, cardToPay: round2(Math.max(0, total - creditToUse)) };
}
const round2 = (n: number) => Math.round(n * 100) / 100;

/** How many pints may be bought at once: 1 to 6, fewer if a limited offer says so (the app's maxQuantity) */
export function maxQuantity(offer?: Offer | null): number {
  return offer ? Math.max(1, Math.min(6, offerLeft(offer), offer.max_per_person)) : 6;
}

/** An Edge Function's own words ("Please confirm you're 18 or over") are in the reply's body */
async function invoke<T>(name: string, body: Record<string, unknown>, fallback: string): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    const reply = await (error as { context?: Response }).context?.json?.().catch(() => null);
    throw new Error(typeof reply?.error === "string" ? reply.error : fallback);
  }
  return data as T;
}

/** Step 1: ask the server for a payment. It works out the pub, the price, any deal or offer, and the credit. */
export function startPayment(drinkId: number, quantity: number, useCredit: boolean): Promise<PaymentStart> {
  return invoke<PaymentStart>("create-payment", { drink_id: drinkId, quantity, use_credit: useCredit },
    "Couldn't start the payment. Please try again.");
}

/** Step 2: once Stripe says the card payment went through, the server checks with Stripe and makes the pint */
export async function confirmPurchase(paymentIntentId: string): Promise<string> {
  const r = await invoke<{ voucher_id: string }>("confirm-purchase", { payment_intent_id: paymentIntentId },
    "Couldn't finish the purchase. If you were charged, the pint will reach your Wallet shortly.");
  return r.voucher_id;
}

// MARK: The 18+ question (40a): once per account, before the first purchase, the same on app and web

export async function adultConfirmed(): Promise<boolean> {
  const { data, error } = await supabase.rpc("my_purchase_checks");
  if (error) throw error;
  return !!(data as { adult_confirmed_at: string | null } | null)?.adult_confirmed_at;
}

export async function confirmAdult(): Promise<void> {
  const { error } = await supabase.rpc("confirm_adult_for_purchase");
  if (error) throw error;
}

// MARK: Who can buy

/** Buying is open when real money is switched on (pc_rates().real_money_live), and always on the TEST project:
 *  the same rule as the app's PCRates.buyingOpen (9 Dec). On live with the switch off there are no Buy buttons,
 *  and the server refuses live payments anyway (purchase-gate.ts). */
export const buyingOpen = (realMoneyLive: boolean) => realMoneyLive || IS_TEST_PROJECT;

// MARK: Limited offers ("first 20 Guinness at £4"), the app's Offer

export interface Offer {
  id: number; pub_id: number; drink_id: number; offer_price: number; total_pints: number; sold_pints: number;
  max_per_person: number; starts_at: string; ends_at: string; active: boolean;
}
export const offerLeft = (o: Offer) => Math.max(0, o.total_pints - o.sold_pints);
export const offerEnded = (o: Offer, now = Date.now()) => new Date(o.ends_at).getTime() <= now;
export const offerLive = (o: Offer, now = Date.now()) =>
  o.active && offerLeft(o) > 0 && new Date(o.starts_at).getTime() <= now && !offerEnded(o, now);
export function offerStatus(o: Offer, now = Date.now()): string {
  if (offerLeft(o) === 0) return "Sold out";
  if (offerEnded(o, now)) return "Ended";
  if (!o.active) return "Paused";
  return `${offerLeft(o)} of ${o.total_pints} left`;
}

/** Offers at one pub that haven't ended yet, soonest to end first (the app's fetchOffers) */
export async function fetchOffers(pubId: number): Promise<Offer[]> {
  const { data, error } = await supabase.from("offers")
    .select("id, pub_id, drink_id, offer_price, total_pints, sold_pints, max_per_person, starts_at, ends_at, active")
    .eq("pub_id", pubId).gt("ends_at", new Date().toISOString()).order("ends_at");
  if (error) throw error;
  return (data ?? []) as Offer[];
}

// MARK: Coming back from a bank's own check (3-D Secure)

/** The address Stripe returns to if a bank insists on its own page: a plain `?checkout=` (not a `#/` route, because
 *  Stripe adds its own `?payment_intent=…`), back on the same Buy screen */
export function returnUrl(pubId: number, drinkId: number, paymentIntentId: string, offerId?: number | null): string {
  const u = new URL(window.location.href);
  u.search = `?checkout=${encodeURIComponent(paymentIntentId)}`;
  u.hash = `#/buy/${pubId}/${drinkId}${offerId ? `?offer=${offerId}` : ""}`;
  return u.toString();
}

/** On load: was this a return from the bank? Returns the payment id and tidies the address */
export function takeCheckoutReturn(): string | null {
  const params = new URLSearchParams(window.location.search);
  const id = params.get("checkout") ?? params.get("payment_intent");   // ours, or Stripe's own if it moved it
  if (!id || !/^pi_[A-Za-z0-9_]+$/.test(id)) return null;
  const clean = new URL(window.location.href);
  clean.search = "";
  window.history.replaceState(null, "", clean.toString());
  return id;
}
