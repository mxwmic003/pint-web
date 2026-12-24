import { Link, useParams } from "react-router";
import { useCity, priceWithSize } from "../lib/city";
import { CityPrice } from "../components/CityPrice";
import { metres } from "../lib/pubs";
import { useMyLocation } from "../lib/pubHooks";
import { useCheapestFor } from "../lib/barPrice";
import { PageHeader } from "../components/PageHeader";
import { SkeletonRows } from "../components/Skeleton";

// "Where to get <drink>" (#/market/where/:drink, 9 Dec, the same screen as the app): the cheapest confirmed prices for
// one drink in the city, with price, distance, when it was last confirmed and the Reliable label. Each row opens the
// pub page. Distances are worked out here from where the browser already knows you are; the location is never sent.
const ago = new Intl.RelativeTimeFormat("en-GB", { numeric: "auto" });
function confirmedWhen(iso: string | null): string {
  if (!iso) return "date unknown";
  const days = Math.round((Date.parse(iso) - Date.now()) / 86_400_000);
  return Math.abs(days) < 1 ? "today" : ago.format(days, "day");
}

export function WhereToGetPage() {
  const drink = decodeURIComponent(useParams().drink ?? "");
  const { city } = useCity();
  const me = useMyLocation();
  const rows = useCheapestFor(drink, city);
  const list = (rows.data ?? []).map((r) => ({ ...r, m: me.at ? metres(me.at.lat, me.at.lng, r.latitude, r.longitude) : null }));

  return (
    <div className="stack">
      <PageHeader title={`Where to get ${drink}`} back="/market" backLabel="Market" />
      <p className="muted small">The cheapest confirmed prices in {city.name}{me.at ? ", with how far each is from you (worked out in this browser, never sent)" : ""}.</p>
      {!me.at && <button type="button" className="secondary small" onClick={me.ask} disabled={me.asking}>{me.asking ? "Finding you…" : "📍 Show distances from me"}</button>}
      {rows.isPending ? <SkeletonRows rows={6} card={false} badge={false} label="Finding the cheapest pints…" />
        : rows.isError ? <p className="error">Couldn't load the prices. <button className="link" onClick={() => rows.refetch()}>Try again</button></p>
        : list.length === 0 ? <p className="muted" role="status">No confirmed prices for {drink} in {city.name} yet.</p>
        : (
          <ul className="k-rows" aria-label={`Where to get ${drink}`}>
            {list.map((r) => (
              <li key={r.pub_id}>
                <Link to={`/prices/pub/${r.pub_id}`} className="k-price-row k-where-row" data-testid="where-row"
                  aria-label={`${r.pub_name}, ${priceWithSize(r.price, r.serving_ml, city)}${r.m != null ? `, ${Math.round(r.m)} m away` : ""}, confirmed ${confirmedWhen(r.checked_at)}, Reliable`}>
                  <span className="k-drink">{r.pub_name}<span className="k-sub">{[r.area, `confirmed ${confirmedWhen(r.checked_at)}`].filter(Boolean).join(" · ")}</span></span>
                  <span><CityPrice price={r.price} ml={r.serving_ml} city={city} className="" /></span>
                  <span className="k-where-right">{r.m != null && <span>{r.m < 1000 ? `${Math.round(r.m)} m` : `${(r.m / 1000).toFixed(1)} km`}</span>}
                    <span className="k-reliable">Reliable</span></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
    </div>
  );
}
