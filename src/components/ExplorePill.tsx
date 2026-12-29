import { Link, Navigate, useNavigate } from "react-router";
import { LIVE_SQL } from "../config";
import { useStored } from "../lib/stored";
import { Icon } from "./k/Icon";
import { useGlide } from "../lib/glide";

// Explore is the pub list and the Map in one tab, with a List / Map switch remembered on this device (the app's
// ExploreView, 2 Dec). The list lives at #/prices and the map at #/map, so old links keep working.
export const EXPLORE_SHOWS_MAP = "exploreShowsMap";

/** Explore's header row: "Plan a crawl" as a chip under the title (10 Dec, Michael) */
export function ExploreBar() {
  if (!LIVE_SQL.crawls) return null;
  return (
    <div className="explore-bar">
      <Link className="explore-chip" to="/crawl/plan"><Icon name="cheers" />Plan a crawl</Link>
    </div>
  );
}

/** The floating List | Map switch, bottom-centre just above the tab bar (10 Dec, Michael). On the map it sits in its
 *  own strip under the map, so it never covers a pin, a button or the map's credit. */
export function ExploreSwitch({ showing, forYou }: { showing: "list" | "map";
  /** The new navigation only (PARITY GAP 16): a "For you ⌃" button that opens Home's cards over the map; "Map" closes it */
  forYou?: { open: boolean; setOpen: (open: boolean) => void } }) {
  const navigate = useNavigate();
  const [, setShowsMap] = useStored(EXPLORE_SHOWS_MAP, false);
  const go = (map: boolean) => { setShowsMap(map); navigate(map ? "/map" : "/prices"); };
  const panel = !!forYou?.open;
  const glide = useGlide<HTMLDivElement>("explore-switch");   // List | Map | For you: the pill glides, across pages too
  return (
    <div ref={glide} className="explore-switch glide" role="group" aria-label="Show the pubs as">
      {(["list", "map"] as const).map((v) => (
        <button key={v} type="button" aria-pressed={showing === v && !panel} data-testid={showing === v ? `explore-${v}` : "explore-toggle"}
          onClick={() => { if (showing !== v) go(v === "map"); else if (panel) forYou!.setOpen(false); }}>
          {v === "list" ? <><Icon name="list" />List</> : <><Icon name="map" />Map</>}
        </button>
      ))}
      {forYou && (
        <button type="button" className="nav-foryou-toggle" aria-expanded={panel} aria-controls="nav-foryou" data-testid="nav-foryou-toggle"
          onClick={() => forYou.setOpen(!panel)}>
          For you <span aria-hidden="true">{panel ? "⌄" : "⌃"}</span>
        </button>
      )}
    </div>
  );
}

/** The Explore tab: opens the list or the map, whichever was showing last time */
export function ExploreStart() {
  const [showsMap] = useStored(EXPLORE_SHOWS_MAP, false);
  return <Navigate to={showsMap ? "/map" : "/prices"} replace />;
}
