import { Link, Navigate, useNavigate } from "react-router";
import { LIVE_SQL } from "../config";
import { useStored } from "../lib/stored";

// Explore is the pub list and the Map in one tab, with a List / Map switch remembered on this device (the app's
// ExploreView, 2 Dec). The list lives at #/prices and the map at #/map, so old links keep working.
export const EXPLORE_SHOWS_MAP = "exploreShowsMap";

/** Explore's header row: "Plan a crawl" as a chip under the title (10 Dec, Michael) */
export function ExploreBar() {
  if (!LIVE_SQL.crawls) return null;
  return (
    <div className="explore-bar">
      <Link className="explore-chip" to="/crawl/plan">🍻 Plan a crawl</Link>
    </div>
  );
}

/** The floating List | Map switch, bottom-centre just above the tab bar (10 Dec, Michael). On the map it sits in its
 *  own strip under the map, so it never covers a pin, a button or the map's credit. */
export function ExploreSwitch({ showing }: { showing: "list" | "map" }) {
  const navigate = useNavigate();
  const [, setShowsMap] = useStored(EXPLORE_SHOWS_MAP, false);
  const go = (map: boolean) => { setShowsMap(map); navigate(map ? "/map" : "/prices"); };
  return (
    <div className="explore-switch" role="group" aria-label="Show the pubs as">
      {(["list", "map"] as const).map((v) => (
        <button key={v} type="button" aria-pressed={showing === v} data-testid={showing === v ? `explore-${v}` : "explore-toggle"}
          onClick={() => showing !== v && go(v === "map")}>
          {v === "list" ? "☰ List" : "🗺 Map"}
        </button>
      ))}
    </div>
  );
}

/** The Explore tab: opens the list or the map, whichever was showing last time */
export function ExploreStart() {
  const [showsMap] = useStored(EXPLORE_SHOWS_MAP, false);
  return <Navigate to={showsMap ? "/map" : "/prices"} replace />;
}
