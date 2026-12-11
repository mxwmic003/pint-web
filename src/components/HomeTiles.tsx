import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import type { City } from "../lib/city";
import { fetchFriendsFeed } from "../lib/friends";
import { OUTSIDE_KEYS } from "../lib/filters";
import { useMatchInputs } from "../lib/pubHooks";
import { metres, type Pub } from "../lib/pubs";

/** Home's two small tiles (the app's HomeTiles): friends here now, and gardens near you, "Sun's out" while it is.
 *  Gardens count within 800 m of you (worked out in this browser; the location is never sent), or all loaded pubs. */
export function HomeTiles({ pubs, at, city }: { pubs: Pub[]; at: { lat: number; lng: number } | null; city: City }) {
  const { session } = useAuth();
  const inputs = useMatchInputs(pubs, city);
  const feed = useQuery({ queryKey: ["friends_feed", 50], queryFn: () => fetchFriendsFeed(50), enabled: !!session, refetchInterval: 60_000 });
  const here = useMemo(() => (session ? (feed.data ?? []).filter((f) => f.here_now) : []), [feed.data, session]);

  const gardens = pubs.filter((p) => (!at || metres(at.lat, at.lng, p.latitude, p.longitude) < 800)
    && OUTSIDE_KEYS.some((k) => inputs.features[p.id]?.[k]?.value === true)).length;
  const caption = here.length === 0 ? (session ? "none out right now" : "sign in to see") : `at ${mostCommon(here.map((f) => f.pub)) ?? "the pub"}`;

  return (
    <div className="k-tiles">
      <Tile id="home-friends-here" title="Friends here now" number={here.length} caption={caption} />
      <Tile id="home-gardens" title={inputs.sunIsOut ? "Sun's out" : "Beer gardens"} number={gardens} caption="gardens near you" />
    </div>
  );
}

function Tile({ id, title, number, caption }: { id: string; title: string; number: number; caption: string }) {
  return (
    <section className="card k-home-tile" data-testid={id} aria-label={`${title}: ${number}, ${caption}`}>
      <span className="muted small block" aria-hidden="true">{title}</span>
      <span className="k-home-tile-number mono" aria-hidden="true">{number}</span>
      <span className="small block" aria-hidden="true">{caption}</span>
    </section>
  );
}

/** The pub most of your friends are at */
export function mostCommon(names: string[]): string | null {
  const counts = new Map<string, number>();
  for (const n of names) counts.set(n, (counts.get(n) ?? 0) + 1);
  let best: string | null = null;
  for (const [n, c] of counts) if (best == null || c > counts.get(best)!) best = n;
  return best;
}
