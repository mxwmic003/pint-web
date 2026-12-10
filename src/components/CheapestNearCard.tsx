import { Link } from "react-router";
import { money, type City } from "../lib/city";
import { cheapestNear, milesText } from "../lib/cheapestNear";
import { loadPreferences } from "../lib/preferences";
import { confidenceLevel, isDeal, livePrice, type Pub } from "../lib/pubs";

/** Home: "Cheapest Guinness near you" (the app's CheapestNearCard), a stand-alone card in Stout's ruby tint */
export function CheapestNearCard({ pubs, at, city }: { pubs: Pub[]; at: { lat: number; lng: number } | null; city: City }) {
  const pick = cheapestNear(pubs, at, loadPreferences().drinks);
  if (!pick) return null;
  const price = money(livePrice(pick.drink), city);
  return (
    <Link to={`/prices/pub/${pick.pub.id}`} className="card k-tint-ruby k-cheapest" data-testid="home-cheapest">
      <span className="muted small strong block">Cheapest {pick.what} near you</span>
      <span className="row-between k-cheapest-main">
        <span className="strong">{pick.pub.name}{pick.metres !== null ? ` · ${milesText(pick.metres)}` : ""}</span>
        <span className="number k-cheapest-price">{price}</span>
      </span>
      <span className="small strong good">{(isDeal(pick.drink) ? "Deal on · " : "") + confidenceLevel(pick.drink)}</span>
    </Link>
  );
}
