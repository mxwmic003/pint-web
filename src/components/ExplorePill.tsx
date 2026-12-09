import { Link, Navigate, useNavigate } from "react-router";
import { LIVE_SQL } from "../config";
import { useStored } from "../lib/stored";

// Explore is the pub list and the Map in one tab, with a List / Map switch remembered on this device (the app's
// ExploreView, 2 Dec). The list lives at #/prices and the map at #/map, so old links keep working.
export const EXPLORE_SHOWS_MAP = "exploreShowsMap";

/** Explore's header row (9 Dec, Michael): the List / Map switch and "Plan a crawl" side by side, in the page instead of
 *  floating over it (on the map they sit across the top; the map's own buttons are one column on the right) */
export function ExploreBar({ showing }: { showing: "list" | "map" }) {
  const navigate = useNavigate();
  const [, setShowsMap] = useStored(EXPLORE_SHOWS_MAP, false);
  const toMap = showing === "list";
  return (
    <div className="explore-bar">
      <button type="button" className="explore-chip explore-toggle" data-testid="explore-toggle"
        onClick={() => { setShowsMap(toMap); navigate(toMap ? "/map" : "/prices"); }}>
        {toMap ? "🗺 Map" : "☰ List"}
      </button>
      {LIVE_SQL.crawls && <Link className="explore-chip" to="/crawl/plan">🍻 Plan a crawl</Link>}
    </div>
  );
}

/** The Explore tab: opens the list or the map, whichever was showing last time */
export function ExploreStart() {
  const [showsMap] = useStored(EXPLORE_SHOWS_MAP, false);
  return <Navigate to={showsMap ? "/map" : "/prices"} replace />;
}
