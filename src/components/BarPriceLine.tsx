import { Link } from "react-router";
import type { City } from "../lib/city";
import { barLine, barPick, useCheapestFor } from "../lib/barPrice";

/** Under each Market drink: "At the bar from £4.95 · The Lamplighter ›", the cheapest confirmed price near you (worked
 *  out in this browser; the location is never sent), else the city's cheapest. Opens "Where to get <drink>". */
export function BarPriceLine({ drink, city, at }: { drink: string; city: City; at: { lat: number; lng: number } | null }) {
  const rows = useCheapestFor(drink, city);
  const pick = barPick(rows.data ?? [], at);
  if (rows.isPending && rows.fetchStatus !== "idle") return <span className="k-bar-line k-bar-wait" aria-hidden="true" />;   // keeps its place while loading
  if (!pick) return null;
  return (
    <Link to={`/market/where/${encodeURIComponent(drink)}`} className="k-bar-line" data-testid="bar-line">
      {barLine(pick, city)} <span aria-hidden="true">›</span>
    </Link>
  );
}
