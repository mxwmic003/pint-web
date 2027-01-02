import { NewCityBanner } from "../components/NewCityBanner";
import { CompleteSetup } from "../components/Tour";
import { Fragment, useMemo, useState } from "react";
import { ScoutWeekHomeCard } from "../components/ScoutWeek";
import { LIVE_SQL } from "../config";
import { Link, useNavigate } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { APP_ORDER, homeOrder, useExperience } from "../lib/aiCore";
import { BringForwardChips } from "../components/AiCore";
import { useAuth } from "../lib/auth";
import { useCity } from "../lib/city";
import { fetchPubsIn, metres, type Pub } from "../lib/pubs";
import { useMyLocation } from "../lib/pubHooks";
import { fetchHereRadius, fetchRecentVisits, HERE_METRES, ratingsHere } from "../lib/ratings";
import { serverMessage } from "../lib/sim";
import { Card, PageHeader } from "../components/PageHeader";
import { CityChip } from "../components/CityChip";
import { ForYou } from "../components/ForYou";
import { CheapestNearCard } from "../components/CheapestNearCard";
import { PintsHere } from "../components/PintsHere";
import { HomePortfolioCard } from "../components/HomePortfolioCard";
import { HomeTiles } from "../components/HomeTiles";
import { CityHereCard } from "../components/CityHereCard";
import { FlapText, REPLAY_MS } from "../components/k/FlapText";
import { Pint } from "../components/k/PourLoader";
import { IndexCard } from "./PricesPage";
import { useFriendsMe } from "./FriendsPage";
import { ComingNextCard, YourLocals } from "../components/Unlocks";
import { useUnlocks } from "../lib/unlocks";
import { PopularNearYou } from "../components/Crown";
import { PubLink } from "../components/PubLink";

// Home (2 Dec, the app's HomeView): prices near you, the best deal, the pub you're at with "I'm here", "Check in" and
// "Rate" one tap away, Best rated and Pint Stats. Where you are is worked out in the browser and never sent.
export function HomePage() {
  return (
    <div className="stack">
      <PageHeader title="Pint Trader" action={<CityChip />}
        display={<span className="k-brand"><Pint size={26} once outline="#fff" repeatMs={REPLAY_MS} /><FlapText text="Pint Trader" size="sm" repeatMs={REPLAY_MS} /></span>} />
      <ForYouCards />
    </div>
  );
}

/** Home's cards ("For you" and around it). The new navigation (NAV_PROTO.md) shows them in a sheet over the map */
export function ForYouCards() {
  const { city } = useCity();
  const me = useMyLocation();
  const centre = me.at ?? { lat: city.centre_lat, lng: city.centre_lng };
  const box = { minLat: centre.lat - 0.02, maxLat: centre.lat + 0.02, minLng: centre.lng - 0.03, maxLng: centre.lng + 0.03 };
  const loaded = useQuery({ queryKey: ["pubs-in", box], queryFn: () => fetchPubsIn(box), refetchInterval: 60_000 });
  const radius = useQuery({ queryKey: ["im_here_radius_m"], queryFn: fetchHereRadius, staleTime: 10 * 60_000 });

  const nearby = useMemo(() => {
    const pubs = loaded.data ?? [];
    return me.at ? pubs.filter((p) => metres(me.at!.lat, me.at!.lng, p.latitude, p.longitude) < 2000) : pubs;
  }, [loaded.data, me.at]);

  // The closest pub we know about (worked out here; the location is never sent)
  const nearest = useMemo(() => {
    if (!me.at) return null;
    let best: { pub: Pub; metres: number } | null = null;
    for (const p of loaded.data ?? []) {
      const m = metres(me.at.lat, me.at.lng, p.latitude, p.longitude);
      if (!best || m < best.metres) best = { pub: p, metres: m };
    }
    return best;
  }, [loaded.data, me.at]);
  const r = radius.data ?? HERE_METRES;
  const unlocks = useUnlocks();   // progression (46a): which parts are ready
  const plan = useExperience();   // AI core (47d): the experience plan (the default before it is live)

  // One node per card the experience plan can move (47d, experience_lists().card_order); none is ever hidden by the plan
  const cards: Record<string, React.ReactNode> = {
    scout_week: LIVE_SQL.scoutWeek ? <ScoutWeekHomeCard /> : null,
    near_you: nearest ? (
      <section aria-label={nearest.metres <= r ? "You're near" : "Nearest pub"}>
        <NearYouCard pub={nearest.pub} metres={nearest.metres} radius={r} />
      </section>
    ) : (
      <Card>
        <button type="button" className="secondary" onClick={me.ask} disabled={me.asking}>
          {me.asking ? "Finding you…" : "📍 Find the pub I'm at"}
        </button>
        <p className="muted small">{me.problem ?? (me.at && loaded.isSuccess ? "No pubs near you on Pint Trader yet." : "Your location stays in this browser: it's only used to find the nearest pub.")}</p>
      </Card>
    ),
    // the tiles and the practice portfolio stay with the cheapest pint (as on the app)
    cheapest_near: <><CheapestNearCard pubs={nearby} at={me.at} city={city} /><HomeTiles pubs={nearby} at={me.at} city={city} /><HomePortfolioCard /></>,
    coming_next: <ComingNextCard />,
    for_you: unlocks.isOn("pints_you_like") ? <ForYou pubs={nearby} at={me.at} city={city} /> : null,
    popular_near_you: <PopularNearYou city={city} at={me.at} />,   // guests: the most-rated pubs near you (46b)
    your_locals: <YourLocals />,
    rate_where_youve_been: <RateWhereYouveBeen />,
    best_rated: (
      <Card>
        <Link className="link-row row-between" to="/prices/best"><span className="strong">⭐ Best rated</span><span className="muted">›</span></Link>
        <p className="muted small">The best pints and pubs near you, rated by people who've been.</p>
      </Card>
    ),
    pint_stats: (
      <Link to="/market/stats" className="banner">
        <span className="grow"><strong>Pint Stats</strong><span className="muted small block">Prices, areas and trading, to share</span></span>
        <span className="muted" aria-hidden="true">›</span>
      </Link>
    ),
  };
  const order = homeOrder(plan);   // null: the site's own order (the default plan, guests, and before 47d is live)

  // The app's order (KHome, 11 Dec): the pub you're near, the cheapest pint, the tiles, the portfolio, picks, rate where
  // you've been, Best rated and Pint Stats, then the Pint Index near you. A plan only reorders these (AI core, 47d).
  return (
    <div className="stack home-cards" data-density={plan.density}>
      <CityHereCard at={me.at} />
      <NewCityBanner />
      <BringForwardChips />
      {!order && cards.scout_week}
      <h2 className="k-home-for-you">For you</h2>
      <CompleteSetup />
      {(order ?? APP_ORDER.filter((k) => k !== "scout_week")).map((k) => <Fragment key={k}>{cards[k]}</Fragment>)}
      <IndexCard pubs={nearby} nearMe={!!me.at} />
    </div>
  );
}

/** The pub you're at (or the nearest one): "I'm here", "Check in" and "Rate" one tap away (the app's NearYouCard) */
function NearYouCard({ pub, metres: m, radius }: { pub: Pub; metres: number; radius: number }) {
  const { session } = useAuth();
  const friends = useFriendsMe();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [message, setMessage] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const isHere = m <= radius;

  // The same as the pub page's "I'm here": the browser checked the distance; only "I'm at this pub" is sent
  async function imHere() {
    if (!session) { setMessage('Sign up (Me) to use "I\'m here".'); return; }
    setChecking(true);
    setMessage(null);
    try {
      qc.setQueryData(["ratings_status", pub.id, session.user.id], await ratingsHere(pub.id));
      qc.invalidateQueries({ queryKey: ["my_recent_visits"] });
      navigate(`/prices/pub/${pub.id}?rate=1`); // two taps (2 Dec): I'm here, then the pub's drinks pop up to rate
    } catch (e) {
      setMessage(serverMessage(e));
    } finally { setChecking(false); }
  }

  return (
    <section className="card k-hero" data-testid="home-near-pub">
      <PubLink pubId={pub.id} className="link-row">
        <span className="label-accent block">{isHere ? "You're near" : `Nearest pub · ${Math.round(m)} m`}</span>
        <strong className="block">{pub.name}</strong>
        <span className="muted small block">{pub.address ?? pub.area ?? ""}</span>
      </PubLink>
      {isHere && (
        <div className="near-actions">
          <button type="button" className="secondary small" data-testid="home-im-here" onClick={imHere} disabled={checking}>{checking ? "Checking…" : "📍 I'm here"}</button>
          {session && friends.data?.set_up && <Link className="button secondary-button small" data-testid="home-check-in" to={`/friends/check-in/${pub.id}`}>Check in</Link>}
          <Link className="button secondary-button small" data-testid="home-rate" to={`/prices/pub/${pub.id}?rate=1`}>⭐ Rate</Link>
        </div>
      )}
      <PintsHere pubId={pub.id} />
      {message && <p className="muted small" role="status">{message}</p>}
    </section>
  );
}

/** "Rate where you've been" (26a): pubs you've been to in the last 7 days, from the server (your own only). Tap to rate.
 *  (The app also lists pubs the phone noticed, with visit reminders; a browser can't notice visits, so that's app only.) */
function RateWhereYouveBeen() {
  const { session } = useAuth();
  const visits = useQuery({ queryKey: ["my_recent_visits", session?.user.id], queryFn: fetchRecentVisits, enabled: !!session });
  if (!session || !visits.data?.length) return null;
  const when = new Intl.RelativeTimeFormat("en-GB", { numeric: "auto" });
  const ago = (iso: string) => {
    const hours = (Date.parse(iso) - Date.now()) / 3_600_000;
    return Math.abs(hours) < 24 ? when.format(Math.round(hours), "hour") : when.format(Math.round(hours / 24), "day");
  };
  return (
    <section className="card" aria-label="Rate where you've been">
      <h2>Rate where you've been</h2>
      <ul className="rows">
        {visits.data.map((v) => (
          <li key={v.pub_id}>
            <PubLink className="link-row row-between" pubId={v.pub_id} to={`/prices/pub/${v.pub_id}?rate=1`} data-testid={`rate-been-${v.pub}`}>
              <span><strong className="block">{v.pub}</strong><span className="muted small">{ago(v.last_at)}{v.rated_pints > 0 ? ` · ${v.rated_pints} rated` : ""}</span></span>
              <span className="strong accent">⭐ Rate</span>
            </PubLink>
          </li>
        ))}
      </ul>
      <p className="muted tiny">Pubs from the last 7 days. Only you can see this list; ratings are anonymous and never rewarded.</p>
    </section>
  );
}
