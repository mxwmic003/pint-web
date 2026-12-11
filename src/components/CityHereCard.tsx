import { useEffect, useState } from "react";
import { useCity, type City } from "../lib/city";
import { answerCityOffer, cityToOffer } from "../lib/cityTrip";

/** Home: "You're in Cape Town. Switch to Cape Town?" (the app's card, 42a). Uses where you are only if this browser
 *  already shares it (`at`, or a location permission given before); it never asks and never sends it. */
export function CityHereCard({ at }: { at: { lat: number; lng: number } | null }) {
  const { city, cities, choose } = useCity();
  const [spot, setSpot] = useState(at);
  const [offer, setOffer] = useState<City | null>(null);

  useEffect(() => {
    if (at) { setSpot(at); return; }
    if (!navigator.permissions || !("geolocation" in navigator)) return;
    let live = true;
    navigator.permissions.query({ name: "geolocation" }).then((p) => {
      if (p.state !== "granted") return;
      navigator.geolocation.getCurrentPosition((pos) => { if (live) setSpot({ lat: pos.coords.latitude, lng: pos.coords.longitude }); },
        () => {}, { timeout: 8000, maximumAge: 0 });   // fresh: a cached spot could be from the last city
    }).catch(() => {});
    return () => { live = false; };
  }, [at]);

  useEffect(() => {
    setOffer(spot && cities.length > 1 ? cityToOffer(cities, city, spot.lat, spot.lng) : null);
  }, [spot, cities, city]);

  if (!offer) return null;
  const answer = (switchTo: boolean) => { answerCityOffer(offer); if (switchTo) choose(offer.id); setOffer(null); };
  return (
    <section className="card k-city-here" role="region" aria-label={`You're in ${offer.name}`} data-testid="city-here">
      <p className="strong">You're in {offer.name}. Switch to {offer.name}?</p>
      <div className="row">
        <button type="button" className="primary small" onClick={() => answer(true)}>Switch</button>
        <button type="button" className="secondary small" onClick={() => answer(false)}>Not now</button>
      </div>
    </section>
  );
}
