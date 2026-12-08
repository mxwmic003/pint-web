import { PourLoader } from "../components/k/PourLoader";
import { useEffect, useMemo, useState } from "react";
import { loadTaste, noteOpened, saveTaste } from "../lib/forYou";
import { Link, useParams, useSearchParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { money, servingLabel, useCity, type City } from "../lib/city";
import {
  answerFeature, confidenceLevel, dealSchedule, dealTitle, DRINK_TYPES, featured, fetchCatalogue, fetchDeals, fetchFeatureStates,
  fetchMyAnswers, fetchMyPubIds, fetchPub, isClosedTonight, isConfirmed, isDeal, isOpen, isStale, livePrice,
  reportPrice, reportPub, trustLine, type DrinkRow, type FeatureInfo, type FeatureState, type Pub,
} from "../lib/pubs";
import { featureIcon } from "../lib/filters";
import { useFeatureList } from "../lib/pubHooks";
import { serverMessage } from "../lib/sim";
import { Ago, Card, PageHeader } from "../components/PageHeader";
import { LIVE_SQL } from "../config";
import { PubRatings } from "../components/PubRatings";
import { PintsHere } from "../components/PintsHere";
import { CheckInHere } from "./FriendsPage";
import { confirmPrice, describePoints, fetchRewardHistory, photoMessage, photoToJpegBase64, sendPhoto, stillToCheck } from "../lib/rewards";
import { isBounty } from "../lib/pubs";
import { isOn, sportIcon, when } from "../lib/matchday";
import { useScreenings } from "../lib/pubHooks";
import { Chip } from "../components/FilterSheet";

const ASK_FIRST = ["beer_garden", "outdoor_seating", "step_free", "accessible_toilets", "dog_friendly", "food", "live_sport", "quiet",
  "quiz", "smoking_area", "real_ale", "toilet_cleanliness"];

// A pub's page (the app's PubDetailView), minus buying: pubs on Pint Trader say "buy in the iPhone app"
export function PubPage() {
  const id = Number(useParams().id);
  const [params] = useSearchParams(); // ?rate=1: "Rate" from Home, Rate where you've been, or a map pin
  const { city } = useCity();
  const { session } = useAuth();
  const pub = useQuery({ queryKey: ["pub", id], queryFn: () => fetchPub(id), enabled: Number.isFinite(id), refetchInterval: 60_000 });
  const deals = useQuery({ queryKey: ["deals", id], queryFn: () => fetchDeals(id), enabled: Number.isFinite(id) });
  const mine = useQuery({ queryKey: ["my_pub_ids", session?.user.id], queryFn: fetchMyPubIds, enabled: !!session });
  const [reporting, setReporting] = useState<string | null>(null); // null = closed; "" = open; a name = "It's changed"

  if (pub.isPending) return <><PageHeader title="Pub" back="/explore" backLabel="Explore" /><PourLoader label="Loading…" /></>;
  if (!pub.data) return <><PageHeader title="Pub not found" back="/explore" backLabel="Explore" /><p className="muted">That pub isn't on Pint Trader.</p></>;
  const p = pub.data;
  const pint = featured(p);
  const activeDeals = (deals.data ?? []).filter((d) => d.active);
  const open = isOpen(p, city);
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const directions = isIOS ? `https://maps.apple.com/?daddr=${p.latitude},${p.longitude}`
    : `https://www.openstreetmap.org/directions?route=%3B${p.latitude}%2C${p.longitude}`;

  return (
    <div className="stack">
      <NudgeTaste pub={p} />
      <PageHeader title={p.name} back="/explore" backLabel="Explore" />
      <PintsHere pubId={p.id} />
      <section className="card row-between">
        <span className="muted small">📍 {p.address ?? p.area}{open != null && <> · <span className={open ? "good strong" : ""}>{open ? "Open now" : "Closed now"}</span></>}</span>
        <a className="strong small" href={directions} target="_blank" rel="noreferrer">Directions</a>
      </section>
      {mine.data?.includes(p.id) && <Link className="button primary" to={`/account/pubs/${p.id}`}>Manage this pub</Link>}

      {/* Rating comes first on the pub page (the ratings redesign, 2 Dec) */}
      <PubRatings pub={p} openRating={params.get("rate") === "1"} />
      <CheckInHere pubId={p.id} />

      {isClosedTonight(p) && <p className="notice strong">🌙 Closed tonight. In the iPhone app you can still buy pints here for another night.</p>}
      {p.on_pint_trader
        ? <p className="notice small">✓ <strong>On Pint Trader.</strong> Buy pints here at these prices in the iPhone app (buying isn't on the web).</p>
        : <p className="notice small">Not on Pint Trader yet, so its pints can't be bought ahead. Prices come from the pub's website and drinkers.</p>}

      {activeDeals.length > 0 && (
        <Card title="Deals at this pub">
          {activeDeals.map((d) => (
            <div key={d.id} className="row compact"><span className="grow"><strong className="good">🏷️ {dealTitle(d)}</strong><span className="muted small block">{dealSchedule(d)}</span></span></div>
          ))}
        </Card>
      )}

      {pint ? (
        <>
          <Card title={`Featured ${servingLabel(city)}`}><DrinkLine drink={pint} city={city} /></Card>
          <Card title="Full menu">
            <ul className="rows">{p.drinks.map((d) => <li key={d.id}><DrinkLine drink={d} city={city} /></li>)}</ul>
          </Card>
        </>
      ) : (
        <section className="card empty">
          <h2>No prices yet</h2>
          <p className="muted">Been to {p.name}? Be the first to add a price.</p>
        </section>
      )}

      {LIVE_SQL.rewardsPhotos && !p.on_pint_trader && isBounty(p) && (
        <p className="notice bounty-banner" data-testid="bounty">🎯 <strong>Bounty:</strong> no price checked here for 30 days. Report a price or photograph the menu for double Price Scout points.</p>
      )}
      {session && LIVE_SQL.rewards && !p.on_pint_trader && <StillThePrice pub={p} city={city} onChanged={(name) => setReporting(name)} />}

      {session ? (
        reporting != null ? <ReportPrice key={reporting} pub={p} city={city} startDrink={reporting} onDone={() => setReporting(null)} />
          : <button className="secondary" onClick={() => setReporting("")}>＋ Report a price</button>
      ) : <p className="small muted"><Link to="/account">Sign in</Link> to report a price or answer quick questions about this pub.</p>}

      {session && LIVE_SQL.rewardsPhotos && !p.on_pint_trader && <MenuPhoto pubId={p.id} />}

      {LIVE_SQL.matchDay && <Showing pubId={p.id} city={city} />}
      <WhatsHere pub={p} />
      {session && <ReportPubProblem pubId={p.id} />}
    </div>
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

/** One drink: name, type, where the price came from and when, the price (deal crossed out), Reliable/Likely/Unconfirmed */
function DrinkLine({ drink, city }: { drink: DrinkRow; city: City }) {
  const level = confidenceLevel(drink);
  return (
    <div className="row">
      <span className="grow">
        <span className="row-title block">{drink.name}</span>
        <span className="muted small block">{drink.type}</span>
        {drink.available === false && <span className="error small strong block">✕ Out of stock</span>}
        <span className={`tiny block ${isStale(drink) ? "stale" : "muted"}`}>
          {isStale(drink) ? "⏰ " : ""}{trustLine(drink)}{drink.price_checked_at && <> · <Ago iso={drink.price_checked_at} /></>}
        </span>
      </span>
      <span className="row-right">
        <span className="number">{money(livePrice(drink), city)}</span>
        {isDeal(drink) && <s className="muted tiny mono">{money(drink.price, city)}</s>}
        <span className={`confidence ${level.toLowerCase()}`}>{level}</span>
      </span>
    </div>
  );
}

/** Report a price (the app's ReportPriceView), within the city's price limits */
function ReportPrice({ pub, city, startDrink, onDone }: { pub: Pub; city: City; startDrink?: string; onDone: () => void }) {
  const queryClient = useQueryClient();
  const catalogue = useQuery({ queryKey: ["catalogue"], queryFn: fetchCatalogue, staleTime: 3600_000 });
  const first = pub.drinks.find((d) => d.name === startDrink) ?? pub.drinks[0];
  const [name, setName] = useState(first?.name ?? "");
  const known = (n: string) => pub.drinks.find((d) => d.name.toLowerCase() === n.toLowerCase()) ?? catalogue.data?.find((d) => d.name.toLowerCase() === n.toLowerCase());
  const [type, setType] = useState(known(name)?.type ?? "Lager");
  const [price, setPrice] = useState(first ? livePrice(first).toFixed(2) : "");
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [sending, setSending] = useState(false);
  const names = useMemo(() => [...new Set([...pub.drinks.map((d) => d.name), ...(catalogue.data ?? []).map((d) => d.name)])], [pub.drinks, catalogue.data]);
  const value = Number(price);
  const valid = name.trim().length >= 2 && Number.isFinite(value) && value >= city.price_min && value <= city.price_max;

  async function send() {
    setSending(true);
    try {
      await reportPrice(pub.id, name.trim(), type, Math.round(value * 100) / 100);
      // Points for it (Price Scout): the server decides; show what happened, like the app
      const row = LIVE_SQL.rewards ? (await fetchRewardHistory(1).catch(() => []))[0] : undefined;
      setMessage({ text: row ? `Thanks! Your price is in. ${describePoints(row.points, row.status, row.reason)}` : "Thanks! 🍺 Your price is in.", error: false });
      queryClient.invalidateQueries({ queryKey: ["pub", pub.id] });
      queryClient.invalidateQueries({ queryKey: ["my_rewards"] });
    } catch (e) { setMessage({ text: serverMessage(e, "Couldn't send that. Please try again."), error: true }); } finally { setSending(false); }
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
      <label>Price for a {servingLabel(city)} ({city.currency_symbol})
        <input type="number" inputMode="decimal" step="0.05" min={city.price_min} max={city.price_max} value={price} onChange={(e) => setPrice(e.target.value)} />
      </label>
      {!valid && price !== "" && <p className="muted small">Prices between {money(city.price_min, city)} and {money(city.price_max, city)}.</p>}
      <div className="actions">
        <button className="primary" disabled={!valid || sending} onClick={send}>{sending ? "Sending…" : "Send price"}</button>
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
          <p className="strong">{featureIcon(question.key)} {question.question}</p>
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
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [drinks, setDrinks] = useState<{ name: string; price: number }[]>([]);
  const { city } = useCity();

  async function picked(file: File | undefined) {
    if (!file) return;
    setBusy(true); setMessage(null); setDrinks([]);
    try {
      const result = await sendPhoto(pubId, kind, await photoToJpegBase64(file));
      setDrinks(result.refused ? [] : result.drinks);
      setMessage(photoMessage(result));
      qc.invalidateQueries({ queryKey: ["pub", pubId] });
      qc.invalidateQueries({ queryKey: ["my_rewards"] });
      qc.invalidateQueries({ queryKey: ["my_reward_history"] });
    } catch (e) {
      setMessage(e instanceof Error ? e.message : serverMessage(e));
    } finally { setBusy(false); }
  }

  return (
    <Card title="📷 Photograph the menu or a receipt" subtitle="15 Price Scout points a photo once one of its prices is confirmed. Up to 5 photos a day earn points.">
      <div className="segmented" role="group" aria-label="Photo of" style={{ gridTemplateColumns: "1fr 1fr" }}>
        <button type="button" className={kind === "menu" ? "on" : ""} aria-pressed={kind === "menu"} onClick={() => setKind("menu")}>Menu</button>
        <button type="button" className={kind === "receipt" ? "on" : ""} aria-pressed={kind === "receipt"} onClick={() => setKind("receipt")}>Receipt</button>
      </div>
      {busy ? <p className="muted">Reading the photo…</p> : (
        <div className="button-row start">
          <label className="button">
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
      {drinks.length > 0 && (
        <ul className="rows">{drinks.map((d) => <li key={d.name} className="row-between small"><span>{d.name}</span><span className="mono">{money(d.price, city)}</span></li>)}</ul>
      )}
      <p className="muted tiny">A real menu or receipt at this pub (receipts from the last 14 days, with the date showing), not a screen. Only the prices are kept, never the photo.</p>
    </Card>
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
            <span aria-hidden="true">{sportIcon(g.sport)}</span>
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
