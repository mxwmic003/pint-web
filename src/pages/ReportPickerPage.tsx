import { useDeferredValue, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PageHeader } from "../components/PageHeader";
import { CityPrice } from "../components/CityPrice";
import { useCity } from "../lib/city";
import { distanceText, featured, fetchPubsIn, livePrice, metres, NO_PRICE_YET, searchPubs, type Pub } from "../lib/pubs";
import { useMyLocation } from "../lib/pubHooks";
import { SkeletonRows } from "../components/Skeleton";
import { PubLink } from "../components/PubLink";

/** Report a price: pick the pub (PARITY gap 11, the app's picker from the "New in <city>" banner). Search "Find a pub";
 *  unpriced pubs first, then nearest (to you, or the city's centre); a row opens that pub's report form. */
export function ReportPickerPage() {
  const { city } = useCity();
  const me = useMyLocation();
  const [search, setSearch] = useState("");
  const query = useDeferredValue(search.trim());
  const searching = query.length >= 2;

  const centre = me.at ?? { lat: city.centre_lat, lng: city.centre_lng };
  const box = { minLat: centre.lat - 0.02, maxLat: centre.lat + 0.02, minLng: centre.lng - 0.03, maxLng: centre.lng + 0.03 };
  const loaded = useQuery({ queryKey: ["pubs-in", box], queryFn: () => fetchPubsIn(box), enabled: !searching });
  const found = useQuery({ queryKey: ["pub-search", city.id, query], queryFn: () => searchPubs(query, city), enabled: searching });

  const pubs = useMemo(() => {
    const dist = (p: Pub) => metres(centre.lat, centre.lng, p.latitude, p.longitude);
    return [...((searching ? found.data : loaded.data) ?? [])]
      .sort((a, b) => Number(!!featured(a)) - Number(!!featured(b)) || dist(a) - dist(b))
      .slice(0, 50);
  }, [searching, found.data, loaded.data, centre.lat, centre.lng]);
  const pending = searching ? found.isPending : loaded.isPending;

  return (
    <div className="stack">
      <PageHeader title="Report a price" back="/prices" backLabel="Explore" />
      <input type="search" className="search" placeholder="Find a pub" aria-label="Find a pub" value={search}
        onChange={(e) => setSearch(e.target.value)} />
      <section className="card" aria-label="Pubs">
        {pending ? <SkeletonRows rows={5} card={false} label="Loading pubs…" />
          : pubs.length === 0 ? <p className="muted">{searching ? `No pubs called "${query}" in ${city.name}.` : `No pubs near here in ${city.name}.`}</p>
          : (
            <ul className="rows" data-testid="report-picker">
              {pubs.map((p) => {
                const pint = featured(p);
                return (
                  <li key={p.id}>
                    <PubLink pubId={p.id} to={`/prices/pub/${p.id}?report=1`} className="row link-row">
                      <span className="grow">
                        <span className="row-title block">{p.name}</span>
                        {pint ? <span className="muted small block">{pint.name}</span>
                          : <span className="small block strong accent" data-testid="no-price-yet">{NO_PRICE_YET}</span>}
                        <span className="muted tiny block">{distanceText(metres(centre.lat, centre.lng, p.latitude, p.longitude))}</span>
                      </span>
                      {pint && <span className="row-right"><CityPrice price={livePrice(pint)} ml={pint.serving_ml} city={city} /></span>}
                    </PubLink>
                  </li>
                );
              })}
            </ul>
          )}
      </section>
    </div>
  );
}
