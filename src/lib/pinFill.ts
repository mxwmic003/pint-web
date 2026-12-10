import { supabase } from "./supabase";

// The map's pint-glass pins (Michael, 10 Dec; the same as the app): each pub is a little pint glass, and how full it is
// shows the measure picked in Filters, "Fill shows: Price / Rating / Busy". An empty glass = nothing to show yet.

export type PinFill = "price" | "rating" | "busy";
export const PIN_FILL_KEY = "mapPinFill";

/** Price: cheaper = fuller, against the other prices on screen (the cheapest full, the dearest a fifth) */
export function priceFill(prices: number[]): (price: number | null | undefined) => number | null {
  const known = prices.filter((p) => Number.isFinite(p) && p > 0);
  const lo = Math.min(...known), hi = Math.max(...known);
  return (price) => {
    if (price == null || !(price > 0) || !known.length) return null;
    if (hi - lo < 0.005) return 0.6;
    return 0.2 + 0.8 * (hi - Math.min(Math.max(price, lo), hi)) / (hi - lo);
  };
}

/** Rating: the pub's score out of 10 (shown only once enough people rated it: the server leaves it empty before) */
export const ratingFill = (score: number | null | undefined) => (score == null ? null : Math.min(Math.max(score / 10, 0), 1));

/** Busy (41a): people at each pub in the last 2 hours, from Pint Trader check-ins and "I'm here". A pub not listed
 *  means "not enough data", never "quiet". The option shows only when the server says there's enough data. */
export interface BusyLevels { enough: boolean; window_minutes: number; pubs: { pub_id: number; level: number; band: "quiet" | "busy" | "packed" }[] }
export async function fetchBusyLevels(): Promise<BusyLevels> {
  const { data, error } = await supabase.rpc("pub_busy_levels");
  if (error) throw error;
  const b = (data ?? {}) as Partial<BusyLevels>;
  return { enough: !!b.enough, window_minutes: b.window_minutes ?? 120, pubs: b.pubs ?? [] };
}
export const BAND_WORDS = { quiet: "quiet", busy: "busy", packed: "packed" } as const;

/** The key's words, under the map */
export function keyWords(fill: PinFill): { full: string; empty: string } {
  switch (fill) {
    case "price": return { full: "Fuller = cheaper", empty: "Empty = no price yet" };
    case "rating": return { full: "Fuller = rated higher", empty: "Empty = not rated enough yet" };
    case "busy": return { full: "Fuller = busier now", empty: "Empty = not enough data" };
  }
}

/** The glass's outline (a pint glass, wider at the top), 20 × 26 */
const GLASS = "M1.5 1.5 H18.5 L16 24.5 H4 Z";
/** The beer: the glass's shape cut off at the fill level (0–1), with a cream head on top */
export function pintSvg(level: number | null): string {
  let beer = "";
  if (level != null && level > 0) {
    const l = Math.min(Math.max(level, 0.08), 1);
    const y = 24.5 - l * 21.5;                             // from the base (24.5) up to 3 at full
    const x = (yy: number) => 1.5 + ((yy - 1.5) / 23) * 2.5; // the left edge at that height (it narrows by 2.5 to the base)
    beer = `<path class="pin-beer" d="M${x(y).toFixed(2)} ${y.toFixed(2)} H${(20 - x(y)).toFixed(2)} L16 24.5 H4 Z"/>` +
      (l > 0.15 ? `<path class="pin-head" d="M${x(y).toFixed(2)} ${y.toFixed(2)} H${(20 - x(y)).toFixed(2)}" />` : "");
  }
  return `<svg viewBox="0 0 20 26" width="20" height="26" aria-hidden="true"><path class="pin-glass" d="${GLASS}"/>${beer}<path class="pin-edge" d="${GLASS}"/></svg>`;
}
