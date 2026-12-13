import { Link } from "react-router";
import { useQuery } from "@tanstack/react-query";
import { LONDON, useCity } from "../lib/city";
import { fetchPintStats } from "../lib/market";

/** "New in Cape Town" (PARITY gap 11, Michael 13 Dec; the app's banner, test id new-city-banner): on Home and Explore's
 *  list outside London, while the city hasn't enough priced pubs for its stats (pint_stats(p_city).unlocked is false:
 *  fewer than stats_min_priced, 20 in Cape Town). Tapping it opens Report a price's pub picker. London never shows it. */
export function NewCityBanner() {
  const { city } = useCity();
  const london = city.id === LONDON;
  const stats = useQuery({ queryKey: ["pint_stats", city.id], queryFn: () => fetchPintStats(city), staleTime: 5 * 60_000, enabled: !london });
  if (london || stats.data?.unlocked !== false) return null;
  return (
    <Link to="/prices/report" className="card new-city-banner link-row" data-testid="new-city-banner">
      <span className="grow">
        <strong className="block">New in {city.name}: prices are still coming in.</strong>
        <span className="small">Report one and earn double points.</span>
      </span>
      <span className="k-bounty-badge" aria-hidden="true">×2</span>
    </Link>
  );
}
