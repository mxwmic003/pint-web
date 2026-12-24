import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { fetchPub, fetchPubsIn, metres, type Pub } from "../lib/pubs";
import { deleteMyRating, distanceWords, fetchRatingStatus, fetchHereRadius, fetchMyRatings, HERE_METRES, ratePint, ratingsHere, type RatingStatus } from "../lib/ratings";
import { serverMessage } from "../lib/sim";
import { fetchFriendsMe } from "../lib/friends";
import { PourRate } from "./PourRate";
import { SkeletonRows } from "../components/Skeleton";

// The big centre 🍺 (NAV_PROTO.md, phase 1): "I'm here", the PRIVATE one (26a). The browser works out which pubs are
// within the "I'm here" distance (the server's im_here_radius_m, 150 m today); only "I'm here at this pub" is sent,
// never your location. Nobody else sees it. Then: Rate a pint (pour to rate), Report a price, and, only if you choose,
// "Tell friends I'm here" (friends' check-in, 17a, its own page and its own "who sees it").
type Here = { pubId: number; pubName: string };
const KEY = "imHereAt";   // this tab only, so reopening the 🍺 goes straight to the actions
const remembered = (): Here | null => { try { return JSON.parse(sessionStorage.getItem(KEY) ?? "null"); } catch { return null; } };

function whereAmI(): Promise<{ lat: number; lng: number }> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) { reject(new Error("This browser can't share your location.")); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => reject(new Error("Allow location for this site (in your browser's settings) so it can tell which pub you're at.")),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  });
}

export function PintSheet({ onClose }: { onClose: () => void }) {
  const { session } = useAuth();
  // "Tell friends I'm here" shows only once friends is set up (as on the app); the same query the Friends page uses
  const friends = useQuery({ queryKey: ["friends_me", session?.user.id], queryFn: fetchFriendsMe, enabled: !!session });
  const qc = useQueryClient();
  const [here, setHere] = useState<Here | null>(remembered);
  const [status, setStatus] = useState<RatingStatus | null>(null);
  const [near, setNear] = useState<{ pub: Pub; m: number }[] | null>(null);
  const [radius, setRadius] = useState(HERE_METRES);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [step, setStep] = useState<"actions" | "rate">("actions");

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  async function markHere(pub: { id: number; name: string }) {
    setBusy(true); setProblem(null);
    try {
      const st = await ratingsHere(pub.id);
      const h = { pubId: pub.id, pubName: pub.name };
      sessionStorage.setItem(KEY, JSON.stringify(h));
      setHere(h); setStatus(st); setStep("actions");
      qc.setQueryData(["ratings_status", pub.id, session?.user.id], st);
      qc.invalidateQueries({ queryKey: ["my_recent_visits"] });
    } catch (e) { setProblem(serverMessage(e)); } finally { setBusy(false); }
  }

  async function findPubs() {
    setBusy(true); setProblem(null); setNear(null);
    try {
      const at = await whereAmI();
      const r = await qc.fetchQuery({ queryKey: ["im_here_radius_m"], queryFn: fetchHereRadius, staleTime: 10 * 60_000 });
      setRadius(r);
      const pad = Math.max(r, 400) / 111_000;
      const pubs = await fetchPubsIn({ minLat: at.lat - pad, maxLat: at.lat + pad, minLng: at.lng - pad * 1.6, maxLng: at.lng + pad * 1.6 });
      const sorted = pubs.map((pub) => ({ pub, m: metres(at.lat, at.lng, pub.latitude, pub.longitude) })).sort((a, b) => a.m - b.m);
      const close = sorted.filter((n) => n.m <= r).slice(0, 5);
      setNear(close.length ? close : sorted.slice(0, 1));
      if (close.length === 1) { await markHere(close[0].pub); return; }
    } catch (e) { setProblem(e instanceof Error && !("code" in e) ? e.message : serverMessage(e)); }
    setBusy(false);
  }
  // tapping the 🍺 means "I'm here": look straight away (the browser asks permission the first time)
  useEffect(() => { if (session && !here) findPubs(); }, [session?.user.id]);   // eslint-disable-line react-hooks/exhaustive-deps

  let body: React.ReactNode;
  if (!session) {
    body = <p>Sign in to say you're at a pub and rate it. <Link to="/account" onClick={onClose}>Sign in</Link></p>;
  } else if (!here) {
    const close = (near ?? []).filter((n) => n.m <= radius);
    body = (
      <>
        <p className="muted small">Private: only "I'm here at this pub" is sent, never where you are. Nobody else sees it.</p>
        {busy && !near && <p role="status">Finding the pub you're at…</p>}
        {close.length > 1 && (
          <>
            <p className="strong">Which pub are you in?</p>
            <ul className="rows">
              {close.map(({ pub, m }) => (
                <li key={pub.id}><button type="button" className="row link-row nav-pick" disabled={busy} onClick={() => markHere(pub)}>
                  <span className="row-title">{pub.name}</span><span className="muted small">{Math.round(m)} m</span></button></li>
              ))}
            </ul>
          </>
        )}
        {near && close.length === 0 && (
          <p data-testid="nav-none-close">No pub within {distanceWords(radius)} of you.{near[0] && ` The nearest is ${near[0].pub.name}, ${distanceWords(Math.round(near[0].m))} away.`}</p>
        )}
        {problem && <p className="error" role="alert">{problem}</p>}
        {!busy && <button type="button" className="secondary" onClick={findPubs}>📍 Look again</button>}
      </>
    );
  } else if (step === "rate") {
    body = <RateHere here={here} status={status} />;
  } else {
    body = (
      <>
        <p className="nav-here" data-testid="nav-here">📍 You're at <strong>{here.pubName}</strong></p>
        <p className="muted small">Only you can see this. It lets you rate here and confirm prices.</p>
        <div className="nav-actions">
          <button type="button" className="nav-action" onClick={() => setStep("rate")}>⭐<span>Rate a pint</span></button>
          <Link className="nav-action" to={`/prices/pub/${here.pubId}`} onClick={onClose}>🏷️<span>Report a price</span></Link>
          {friends.data?.set_up && <Link className="nav-action" to={`/friends/check-in/${here.pubId}`} onClick={onClose} data-testid="nav-tell-friends">👥<span>Tell friends I'm here</span></Link>}
          <Link className="nav-action" to={`/prices/pub/${here.pubId}`} onClick={onClose}>🍺<span>The pub's page</span></Link>
        </div>
        {friends.data?.set_up && <p className="muted tiny">"Tell friends I'm here" is a separate step: you choose who sees it, and nothing is shared until you do.</p>}
        <button type="button" className="link small" onClick={() => { sessionStorage.removeItem(KEY); setHere(null); setStatus(null); findPubs(); }}>Not here? Find another pub</button>
      </>
    );
  }

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet nav-sheet" role="dialog" aria-modal="true" aria-label="I'm here" onClick={(e) => e.stopPropagation()}>
        <div className="row-between"><h2>{step === "rate" && here ? "Pour to rate" : "I'm here"}</h2>
          <button type="button" className="link" onClick={step === "rate" && here ? () => setStep("actions") : onClose}>{step === "rate" && here ? "Back" : "Close"}</button></div>
        {body}
      </div>
    </div>
  );
}

/** Rate a pint where you are: pick the drink, pour the score, saved with rate_pint (as the pub page's two taps) */
function RateHere({ here, status: first }: { here: Here; status: RatingStatus | null }) {
  // live, so "you gave 7" on the drink follows each auto-save and Undo (the same key the pub page uses)
  const { session } = useAuth();
  const live = useQuery({ queryKey: ["ratings_status", here.pubId, session?.user.id], queryFn: () => fetchRatingStatus(here.pubId),
    initialData: first ?? undefined, enabled: !!session });
  const status = live.data ?? first;
  const pub = useQuery({ queryKey: ["pub", here.pubId], queryFn: () => fetchPub(here.pubId) });
  const names = useMemo(() => [...new Set([...(pub.data?.drinks ?? []).map((d) => d.name), ...(status?.rated_drinks ?? []).map((d) => d.drink)])], [pub.data, status]);
  const rated = (n: string) => status?.rated_drinks?.find((d) => d.drink.toLowerCase() === n.toLowerCase());
  const [drink, setDrink] = useState<string | null>(null);
  const qc = useQueryClient();
  const refresh = () => { qc.invalidateQueries({ queryKey: ["ratings_status", here.pubId] }); qc.invalidateQueries({ queryKey: ["pub_scores", here.pubId] }); };
  return (
    <>
      <p className="strong">Which pint at {here.pubName}?</p>
      {pub.isPending ? <SkeletonRows rows={3} card={false} badge={false} right={false} label="Loading the drinks…" /> : names.length === 0 ? <p className="muted">This pub has no drinks listed yet.</p> : (
        <div className="chips wrap" role="group" aria-label="Which pint">
          {names.map((n) => {
            const earlier = rated(n);
            const off = earlier?.editable === false || (!earlier && status != null && (status.pints_left ?? 0) === 0);
            return <button key={n} type="button" className={`chip ${drink === n ? "on" : ""}`} aria-pressed={drink === n} disabled={off} onClick={() => setDrink(n)}>
              {n}{earlier ? (earlier.editable ? ` · you gave ${earlier.score}` : " · rated") : ""}</button>;
          })}
        </div>
      )}
      {drink && (
        <PourRate key={drink} initial={rated(drink)?.score ?? null} initialFreshness={rated(drink)?.freshness ?? null} unverified={status?.verified === false}
          onSave={async ({ score, freshness }) => {
            try { await ratePint(here.pubId, drink, score, rated(drink)?.tags ?? [], freshness); }
            catch (e) { throw new Error(serverMessage(e)); }
            refresh();
          }}
          onUndo={async (before) => {
            try {
              if (before) await ratePint(here.pubId, drink, before.score, rated(drink)?.tags ?? [], before.freshness);
              else {   // there was no rating before: remove the new one
                const mine = (await fetchMyRatings()).find((r) => r.kind === "pint" && r.pub_id === here.pubId && r.drink?.toLowerCase() === drink.toLowerCase());
                if (mine) await deleteMyRating("pint", mine.rating_id);
              }
            } catch (e) { throw new Error(serverMessage(e)); }
            refresh();
          }} />
      )}
      <p className="muted tiny">Ratings are anonymous: only totals are shown, never who rated.</p>
    </>
  );
}
