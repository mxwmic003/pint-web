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

// MARK: The beer mug (11 Dec, Michael; replaces the 10 Dec pint glasses). Our own drawing, shared with the app:
// design/map-mug.svg (viewBox 24×28). Not Apple's SF Symbol: SF Symbols may only be used on Apple platforms.

/** The handle: stroked, open on the left, drawn first */
export const MUG_HANDLE = "M17 9.5 H19.5 A3 3 0 0 1 22.5 12.5 V16.5 A3 3 0 0 1 19.5 19.5 H17";
/** The body */
export const MUG_BODY = "M3.5 5 H15.5 A1.5 1.5 0 0 1 17 6.5 V23 A3 3 0 0 1 14 26 H5 A3 3 0 0 1 2 23 V6.5 A1.5 1.5 0 0 1 3.5 5 Z";
/** Where the beer's top is for a level (0.06–1): y = 25.5 − level × 18.5 */
export const beerTop = (level: number) => 25.5 - Math.min(Math.max(level, 0.06), 1) * 18.5;

let clipIds = 0;
/** One mug: amber beer up to the level with a white head 2.2 high, or empty (null = no data). `height` in px (28 a pin,
 *  34 selected, 32/36/40 a cluster, 18 in the key); `count` writes a cluster's number on the body; `selected` adds the
 *  amber ring behind the outline */
export function mugSvg(level: number | null, { height = 28, count, selected = false }: { height?: number; count?: string; selected?: boolean } = {}): string {
  const id = `mug-in-${++clipIds}`;
  const width = (height * 24) / 28;
  const ring = selected
    ? `<path class="mug-ring" d="${MUG_HANDLE}"/><path class="mug-ring" d="${MUG_BODY}"/>` : "";
  let beer = "";
  if (level != null && level > 0) {
    const y = beerTop(level);
    beer = `<g clip-path="url(#${id})"><g class="pin-pour"><rect class="pin-beer" x="0" y="${y.toFixed(2)}" width="24" height="${(28 - y).toFixed(2)}"/>` +
      `<rect class="pin-head" x="0" y="${(y - 2.2).toFixed(2)}" width="24" height="2.2"/></g></g>`;
  }
  const number = count ? `<text class="mug-count" x="9.5" y="20" text-anchor="middle">${count}</text>` : "";
  return `<svg viewBox="0 0 24 28" width="${width.toFixed(1)}" height="${height}" aria-hidden="true">` +
    `<defs><clipPath id="${id}"><path d="${MUG_BODY}"/></clipPath></defs>${ring}` +
    `<path class="mug-edge mug-handle" d="${MUG_HANDLE}"/><path class="mug-in" d="${MUG_BODY}"/>${beer}` +
    `<path class="mug-edge" d="${MUG_BODY}"/>${number}</svg>`;
}

/** A cluster's mug height: 32 / 36 / 40 (under 10 / 10–49 / 50+) */
export const clusterHeight = (n: number) => (n < 10 ? 32 : n < 50 ? 36 : 40);
