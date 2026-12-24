import { useState } from "react";
import { Link } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LIVE_SQL } from "../config";
import { useAuth } from "../lib/auth";
import { money, type City } from "../lib/city";
import { fetchCrownShown, fetchPopularPubs, fetchPubCrown, nearestPopular, setCrownShown } from "../lib/crown";
import { featured, fetchPubsById, livePrice } from "../lib/pubs";
import { Toggle } from "./Toggle";
import { Icon } from "./k/Icon";

// 46b screens (the app's PubCrownRow, CrownSetting and PopularNearYouSection, same wording). All hidden until
// LIVE_SQL.crown is on (46b run on live).

/** The pub page: "👑 Price Scout crown: Sam" (or "you"); nothing at all when nobody holds it */
export function PubCrown({ pubId }: { pubId: number }) {
  const crown = useQuery({ queryKey: ["pub_crown", pubId], queryFn: () => fetchPubCrown(pubId), enabled: LIVE_SQL.crown, retry: false });
  if (!LIVE_SQL.crown || !crown.data) return null;
  const c = crown.data;
  return (
    <section className="card stack-s" aria-label="Price Scout crown" data-testid="pub-crown">
      <p className="strong"><Icon name="crown" /> {c.is_me ? "Price Scout crown: you" : `Price Scout crown: ${c.name}`}</p>
      <p className="muted small">The top Price Scout here over the last 30 days, for keeping prices right. Recognition only.</p>
    </section>
  );
}

/** Me › Settings: "Show me with a pub crown" (signed in only) */
export function CrownSetting() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const uid = session?.user.id;
  const shown = useQuery({ queryKey: ["my_crown_shown", uid], queryFn: fetchCrownShown, enabled: LIVE_SQL.crown && !!uid, retry: false });
  const [problem, setProblem] = useState<string | null>(null);
  if (!LIVE_SQL.crown || !uid || shown.data === undefined) return null;

  async function change(value: boolean) {
    const before = shown.data;
    setProblem(null);
    queryClient.setQueryData(["my_crown_shown", uid], value);
    try {
      await setCrownShown(value);
      queryClient.invalidateQueries({ queryKey: ["pub_crown"] });
    } catch {
      queryClient.setQueryData(["my_crown_shown", uid], before);
      setProblem("Couldn't save that. Try again.");
    }
  }

  return (
    <section className="card stack-s" aria-label="Pub crown" data-testid="settings-crown">
      <Toggle label="Show me with a pub crown" checked={shown.data} onChange={change} />
      <p className="muted small">The top Price Scout at a pub over 30 days gets its crown, with your Price Scout name. Switch off to never be shown.</p>
      {problem && <p className="error small" role="alert">{problem}</p>}
    </section>
  );
}

/** Home and the For you panel, guests only: up to 3 pubs near you that the most people rated this month */
export function PopularNearYou({ city, at }: { city: City; at: { lat: number; lng: number } | null }) {
  const { session, ready } = useAuth();
  const on = LIVE_SQL.crown && ready && !session;   // wait for sign-in to load, so a signed-in person never asks
  const rows = useQuery({ queryKey: ["popular_pubs", city.id], queryFn: () => fetchPopularPubs(city), enabled: on, staleTime: 10 * 60_000, retry: false });
  const ids = (rows.data ?? []).map((r) => r.pub_id);
  const pubs = useQuery({ queryKey: ["pubs-by-id", ids], queryFn: () => fetchPubsById(ids), enabled: on && ids.length > 0, staleTime: 60_000 });
  if (!on) return null;
  const near = nearestPopular(rows.data ?? [], pubs.data ?? [], at);
  if (near.length === 0) return null;
  return (
    <section className="card" aria-labelledby="popular-title" data-testid="popular-near-you">
      <h2 id="popular-title">Popular near you</h2>
      <ul className="rows">
        {near.map(({ pub, people }) => {
          const pint = featured(pub);
          return (
            <li key={pub.id}>
              <Link to={`/prices/pub/${pub.id}`} className="row link-row" data-testid="popular-row">
                <span className="grow">
                  <span className="row-title block">{pub.name}</span>
                  <span className="muted small block one-line">
                    {`Rated by ${people} people this month`}{pint ? ` · ${pint.name} ${money(livePrice(pint), city)}` : ""}
                  </span>
                </span>
                <span className="muted" aria-hidden="true">›</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <p className="muted small">Pubs near you that the most people rated this month. Sign up and rate a few pints for picks to your own taste.</p>
    </section>
  );
}
