import type { HeldPint } from "./wallet";

/** Your month from your own Wallet history (KYourMonth, 9 Dec), worked out in the browser: what you spent on pints bought
 *  this month, pints redeemed each day, and the average price per pint bought, with last month's for comparison.
 *  Refunded or cancelled pints don't count. `month` and `previous` are London month starts ("2026-12-01"). */
export function monthFromPints(pints: HeldPint[], month: string, previous: string, tz = "Europe/London") {
  const ym = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit" }).format(new Date(iso));
  const dayOf = (iso: string) => Number(new Intl.DateTimeFormat("en-GB", { timeZone: tz, day: "numeric" }).format(new Date(iso)));
  const key = month.slice(0, 7), prevKey = previous.slice(0, 7);
  const counts = (p: HeldPint) => !["refunded", "cancelled"].includes(p.status);
  const bought = (k: string) => pints.filter((p) => counts(p) && ym(p.bought_at) === k);
  const now = bought(key), before = bought(prevKey);
  const spentOf = (list: HeldPint[]) => Math.round(list.reduce((s, p) => s + p.unit_price * p.quantity, 0) * 100) / 100;
  const qty = (list: HeldPint[]) => list.reduce((s, p) => s + p.quantity, 0);
  const [y, m] = key.split("-").map(Number);
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const byDay = Array.from({ length: days }, () => 0);
  for (const p of pints) if (p.redeemed_at && p.status === "redeemed" && ym(p.redeemed_at) === key) byDay[dayOf(p.redeemed_at) - 1] += p.quantity;
  return {
    spent: spentOf(now),
    byDay,
    average: qty(now) ? Math.round((spentOf(now) / qty(now)) * 100) / 100 : null,
    previous: qty(before) ? Math.round((spentOf(before) / qty(before)) * 100) / 100 : null,
  };
}
