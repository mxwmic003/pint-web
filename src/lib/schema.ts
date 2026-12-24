// schema.org data for AI agents and search engines (Enzula Design Standard §9.3). The Organization is in index.html.
// A pub page adds a BarOrPub (a LocalBusiness) only "where safe" (Michael, 24 Dec): pubs whose owner is on Pint
// Trader (on_pint_trader), so the details are the pub's own, not only open map data passed on in bulk. Name, address,
// area, position and the page's address only: no prices, ratings or opening hours (they change, and the page says them).
import { SITE_URL } from "../config";
import type { Pub } from "./pubs";

export function pubJsonLd(p: Pick<Pub, "id" | "name" | "address" | "area" | "latitude" | "longitude" | "on_pint_trader">): object | null {
  if (p.on_pint_trader !== true) return null;
  return {
    "@context": "https://schema.org",
    "@type": "BarOrPub",
    name: p.name,
    url: `${SITE_URL}#/prices/pub/${p.id}`,
    address: { "@type": "PostalAddress", ...(p.address ? { streetAddress: p.address } : {}), addressLocality: p.area },
    geo: { "@type": "GeoCoordinates", latitude: p.latitude, longitude: p.longitude },
  };
}

/** Put the data in the page's head while the screen shows (one per page; replaced on the next pub) */
export function showJsonLd(id: string, data: object | null): () => void {
  document.getElementById(id)?.remove();
  if (!data) return () => {};
  const el = document.createElement("script");
  el.type = "application/ld+json";
  el.id = id;
  el.textContent = JSON.stringify(data);
  document.head.appendChild(el);
  return () => el.remove();
}
