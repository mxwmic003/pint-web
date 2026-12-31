import { sellerFee } from "./ticket";
import { STARTING_CREDITS } from "./sim";

// "Try the market" for guests (Michael, 30 Dec): practice Pint Credits kept in THIS browser only, at the real practice
// market's current prices (sim_market, which answers visitors). Nothing is sent or saved on the server; signing up
// starts a real practice account (the server's rules). Same seller's fee as the server: 2%, at least 0.05.

const KEY = "guestPractice";
export interface GuestHolding { qty: number; avg: number }
export interface GuestPractice { cash: number; holdings: Record<string, GuestHolding>; trades: number }

export const fresh = (): GuestPractice => ({ cash: STARTING_CREDITS, holdings: {}, trades: 0 });

export function loadGuest(): GuestPractice {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as GuestPractice | null;
    if (raw && typeof raw.cash === "number" && raw.holdings) return raw;
  } catch { /* storage blocked or broken: start fresh */ }
  return fresh();
}
export function saveGuest(g: GuestPractice) { try { localStorage.setItem(KEY, JSON.stringify(g)); } catch { /* fine */ } }

const cents = (n: number) => Math.round(n * 100) / 100;

/** Buy `qty` at `price`: null when there isn't enough cash */
export function guestBuy(g: GuestPractice, drink: string, price: number, qty = 1): GuestPractice | null {
  const cost = cents(price * qty);
  if (qty < 1 || cost > g.cash + 1e-9) return null;
  const h = g.holdings[drink] ?? { qty: 0, avg: 0 };
  const total = h.qty + qty;
  return { cash: cents(g.cash - cost), trades: g.trades + 1,
    holdings: { ...g.holdings, [drink]: { qty: total, avg: cents((h.avg * h.qty + price * qty) / total) } } };
}

/** Sell `qty` at `price`, less the seller's fee: null when you don't hold that many */
export function guestSell(g: GuestPractice, drink: string, price: number, qty = 1): GuestPractice | null {
  const h = g.holdings[drink];
  if (!h || qty < 1 || qty > h.qty) return null;
  const holdings = { ...g.holdings };
  if (h.qty === qty) delete holdings[drink]; else holdings[drink] = { ...h, qty: h.qty - qty };
  return { cash: cents(g.cash + price * qty - sellerFee(price, qty)), trades: g.trades + 1, holdings };
}

/** Cash plus everything held at today's prices */
export function guestWorth(g: GuestPractice, prices: Record<string, number>): number {
  return cents(g.cash + Object.entries(g.holdings).reduce((s, [d, h]) => s + h.qty * (prices[d] ?? h.avg), 0));
}
