import { Navigate, useNavigate } from "react-router";
import { useStored } from "../lib/stored";

// Explore is the pub list and the Map in one tab, with a List / Map switch remembered on this device (the app's
// ExploreView, 2 Dec). The list lives at #/prices and the map at #/map, so old links keep working.
export const EXPLORE_SHOWS_MAP = "exploreShowsMap";

export function ExplorePill({ showing }: { showing: "list" | "map" }) {
  const navigate = useNavigate();
  const [, setShowsMap] = useStored(EXPLORE_SHOWS_MAP, false);
  const toMap = showing === "list";
  return (
    <button type="button" className="explore-pill" data-testid="explore-toggle"
      onClick={() => { setShowsMap(toMap); navigate(toMap ? "/map" : "/prices"); }}>
      {toMap ? "🗺 Map" : "☰ List"}
    </button>
  );
}

/** The Explore tab: opens the list or the map, whichever was showing last time */
export function ExploreStart() {
  const [showsMap] = useStored(EXPLORE_SHOWS_MAP, false);
  return <Navigate to={showsMap ? "/map" : "/prices"} replace />;
}
