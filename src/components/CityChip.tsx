import { useEffect } from "react";
import { inCity, useCity } from "../lib/city";

// "London ▾" at the top of Home, Explore and Market (the app's CityChip): the city you're browsing. Only live cities
// are listed (cities() returns only those), so it's London until Cape Town is switched on.
export function CityChip({ light = false }: { light?: boolean }) {
  const { city, cities, choose } = useCity();
  return (
    <label className={`city-chip ${light ? "on-hero" : ""}`} data-testid="city-chip">
      <span>{city.name} ▾</span>
      <select aria-label="City" value={city.id} onChange={(e) => choose(e.target.value)}>
        {cities.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </label>
  );
}

/** First visit: if this site may already see where you are, pick the city you're in. Never asks, never sends. */
export function useGuessCity() {
  const { cities, choose } = useCity();
  useEffect(() => {
    let stored: string | null = null;
    try { stored = localStorage.getItem("city"); } catch { /* fine */ }
    if (stored || !navigator.permissions || !("geolocation" in navigator)) return;
    navigator.permissions.query({ name: "geolocation" }).then((p) => {
      if (p.state !== "granted") return;
      navigator.geolocation.getCurrentPosition((pos) => {
        const here = cities.find((c) => inCity(c, pos.coords.latitude, pos.coords.longitude));
        if (here) choose(here.id);
      }, () => {}, { timeout: 5000, maximumAge: 10 * 60_000 });
    }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cities.length]);
}
