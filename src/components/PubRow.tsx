import { Link } from "react-router";
import { distanceText, featured, isDeal, livePrice, metres, type Pub } from "../lib/pubs";
import { money, type City } from "../lib/city";
import type { Match } from "../lib/filters";

/** One row in the Prices list (the app's PubRow): pint glass, name, featured pint, distance, price, DEAL */
export function PubRow({ pub, city, at, match }: { pub: Pub; city: City; at: { lat: number; lng: number } | null; match?: Match }) {
  const pint = featured(pub);
  return (
    <li>
      <Link to={`/prices/pub/${pub.id}`} className="row link-row" aria-label={`${pub.name}${pint ? `, ${pint.name} ${money(livePrice(pint), city)}` : ", no price yet"}`}>
        <span className={`pint-badge${pint ? "" : " empty"}`} aria-hidden="true">🍺</span>
        <span className="grow">
          <span className="row-title block">{pub.name}</span>
          <span className="muted small block one-line">{pint ? `${pint.name} · ${pub.address ?? pub.area}` : pub.area}</span>
          {at && <span className="muted tiny block">{distanceText(metres(at.lat, at.lng, pub.latitude, pub.longitude))}</span>}
          {match && match !== "no" && (
            <span className={`match tiny ${match === "unconfirmed" ? "dashed" : "good"}`}>
              {match === "unconfirmed" ? "? Unconfirmed match" : "✓ Confirmed match"}
            </span>
          )}
        </span>
        {pint ? (
          <span className="row-right">
            <span className="number">{money(livePrice(pint), city)}</span>
            {isDeal(pint) && <span className="deal-tag">DEAL</span>}
          </span>
        ) : <span className="muted small">No price yet</span>}
      </Link>
    </li>
  );
}
