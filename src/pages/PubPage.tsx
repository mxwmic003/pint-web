import { useMyPubRoles } from "./OwnerPage";
import { useEffect, useMemo, useState } from "react";
import { PourLoader } from "../components/k/PourLoader";
import { useEffect, useMemo, useRef, useState } from "react";
import { PUB_CARD, pubFromCache, shrinkingBack, usePubCardName, viewTransitions } from "../components/PubLink";
import { loadTaste, noteOpened, saveTaste } from "../lib/forYou";
import { pubOpened } from "../lib/unlocks";
import { Link, useParams, useSearchParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { type City, LONDON, money, priceWithSize, servingLabel, useCity, usePubCity } from "../lib/city";
import {
  answerFeature, confidenceLevel, dealSchedule, dealTitle, DRINK_TYPES, featured, fetchCatalogue, fetchDeals, fetchFeatureStates,
  fetchMyAnswers, fetchPub, fetchPubScores, isClosedTonight, isConfirmed, isDeal, isOpen, isStale, livePrice,
  reportPrice, reportPub, trustLine, type DrinkRow, type FeatureInfo, type FeatureState, type Pub,
} from "../lib/pubs";
import { featureIcon } from "../lib/filters";
import { useFeatureList } from "../lib/pubHooks";
import { fetchSimMarket, serverMessage } from "../lib/sim";
import { marketPrice, usePcRate } from "../lib/barPrice";
import { Ago, Card, PageHeader } from "../components/PageHeader";
import { LIVE_SQL } from "../config";
import { PubRatings } from "../components/PubRatings";
import { PintsHere } from "../components/PintsHere";
import { CheckInHere } from "./FriendsPage";
import { confirmPrice, describePoints, fetchRewardHistory, photoMessage, photoToJpegBase64, sendPhoto, stillToCheck } from "../lib/rewards";
import { isBounty } from "../lib/pubs";
import { buyingOpen, fetchOffers, offerEnded, offerLive, offerStatus, type Offer } from "../lib/payments";
import { isOn, sportIcon, when } from "../lib/matchday";
import { useScreenings } from "../lib/pubHooks";
import { Chip } from "../components/FilterSheet";
import { PubCrown } from "../components/Crown";
import { NotOnPintTrader } from "../components/NotOnPintTrader";
import { SkeletonPage } from "../components/Skeleton";
import { Icon } from "../components/k/Icon";
import { ProgressBar, ProgressButton, useProgress } from "../components/ProgressButton";
import { pubJsonLd, showJsonLd } from "../lib/schema";

const ASK_FIRST = ["beer_garden", "outdoor_seating", "step_free", "accessible_toilets", "dog_friendly", "food", "live_sport", "quiet",
  "quiz", "smoking_area", "real_ale", "toilet_cleanliness"];

// A pub's page (the app's PubDetailView). While buying is open (real money on, or the TEST project), tapping a drink at a
// pub on Pint Trader buys it (#/buy/…) and limited offers show; otherwise there are no Buy buttons (9 Dec decisions).
// Laid out as KPub (design/k-reference-2, 9 Dec): header with I'm here, chips, Wallet card, Prices at the bar, Seen a price here?
export function PubPage() {
  const id = Number(useParams().id);
  useEffect(() => { pubOpened(id); }, [id]);   // Your locals (46a): counted in this browser only, never sent
  const [params] = useSearchParams(); // ?rate=1: "Rate" from Home, Rate where you've been, or a map pin
  const { session } = useAuth();
  const qc = useQueryClient();
  // the pub as the list already had it shows at once (the card grows into it), then the page's own fetch replaces it
  const pub = useQuery({ queryKey: ["pub", id], queryFn: () => fetchPub(id), enabled: Number.isFinite(id), refetchInterval: 60_000,
    placeholderData: () => pubFromCache(qc, id) });
  const grow = usePubCardName(id);
  const top = useRef<HTMLDivElement>(null);
  const pub = useQuery({ queryKey: ["pub", id], queryFn: () => fetchPub(id), enabled: Number.isFinite(id), refetchInterval: 60_000 });
  useEffect(() => showJsonLd("pub-jsonld", pub.data ? pubJsonLd(pub.data) : null), [pub.data]);   // schema.org, owner pubs only
  const city = usePubCity(pub.data);   // the pub's own city (its prices in its money), as the app
  const deals = useQuery({ queryKey: ["deals", id], queryFn: () => fetchDeals(id), enabled: Number.isFinite(id) });
  const roles = useMyPubRoles();   // owners and managers (39b) get Manage this pub
  const manages = !!roles.data?.some((r) => r.pub_id === id && r.role !== "staff");
  // null = closed; "" = open; a name = "It's changed". ?report=1 (from Report a price's pub picker) opens it straight away
  const [reporting, setReporting] = useState<string | null>(() => (params.get("report") === "1" ? "" : null));
  const [here, setHere] = useState(0);   // the header's "I'm here": runs the check in Ratings
  const pcLive = usePcRate(city).live;
  // Buying is open (real money on, or TEST), the city sells pints (Cape Town doesn't yet, 42a) and the pub is on Pint Trader
  const canBuyHere = buyingOpen(pcLive) && city.buying_enabled && pub.data?.on_pint_trader === true;
  const offers = useQuery({ queryKey: ["offers", id], queryFn: () => fetchOffers(id), enabled: canBuyHere, refetchInterval: 30_000 });

  if (pub.isPending) return <><PageHeader title="Pub" back="/explore" backLabel="Explore" /><SkeletonPage cards={3} label="Loading the pub…" /></>;
  if (!pub.data) return <><PageHeader title="Pub not found" back="/explore" backLabel="Explore" /><p className="muted">That pub isn't on Pint Trader.</p></>;
  const p = pub.data;
  const pint = featured(p);
  const activeDeals = (deals.data ?? []).filter((d) => d.active);
  const open = isOpen(p, city);
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const directions = isIOS ? `https://maps.apple.com/?daddr=${p.latitude},${p.longitude}`
    : `https://www.openstreetmap.org/directions?route=%3B${p.latitude}%2C${p.longitude}`;

  const allDrinks = pint ? [pint, ...p.drinks.filter((d) => d.id !== pint.id)] : p.drinks;
  // The 30-day Bounty banner and the BOUNTY ×2 badge are for pubs whose prices have gone stale. A pub with no price at
  // all has the "No price yet" box instead, which already says ×2 (Michael, 13 Dec: say it once)
  const bounty = LIVE_SQL.rewardsPhotos && !p.on_pint_trader && !!pint && isBounty(p);

  return (
    <div className="stack k-pub content-in">
      <NudgeTaste pub={p} />
      {/* KPub (k-reference-2): the name with "I'm here" on the right, where/open, the score, then what's on as chips */}
      <div className="k-pub-top pub-enter" ref={top} style={grow} data-testid="pub-top">
      <PageHeader title={p.name} back="/explore" backLabel="Explore"
        backTransition={viewTransitions()} onBack={() => { if (top.current) top.current.style.viewTransitionName = PUB_CARD; shrinkingBack(p.id); }}
        action={session ? <button type="button" className="k-here-button" onClick={() => setHere((n) => n + 1)}>I'm here</button> : undefined} />
      <div className="k-pub-facts">
        <p className="k-pub-where">📍 {p.address ?? p.area}{open != null && <> · <span className={open ? "good strong" : ""}>{open ? "Open now" : "Closed now"}</span></>}
          {" · "}<a className="strong" href={directions} target="_blank" rel="noreferrer">Directions</a></p>
        <PubScoreLine pubId={p.id} />
      </div>
      </div>
      <PubChips pub={p} />
      <PintsHere pubId={p.id} />
      {manages && <Link className="button primary" to={`/account/pubs/${p.id}`}>Manage this pub</Link>}

      {isClosedTonight(p) && <p className="notice strong">🌙 {canBuyHere ? "Closed tonight. You can still buy pints here for another night." : "Closed tonight."}</p>}
      {p.on_pint_trader
        ? !canBuyHere && <p className="notice small">✓ <strong>On Pint Trader.</strong> {buyingOpen(pcLive) && !city.buying_enabled ? `Buying isn't open in ${city.name} yet` : "Buying pints here opens at launch."}</p>
        : <NotOnPintTrader pub={p} city={city} />}

      {activeDeals.length > 0 && (
        <Card title="Deals at this pub">
          {activeDeals.map((d) => (
            <div key={d.id} className="row compact"><span className="grow"><strong className="good">🏷️ {dealTitle(d)}</strong><span className="muted small block">{dealSchedule(d)}</span></span></div>
          ))}
        </Card>
      )}

      {pint ? <PricesAtTheBar drinks={allDrinks} featuredId={pint.id} city={city} buyAt={canBuyHere ? p.id : null} /> : (
        <section className="card empty" data-testid="no-price-yet">
          <h2>No price yet</h2>
          <p className="muted">Be the first (×2 points). Been to {p.name}? Add what you paid.</p>
          {session
            ? reporting == null && <button className="secondary" onClick={() => setReporting("")}>＋ Report a price</button>
            : <p className="small muted"><Link to="/account">Sign in</Link> to report a price.</p>}
        </section>
      )}

      {canBuyHere && <LimitedOffers pub={p} offers={(offers.data ?? []).filter((o) => !offerEnded(o) && o.active)} />}

      {bounty && (
        <p className="notice bounty-banner" data-testid="bounty">🎯 <strong>Bounty:</strong> no price checked here for 30 days. Report a price or photograph the menu for double Price Scout points.</p>
      )}
      {session && LIVE_SQL.rewards && !p.on_pint_trader && <StillThePrice pub={p} city={city} onChanged={(name) => setReporting(name)} />}

      {/* "Seen a price here?": report it, or photograph the menu or a receipt */}
      {session ? (
        <section className="card k-seen" aria-label="Seen a price here?">
          <div className="row-between"><h2>Seen a price here?</h2>{bounty && <span className="k-bounty-badge">BOUNTY ×2</span>}</div>
          {LIVE_SQL.rewardsPhotos && <MenuPhoto pubId={p.id} />}
          {reporting == null && pint && <button className="secondary" onClick={() => setReporting("")}>＋ Report a price</button>}
        </section>
      ) : <p className="small muted"><Link to="/account">Sign in</Link> to report a price or answer quick questions about this pub.</p>}
      {session && reporting != null && <ReportPrice key={reporting} pub={p} city={city} startDrink={reporting} onDone={() => setReporting(null)} />}

      {/* Ratings: the score is in the header; "Rate" from Home or a map pin (?rate=1) still opens the drink list here */}
      <PubRatings pub={p} openRating={params.get("rate") === "1"} hereSignal={here} />
      <CheckInHere pubId={p.id} />

      {LIVE_SQL.matchDay && <Showing pubId={p.id} city={city} />}
      <WhatsHere pub={p} />
      <PubCrown pubId={p.id} />
      {session && <ReportPubProblem pubId={p.id} />}
    </div>
  );
}

/** The score line under the name (KPub): "7.8 / 10 · 214 ratings · 120 verified", or how many ratings it still needs */
function PubScoreLine({ pubId }: { pubId: number }) {
  const scores = useQuery({ queryKey: ["pub_scores", pubId], queryFn: () => fetchPubScores(pubId) });
  const s = scores.data;
  if (!s) return null;
  if (s.pub?.score == null) return <p className="k-pub-score">No score yet</p>;
  return (
    <p className="k-pub-score" data-testid="pub-score"><b className="mono">{s.pub.score.toFixed(1)} / 10</b> · {s.pub.raters} ratings · {s.pub.verified} verified</p>
  );
}

/** What's on, as chips under the name (KPub): a game showing now, then what the pub has (confirmed first, up to 4).
 *  The full list, with unconfirmed ones dashed, stays in "What's here" further down. */
function PubChips({ pub }: { pub: Pub }) {
  const { data: list = [] } = useFeatureList();
  const states = useQuery({ queryKey: ["features-one", pub.id], queryFn: () => fetchFeatureStates([pub.id]) });
  const games = useScreenings().get(pub.id) ?? [];
  const on = LIVE_SQL.matchDay ? games.find((g) => isOn(g)) : undefined;
  const mineState = states.data?.[pub.id] ?? {};
  const has = list.filter((f) => mineState[f.key]?.value === true && isConfirmed(mineState[f.key])).sort((a, b) => a.sort - b.sort).slice(0, on ? 3 : 4);
  if (!on && has.length === 0) return null;
  return (
    <ul className="k-pub-chips" aria-label="At this pub">
      {on && <li><Icon name={sportIcon(on.sport)} /> Showing now</li>}
      {has.map((f) => <li key={f.key}><Icon name={featureIcon(f.key)} /> {f.label}</li>)}
    </ul>
  );
}

/** "Prices at the bar" (KPub): every drink with its price, where it stands (Reliable, Likely, Unconfirmed, or "Needs a
 *  check" when it's old) and when it was checked; on the right the practice market price and today's move when the drink
 *  trades there. Tapping a drink that trades opens it on the Market. The featured pint comes first. */
function PricesAtTheBar({ drinks, featuredId, city, buyAt }: { drinks: DrinkRow[]; featuredId: number; city: City; buyAt: number | null }) {
  const market = useQuery({ queryKey: ["sim_market", city.id], queryFn: () => fetchSimMarket(city), refetchInterval: 30_000 });
  const rate = usePcRate(city);
  const byName = new Map((market.data ?? []).map((m) => [m.drink_name.toLowerCase(), m]));
  const anyTrades = drinks.some((d) => byName.has(d.name.toLowerCase()));
  return (
    <section className="card k-bar-prices" aria-label="Prices at the bar">
      <div className="row-between"><h2 className="k-label">Prices at the bar</h2>{buyAt ? <span className="k-hint">tap a drink to buy</span> : anyTrades && <span className="k-hint">tap a drink</span>}</div>
      <ul className="k-bar-rows">
        {drinks.map((d) => {
          const m = byName.get(d.name.toLowerCase());
          const level = confidenceLevel(d);
          const stale = isStale(d);
          const change = m && m.open_price ? ((m.price - m.open_price) / m.open_price) * 100 : 0;
          const body = (
            <>
              <span className="k-bar-name">{d.name}{d.id === featuredId && <span className="k-featured"> · Featured</span>}</span>
              <span className="k-bar-price">{priceWithSize(livePrice(d), d.serving_ml, city)}{isDeal(d) && <s className="muted tiny mono"> {money(d.price, city)}</s>}</span>
              <span className={`k-bar-trust ${stale ? "bad" : ""}`}>
                {d.available === false && <span className="bad strong">✕ Out of stock · </span>}
                {stale ? "Needs a check" : <span className={`confidence ${level.toLowerCase()}`}>{level}</span>}
                {d.price_checked_at && <> · <Ago iso={d.price_checked_at} /></>}
                <span className="visually-hidden"> {trustLine(d)}</span>
              </span>
              <span className="k-bar-market">{m && <>
                <span className="k-bar-pc">MARKET {marketPrice(m.price, rate, city)}</span>
                <span className={`k-move ${change >= 0 ? "up" : "down"}`}>{change >= 0 ? "▲" : "▼"} {Math.abs(change).toFixed(1)}%</span>
              </>}</span>
            </>
          );
          return (
            <li key={d.id}>
              {buyAt && d.available !== false ? <Link className="k-bar-row" to={`/buy/${buyAt}/${d.id}`} data-testid="buy-drink" aria-label={`Buy ${d.name}, ${money(livePrice(d), city)}`}>{body}</Link>
               : m ? <Link className="k-bar-row" to={`/market/drink/${encodeURIComponent(m.drink_name)}`}>{body}</Link>
                 : <div className="k-bar-row">{body}</div>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** "Report a problem with this pub" (closed for good, duplicate, wrong place): goes to the Pint Trader team's QC queue */
function ReportPubProblem({ pubId }: { pubId: number }) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"closed" | "duplicate" | "wrong_place" | "other">("closed");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  if (!open) return <button className="link small" onClick={() => setOpen(true)}>Report a problem with this pub</button>;
  return (
    <section className="card form" aria-label="Report a problem with this pub">
      <h2>Report a problem</h2>
      <label>What's wrong?
        <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
          <option value="closed">It has closed for good</option>
          <option value="duplicate">It's listed twice</option>
          <option value="wrong_place">It's in the wrong place on the map</option>
          <option value="other">Something else</option>
        </select>
      </label>
      <label>Anything to add? (optional)
        <input maxLength={140} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      {message ? <p className={message.error ? "error" : "good strong"} role="status">{message.text}</p> : (
        <div className="actions">
          <button className="primary" onClick={async () => {
            try { setMessage({ text: await reportPub(pubId, kind, note.trim() || null), error: false }); }
            catch (e) { setMessage({ text: serverMessage(e, "Couldn't send that. Please try again."), error: true }); }
          }}>Send</button>
          <button className="link" onClick={() => setOpen(false)}>Cancel</button>
        </div>
      )}
    </section>
  );
}

/** Report a price (the app's ReportPriceView), within the city's price limits */
/** The sizes Report a price offers in Cape Town (42a, the same list as the app) */
const REPORT_SIZES = [330, 340, 440, 500, 750];

function ReportPrice({ pub, city, startDrink, onDone }: { pub: Pub; city: City; startDrink?: string; onDone: () => void }) {
  const queryClient = useQueryClient();
  const catalogue = useQuery({ queryKey: ["catalogue"], queryFn: fetchCatalogue, staleTime: 3600_000 });
  const first = pub.drinks.find((d) => d.name === startDrink) ?? pub.drinks[0];
  const [name, setName] = useState(first?.name ?? "");
  const known = (n: string) => pub.drinks.find((d) => d.name.toLowerCase() === n.toLowerCase()) ?? catalogue.data?.find((d) => d.name.toLowerCase() === n.toLowerCase());
  const [type, setType] = useState(known(name)?.type ?? "Lager");
  const [price, setPrice] = useState(first ? livePrice(first).toFixed(2) : "");
  const asksSize = city.id !== LONDON;   // Cape Town asks the size (42a); London asks none
  const [size, setSize] = useState(500);
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const progress = useProgress();   // button → progress → tick (Standard §5.1 #6)
  const names = useMemo(() => [...new Set([...pub.drinks.map((d) => d.name), ...(catalogue.data ?? []).map((d) => d.name)])], [pub.drinks, catalogue.data]);
  const value = Number(price);
  const valid = name.trim().length >= 2 && Number.isFinite(value) && value >= city.price_min && value <= city.price_max;

  async function send() {
    try {
      await progress.run(() => reportPrice(pub.id, name.trim(), type, Math.round(value * 100) / 100, asksSize ? size : undefined));
      // Points for it (Price Scout): the server decides; show what happened, like the app
      const row = LIVE_SQL.rewards ? (await fetchRewardHistory(1).catch(() => []))[0] : undefined;
      setMessage({ text: row ? `Thanks! Your price is in. ${describePoints(row.points, row.status, row.reason)}` : "Thanks! 🍺 Your price is in.", error: false });
      queryClient.invalidateQueries({ queryKey: ["pub", pub.id] });
      queryClient.invalidateQueries({ queryKey: ["my_rewards"] });
    } catch (e) { setMessage({ text: serverMessage(e, "Couldn't send that. Please try again."), error: true }); }
  }

  return (
    <section className="card form" aria-label="Report a price">
      <h2>Report a price</h2>
      <label>Drink
        <input list="drink-names" value={name} onChange={(e) => { setName(e.target.value); const k = known(e.target.value); if (k) setType(k.type); }} autoCapitalize="words" />
        <datalist id="drink-names">{names.map((n) => <option key={n} value={n} />)}</datalist>
      </label>
      <label>Type
        <select value={type} onChange={(e) => setType(e.target.value)}>{[...new Set([...DRINK_TYPES, type])].map((t) => <option key={t}>{t}</option>)}</select>
      </label>
      {asksSize && (
        <label>Size
          <select value={size} onChange={(e) => setSize(Number(e.target.value))}>{REPORT_SIZES.map((ml) => <option key={ml} value={ml}>{ml} ml</option>)}</select>
        </label>
      )}
      <label>Price for a {asksSize ? `${size} ml` : servingLabel(city)} ({city.currency_symbol})
        <input type="number" inputMode="decimal" step="0.05" min={city.price_min} max={city.price_max} value={price} onChange={(e) => setPrice(e.target.value)} />
      </label>
      {!valid && price !== "" && <p className="muted small">Prices between {money(city.price_min, city)} and {money(city.price_max, city)}.</p>}
      <div className="actions">
        <ProgressButton state={progress.state} label="Send price" working="Sending…" done="Sent" disabled={!valid} onClick={send} />
        <button className="link" onClick={onDone}>Close</button>
      </div>
      {message && <p className={message.error ? "error" : "good strong"} role="status">{message.text}</p>}
    </section>
  );
}

/** "Still £5.50?" for prices nobody has checked in 2 weeks (the app's StillThePriceSection). Yes needs "I'm here" first. */
function StillThePrice({ pub, city, onChanged }: { pub: Pub; city: City; onChanged: (drink: string) => void }) {
  const queryClient = useQueryClient();
  const [answered, setAnswered] = useState<Record<string, string>>({});
  const [problems, setProblems] = useState<Record<string, string>>({});
  const stale = stillToCheck(pub.drinks);
  if (stale.length === 0) return null;

  async function yes(drink: string) {
    try {
      const r = await confirmPrice(pub.id, drink);
      setAnswered((a) => ({ ...a, [drink]: `Thanks! ${describePoints(r.points, r.status, r.reason)}` }));
      queryClient.invalidateQueries({ queryKey: ["my_rewards"] });
    } catch (e) {
      setProblems((p) => ({ ...p, [drink]: serverMessage(e, "Couldn't send that. Please try again.") }));
    }
  }

  return (
    <Card title="Still the same?" subtitle={'You\'re at the pub? Tap "I\'m here" first, then confirm. 3 points each once other visitors agree.'}>
      {stale.map((d) => (
        <div key={d.id} className="still" aria-label={`Still ${money(d.price, city)} for ${d.name}?`} role="group">
          <strong className="block">Still {money(d.price, city)} for {d.name}?</strong>
          {problems[d.name] && !answered[d.name] && <p className="error small" data-testid="still-problem">{problems[d.name]}</p>}
          {answered[d.name] ? <p className="good small strong" data-testid="still-answer">{answered[d.name]}</p> : (
            <div className="button-row start">
              <button className="button" onClick={() => yes(d.name)}>Yes</button>
              <button className="secondary" onClick={() => onChanged(d.name)}>It's changed</button>
            </div>
          )}
        </div>
      ))}
    </Card>
  );
}

/** What this pub has (confirmed filled, unconfirmed dashed), and up to two quick questions per visit */
function WhatsHere({ pub }: { pub: Pub }) {
  const { session } = useAuth();
  const { data: list = [] } = useFeatureList();
  const states = useQuery({ queryKey: ["features-one", pub.id], queryFn: () => fetchFeatureStates([pub.id]) });
  const answered = useQuery({ queryKey: ["my_answers", pub.id, session?.user.id], queryFn: () => fetchMyAnswers(pub.id), enabled: !!session });
  const [asked, setAsked] = useState(0);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const mineState = states.data?.[pub.id] ?? {};

  const present = list.map((f) => [f, mineState[f.key]] as [FeatureInfo, FeatureState | undefined])
    .filter((x): x is [FeatureInfo, FeatureState] => x[1]?.value === true)
    .sort((a, b) => (isConfirmed(a[1]) ? 0 : 1) - (isConfirmed(b[1]) ? 0 : 1) || a[0].sort - b[0].sort);
  const toilets = mineState["toilet_cleanliness"];

  const question = useMemo(() => {
    const done = answered.data ?? new Set<string>();
    const open = list.filter((f) => f.ask && !done.has(f.key) && !skipped.includes(f.key)
      && !(mineState[f.key] && isConfirmed(mineState[f.key])) && !(f.kind === "rating" && (mineState[f.key]?.ratings ?? 0) >= 5));
    const priority = (f: FeatureInfo) => mineState[f.key]?.source === "OpenStreetMap" ? 0 : ASK_FIRST.includes(f.key) ? 1 + ASK_FIRST.indexOf(f.key) : 100 + f.sort;
    return open.sort((a, b) => priority(a) - priority(b))[0];
  }, [list, answered.data, skipped, mineState]);

  async function send(q: FeatureInfo, a: { yes?: boolean; score?: number }) {
    setSending(true);
    try {
      await answerFeature(pub.id, q.key, a);
      setMessage("Thanks! That helps other drinkers.");
      setAsked((n) => n + 1);
      setSkipped((s) => [...s, q.key]);
      await Promise.all([states.refetch(), answered.refetch()]);
    } catch (e) { setMessage(serverMessage(e, "Couldn't save that. Please try again.")); } finally { setSending(false); }
  }

  return (
    <>
      <Card title="What's here">
        {present.length === 0 ? <p className="muted">Nothing known yet. Help other drinkers below.</p> : (
          <div className="chips wrap">
            {present.map(([f, s]) => <Chip key={f.key} label={f.label} icon={featureIcon(f.key)} confirmed={isConfirmed(s)} />)}
          </div>
        )}
        {toilets?.rating != null && <p className="small">✨ Toilets: {toilets.rating.toFixed(1)} / 10 from {toilets.ratings} drinkers</p>}
        <p className="muted tiny">Dashed = unconfirmed (from OpenStreetMap or only a few drinkers). Pub data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors.</p>
      </Card>
      {asked < 2 && question && (
        <Card title="Help other drinkers">
          <p className="strong"><Icon name={featureIcon(question.key)} /> {question.question}</p>
          {!session ? <p className="muted small">Sign in on the Me tab to help other drinkers.</p>
            : question.kind === "rating" ? (
              <>
                <div className="score-buttons">
                  {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                    <button key={n} className="secondary" disabled={sending} aria-label={`${n} out of 10`} onClick={() => send(question, { score: n })}>{n}</button>
                  ))}
                </div>
                <div className="row-between small"><span className="muted">1 = awful, 10 = spotless</span>
                  <button className="link muted-link" onClick={() => { setSkipped((s) => [...s, question.key]); setAsked((n) => n + 1); }}>Not sure</button></div>
              </>
            ) : (
              <div className="actions">
                <button className="primary inline" disabled={sending} onClick={() => send(question, { yes: true })}>Yes</button>
                <button className="secondary" disabled={sending} onClick={() => send(question, { yes: false })}>No</button>
                <button className="link muted-link grow-right" onClick={() => { setSkipped((s) => [...s, question.key]); setAsked((n) => n + 1); }}>Not sure</button>
              </div>
            )}
          {message && <p className="muted small" role="status">{message}</p>}
        </Card>
      )}
      {asked >= 2 && message && <p className="muted small" role="status">{message}</p>}
    </>
  );
}

/** Menu or receipt photo for points (rewards part 2, 27a): the phone's camera, shrunk here, read and checked by the server
 *  (a real menu or receipt, this pub, not sent before), which saves the prices itself. The photo is never kept. */
function MenuPhoto({ pubId }: { pubId: number }) {
  const qc = useQueryClient();
  const [kind, setKind] = useState<"menu" | "receipt">("menu");
  const progress = useProgress();   // the photo's progress, then a tick (Standard §5.1 #6)
  const [message, setMessage] = useState<string | null>(null);
  const [drinks, setDrinks] = useState<{ name: string; price: number }[]>([]);
  const { city } = useCity();

  async function picked(file: File | undefined) {
    if (!file) return;
    setMessage(null); setDrinks([]);
    try {
      const result = (await progress.run(async () => sendPhoto(pubId, kind, await photoToJpegBase64(file))))!;
      setDrinks(result.refused ? [] : result.drinks);
      setMessage(photoMessage(result));
      qc.invalidateQueries({ queryKey: ["pub", pubId] });
      qc.invalidateQueries({ queryKey: ["my_rewards"] });
      qc.invalidateQueries({ queryKey: ["my_reward_history"] });
    } catch (e) {
      setMessage(e instanceof Error ? e.message : serverMessage(e));
    }
  }

  return (
    <div className="stack-s" role="group" aria-label="Photograph the menu or a receipt">
      <p className="muted small">📷 Photograph the menu or a receipt: 15 Price Scout points a photo once one of its prices is confirmed. Up to 5 photos a day earn points.</p>
      <div className="segmented" role="group" aria-label="Photo of" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <button type="button" className={kind === "menu" ? "on" : ""} aria-pressed={kind === "menu"} onClick={() => setKind("menu")}>Menu</button>
        <button type="button" className={kind === "receipt" ? "on" : ""} aria-pressed={kind === "receipt"} onClick={() => setKind("receipt")}>Receipt</button>
      </div>
      {/* The app's MenuPhotoView footers, word for word */}
      <p className="muted small" data-testid="photo-kind-note">{kind === "receipt"
        ? "Only if you have one: a receipt from the last 14 days, with the date. It earns the same as a menu photo."
        : "Photograph the pub's own drinks menu or board, not a screen. One photo can price the whole pub."}</p>
      {progress.state !== "idle" ? <ProgressBar state={progress.state} working="Reading the photo…" done="Photo read" /> : (
        <div className="button-row start">
          <label className="button secondary-button">
            📷 Take a photo
            <input type="file" accept="image/*" capture="environment" className="visually-hidden" aria-label={`Photo of the ${kind}`}
              onChange={(e) => { picked(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          <label className="button secondary-button">
            🖼 Choose from photos
            <input type="file" accept="image/*" className="visually-hidden" aria-label={`Choose a photo of the ${kind}`}
              onChange={(e) => { picked(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
        </div>
      )}
      {message && <p className="small strong" role="status" data-testid="photo-result">{message}</p>}
      {drinks.length > 0 && <>
        <ul className="rows">{drinks.map((d) => <li key={d.name} className="row-between small"><span>{d.name}</span><span className="mono">{money(d.price, city)}</span></li>)}</ul>
        <p className="muted small">Prices from photos are checked against what other visitors see. A wrong one is corrected by the next report.</p>
      </>}
      <p className="muted tiny">A real menu or receipt at this pub (receipts from the last 14 days, with the date showing), not a screen. Only the prices are kept, never the photo.</p>
    </div>
  );
}

/** "Showing" (30a): games the pub says it's showing in the next 36 hours, with sound, a note and a deal during the game */
function Showing({ pubId, city }: { pubId: number; city: City }) {
  const games = useScreenings().get(pubId) ?? [];
  if (!games.length) return null;
  return (
    <section className="card" aria-label="Showing">
      <h2>Showing</h2>
      <ul className="rows">
        {games.map((g) => (
          <li key={g.id} className="row" data-testid="screening">
            <Icon name={sportIcon(g.sport)} />
            <span className="grow">
              <strong className="block">{g.title}</strong>
              <span className={`small block ${isOn(g) ? "good strong" : "muted"}`}>{when(g, city.time_zone)}</span>
              {g.note && <span className="muted tiny block">{g.note}</span>}
              {g.deal_percent != null && <span className="muted tiny block">The pub's deal during the game: {Math.round(g.deal_percent)}% off</span>}
            </span>
          </li>
        ))}
      </ul>
      <p className="muted tiny">Games the pub says it's showing.</p>
    </section>
  );
}

/** Opening a pub nudges your taste (in this browser only) towards its drinks, like the app */
function NudgeTaste({ pub }: { pub: Pub }) {
  useEffect(() => { saveTaste(noteOpened(loadTaste(), pub)); }, [pub.id]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

/** Limited offers (the app's OfferCard): "first 20 Guinness at £4", counting down, with "Lock it in" while it's live */
function LimitedOffers({ pub, offers }: { pub: Pub; offers: Offer[] }) {
  const city = usePubCity(pub);
  if (!offers.length) return null;
  return (
    <section aria-label="Limited offers" className="stack-s">
      <h2 className="label-accent">Limited offers</h2>
      {offers.map((o) => {
        const drink = pub.drinks.find((d) => d.id === o.drink_id);
        if (!drink) return null;
        const live = offerLive(o);
        const sold = o.total_pints ? o.sold_pints / o.total_pints : 0;
        return (
          <section key={o.id} className={`hero k-offer${live ? "" : " faded"}`} data-testid="offer-card">
            <div className="row-between"><span className="label">LIMITED OFFER</span>{live && <span className="small strong">⏱ until {new Date(o.ends_at).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: city.time_zone })}</span>}</div>
            <div className="row-between"><h3 className="hero-title">{drink.name}</h3>
              <span className="right"><s className="hero-muted small mono block">{money(drink.price, city)}</s><span className="hero-number"><span>{money(o.offer_price, city)}</span></span></span></div>
            <progress max={1} value={sold} aria-label="Sold so far" />
            <div className="row-between hero-muted small strong"><span>{offerStatus(o)}</span><span>Max {o.max_per_person} per person</span></div>
            {live && <Link className="button primary-on-hero" to={`/buy/${pub.id}/${drink.id}?offer=${o.id}`}>Lock it in · {money(o.offer_price, city)}</Link>}
          </section>
        );
      })}
    </section>
  );
}
