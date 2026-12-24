import { distanceText, featured, isDeal, livePrice, metres, NO_PRICE_YET, type Pub } from "../lib/pubs";
import { money, type City } from "../lib/city";
import { CityPrice } from "./CityPrice";
import type { Match } from "../lib/filters";
import { listLine, sportIcon, isOn } from "../lib/matchday";
import { useScreenings } from "../lib/pubHooks";
import { Icon, PintGlass } from "./k/Icon";
import { PubLink } from "./PubLink";

/** One row in the Prices list (the app's PubRow): pint glass, name, featured pint, distance, price, DEAL */
export function PubRow({ pub, city, at, match }: { pub: Pub; city: City; at: { lat: number; lng: number } | null; match?: Match }) {
  const pint = featured(pub);
  const game = useScreenings().get(pub.id)?.[0];
  return (
    <li>
      <Link to={`/prices/pub/${pub.id}`} className="row link-row" aria-label={`${pub.name}${pint ? `, ${pint.name} ${money(livePrice(pint), city)}` : `, ${NO_PRICE_YET}`}`}>
        <span className={`pint-badge${pint ? "" : " empty"}`} aria-hidden="true"><PintGlass size={22} /></span>
      <PubLink pubId={pub.id} className="row link-row" aria-label={`${pub.name}${pint ? `, ${pint.name} ${money(livePrice(pint), city)}` : `, ${NO_PRICE_YET}`}`}>
        <span className={`pint-badge${pint ? "" : " empty"}`} aria-hidden="true">🍺</span>
        <span className="grow">
          <span className="row-title block">{pub.name}</span>
          <span className="muted small block one-line">{pint ? `${pint.name} · ${pub.address ?? pub.area}` : pub.area}</span>
          {game && <span className={`tiny block strong ${isOn(game) ? "good" : "muted"}`} data-testid="match-line"><Icon name={sportIcon(game.sport)} /> {listLine(game, city.time_zone)}</span>}
          {at && <span className="muted tiny block">{distanceText(metres(at.lat, at.lng, pub.latitude, pub.longitude))}</span>}
          {match && match !== "no" && (
            <span className={`match tiny ${match === "unconfirmed" ? "dashed" : "good"}`}>
              {match === "unconfirmed" ? "? Unconfirmed match" : "✓ Confirmed match"}
            </span>
          )}
        </span>
        {pint ? (
          <span className="row-right">
            <CityPrice price={livePrice(pint)} ml={pint.serving_ml} city={city} />
            {isDeal(pint) && <span className="deal-tag">DEAL</span>}
          </span>
        ) : <span className="muted small no-price-yet" data-testid="no-price-yet">{NO_PRICE_YET}</span>}
      </PubLink>
    </li>
  );
}
