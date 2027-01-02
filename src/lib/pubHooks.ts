import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchFeatureList, fetchFeatureStates, fetchRatingPins, type Pub } from "./pubs";
import { fetchWeather, sunReason } from "./sun";
import type { City } from "./city";
import type { MatchInputs } from "./filters";
import { byPub, fetchScreenings } from "./matchday";
import { LIVE_SQL } from "../config";
import { useCity } from "./city";
import { fetchStartCash, STARTING_CREDITS } from "./sim";
import { useAuth } from "./auth";
import { useFilters } from "./filters";
import { fetchPubsNearLine, parseLineKey } from "./lines";

/** Games pubs are showing in the next 36 hours (30a), by pub; refreshed every few minutes */
export function useScreenings() {
  const { city } = useCity();
  const q = useQuery({ queryKey: ["screenings", city.id], queryFn: () => fetchScreenings(city), enabled: LIVE_SQL.matchDay, staleTime: 2 * 60_000, refetchInterval: 5 * 60_000 });
  return useMemo(() => byPub(q.data ?? []), [q.data]);
}

/** The 30 features, loaded once */
export const useFeatureList = () => useQuery({ queryKey: ["feature_list"], queryFn: fetchFeatureList, staleTime: 3600_000 });

/** Features, rating pins and "Sun's out" for a set of pubs: everything the filters need */
export function useMatchInputs(pubs: Pub[], city: City): MatchInputs & { sunReason: string | null; loading: boolean } {
  const ids = useMemo(() => pubs.map((p) => p.id).sort((a, b) => a - b), [pubs]);
  const key = ids.join(",");
  const features = useQuery({ queryKey: ["features", key], queryFn: () => fetchFeatureStates(ids), enabled: ids.length > 0, staleTime: 5 * 60_000 });
  const pins = useQuery({ queryKey: ["rating_pins", key], queryFn: () => fetchRatingPins(ids), enabled: ids.length > 0, staleTime: 5 * 60_000 });
  const weather = useQuery({ queryKey: ["weather", city.id], queryFn: () => fetchWeather(city), staleTime: 10 * 60_000 });
  const reason = sunReason(city, weather.data ?? null);
  const games = useScreenings();
  const matchOn = useMemo(() => new Set([...games].filter(([, g]) => g.some((s) => s.on_now)).map(([id]) => id)), [games]);
  // "Near a station on the ___ line" (51a): the pubs about a 5-minute walk from any of its stations
  const lineKey = useFilters().selected.map(parseLineKey).find(Boolean) ?? null;
  const near = useQuery({ queryKey: ["pubs_near_line", lineKey?.id], queryFn: () => fetchPubsNearLine(lineKey!.id), enabled: LIVE_SQL.lines && !!lineKey, staleTime: 3600_000 });
  const nearLine = useMemo(() => new Set((near.data ?? []).map((r) => r.pub_id)), [near.data]);
  return {
    features: features.data ?? {}, pins: pins.data ?? {}, sunIsOut: reason == null, sunReason: reason, city, matchOn, nearLine,
    loading: features.isPending || pins.isPending,
  };
}

/** Where you are, only after you tap "Near me": the browser asks first, and the location never leaves this device */
const saved: { at: { lat: number; lng: number } | null } = { at: null };
export function useMyLocation() {
  const [at, setAt] = useState(saved.at);
  const [problem, setProblem] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  useEffect(() => { setAt(saved.at); }, []);
  function ask() {
    if (!("geolocation" in navigator)) { setProblem("This browser can't share your location."); return; }
    setAsking(true);
    navigator.geolocation.getCurrentPosition(
      (p) => { saved.at = { lat: p.coords.latitude, lng: p.coords.longitude }; setAt(saved.at); setProblem(null); setAsking(false); },
      () => { setProblem("Location is off for this site. You can still browse and search."); setAsking(false); },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 5 * 60_000 },
    );
  }
  return { at, ask, asking, problem };
}

/** "100 Pint Credits" in London, "1000" in Cape Town (42b), from the server */
export function useStartCash(): number {
  const { city } = useCity();
  const { session } = useAuth();
  const q = useQuery({ queryKey: ["start_cash", city.id, session?.user.id ?? "guest"], queryFn: () => fetchStartCash(city), staleTime: 60 * 60_000 });
  return q.data ?? STARTING_CREDITS;
}
