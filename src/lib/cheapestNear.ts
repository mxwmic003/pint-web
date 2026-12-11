import { metres, featured, rankPrice, type DrinkRow, type Pub } from "./pubs";
import type { City } from "./city";

export interface CheapestPick { pub: Pub; drink: DrinkRow; metres: number | null; what: string }

/** Home's "Cheapest Guinness near you" (the app's CheapestNearCard): your favourite drink if a pub within a mile has it
 *  (in stock), otherwise the cheapest featured pint. Worked out in this browser; the location is never sent. */
export function cheapestNear(pubs: Pub[], at: { lat: number; lng: number } | null, favourites: string[], city: City): CheapestPick | null {
  const cost = (d: DrinkRow) => rankPrice(d, city);   // per 500 ml in Cape Town
  const dist = (p: Pub) => (at ? metres(at.lat, at.lng, p.latitude, p.longitude) : null);
  const near = pubs.filter((p) => { const m = dist(p); return m === null || m < 1600; });
  for (const fav of favourites) {
    let best: { pub: Pub; drink: DrinkRow } | null = null;
    for (const pub of near) {
      const d = pub.drinks.find((x) => x.name.toLowerCase().includes(fav.toLowerCase()) && x.available !== false);
      if (d && (!best || cost(d) < cost(best.drink))) best = { pub, drink: d };
    }
    if (best) return { ...best, metres: dist(best.pub), what: fav };
  }
  let best: { pub: Pub; drink: DrinkRow } | null = null;
  for (const pub of near) {
    const d = featured(pub);
    if (d && (!best || cost(d) < cost(best.drink))) best = { pub, drink: d };
  }
  return best ? { ...best, metres: dist(best.pub), what: "pint" } : null;
}

/** The app's distance on this card: metres up close, then miles */
export const milesText = (m: number) => (m < 160 ? `${Math.round(m)} m` : `${(m / 1609.34).toFixed(1)} mi`);
