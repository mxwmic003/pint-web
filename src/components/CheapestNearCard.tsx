import { Link } from "react-router";
import type { City } from "../lib/city";
import { CityPrice } from "./CityPrice";
import { cheapestNear, milesText } from "../lib/cheapestNear";
import { loadPreferences } from "../lib/preferences";
import { confidenceLevel, isDeal, livePrice, type Pub } from "../lib/pubs";

/** Home: "Cheapest Guinness near you" (the app's CheapestNearCard), a stand-alone card in Stout's ruby tint */
export function CheapestNearCard({ pubs, at, city }: { pubs: Pub[]; at: { lat: number; lng: number } | null; city: City }) {
  const pick = cheapestNear(pubs, at, loadPreferences().drinks, city);
  if (!pick) return null;
  return (
    <Link to={`/prices/pub/${pick.pub.id}`} className="card k-tint-ruby k-cheapest" data-testid="home-cheapest">
      <span className="muted small strong block">Cheapest {pick.what} near you</span>
      <span className="row-between k-cheapest-main">
        <span className="strong">{pick.pub.name}{pick.metres !== null ? ` · ${milesText(pick.metres)}` : ""}</span>
        <span className="k-cheapest-right"><CityPrice price={livePrice(pick.drink)} ml={pick.drink.serving_ml} city={city} className="number k-cheapest-price" /></span>
      </span>
      <span className="small strong good">{(isDeal(pick.drink) ? "Deal on · " : "") + confidenceLevel(pick.drink)}</span>
    </Link>
  );
}
