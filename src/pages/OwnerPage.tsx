import { PourLoader } from "../components/k/PourLoader";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { cityClock, money, useCity, type City } from "../lib/city";
import {
  addDeal, dealSchedule, dealTitle, deleteDeal, FEATURE_GROUPS, fetchDeals, fetchFeatureStates, fetchMyPubIds, fetchPub,
  isClosedTonight, saveDrinkPrice, setDealActive, setDrinkAvailable, setOwnerFeatures, setPubClosed, type PriceRule,
} from "../lib/pubs";
import { featureIcon } from "../lib/filters";
import { useFeatureList } from "../lib/pubHooks";
import { serverMessage } from "../lib/sim";
import { Card, PageHeader, Segmented } from "../components/PageHeader";
import { Toggle } from "../components/Toggle";

/** Account > Your pubs: only for accounts that manage a pub (my_pub_ids; pubs never show whose account owns them) */
export function MyPubsCard() {
  const { session } = useAuth();
  const ids = useQuery({ queryKey: ["my_pub_ids", session?.user.id], queryFn: fetchMyPubIds, enabled: !!session });
  const pubs = useQuery({ queryKey: ["my_pubs", ids.data], queryFn: () => Promise.all((ids.data ?? []).map(fetchPub)), enabled: !!ids.data?.length });
  if (!ids.data?.length) return null;
  return (
    <Card title="Your pubs" subtitle="Prices, deals, tonight's stock and your pub's features. Payments and pint sales are in the iPhone app.">
      <ul className="rows">
        {(pubs.data ?? []).filter(Boolean).map((p) => (
          <li key={p!.id}><Link className="row link-row" to={`/account/pubs/${p!.id}`}><span className="row-title">{p!.name}</span><span aria-hidden="true">›</span></Link></li>
        ))}
      </ul>
    </Card>
  );
}

// Manage one pub (the app's ManagePubView, minus Stripe, limited offers and market pricing, which stay in the app)
export function OwnerPage() {
  const id = Number(useParams().id);
  const { session } = useAuth();
  const { city } = useCity();
  const queryClient = useQueryClient();
  const ids = useQuery({ queryKey: ["my_pub_ids", session?.user.id], queryFn: fetchMyPubIds, enabled: !!session });
  const pub = useQuery({ queryKey: ["pub", id], queryFn: () => fetchPub(id) });
  const rules = useQuery({ queryKey: ["deals", id], queryFn: () => fetchDeals(id) });
  const [prices, setPrices] = useState<Record<number, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [toDelete, setToDelete] = useState<number | null>(null);

  useEffect(() => {
    if (pub.data) setPrices(Object.fromEntries(pub.data.drinks.map((d) => [d.id, d.price.toFixed(2)])));
  }, [pub.data]);

  if (!session) return <><PageHeader title="Your pub" back="/account" backLabel="Me" /><p><Link to="/account">Sign in</Link> first.</p></>;
  if (ids.isPending || pub.isPending) return <><PageHeader title="Your pub" back="/account" backLabel="Me" /><PourLoader label="Loading…" /></>;
  if (!ids.data?.includes(id) || !pub.data) return <><PageHeader title="Your pub" back="/account" backLabel="Me" /><p className="muted">This account doesn't manage that pub.</p></>;
  const p = pub.data;
  const refresh = () => { queryClient.invalidateQueries({ queryKey: ["pub", id] }); queryClient.invalidateQueries({ queryKey: ["deals", id] }); };
  const act = async (f: () => Promise<unknown>, done?: string) => {
    try { await f(); setMessage(done ?? null); refresh(); } catch (e) { setMessage(serverMessage(e, "Couldn't save that. Please try again.")); }
  };
  const priceOk = (v: string) => Number(v) >= city.price_min && Number(v) <= city.price_max;

  async function savePrices() {
    for (const d of p.drinks) {
      const v = prices[d.id];
      if (v == null || Number(v) === d.price) continue;
      if (!priceOk(v)) { setMessage(`${d.name}: prices are between ${money(city.price_min, city)} and ${money(city.price_max, city)}.`); return; }
      if (!(await saveDrinkPrice(d.id, Math.round(Number(v) * 100) / 100))) { setMessage(`You don't have permission to change ${d.name}.`); return; }
    }
    setMessage("Saved ✓");
    refresh();
  }

  return (
    <div className="stack">
      <PageHeader title={p.name} back="/account" backLabel="Me" />
      {message && <p className="notice small" role="status">{message}</p>}

      <Card title="Tonight" subtitle="Switch off a pint that's run out, or mark yourself closed. App sales stop straight away, and drinkers holding those pints can swap, take credit or refund themselves in the app. Closing also gives everyone's pints an extra day.">
        <Toggle label="🌙 Closed tonight" checked={isClosedTonight(p)} onChange={(v) => act(() => setPubClosed(p.id, v), v ? "Marked closed tonight." : "Open again.")} />
        {p.drinks.map((d) => (
          <Toggle key={d.id} label={`${d.name} in stock`} checked={d.available !== false} onChange={(v) => act(() => setDrinkAvailable(d.id, v))} />
        ))}
      </Card>

      <OwnerFeatures pubId={p.id} onMessage={setMessage} />

      <Card title="Prices" subtitle={`Normal prices, ${money(city.price_min, city)} to ${money(city.price_max, city)}. Deals take their discount off these.`}>
        <div className="form">
          {p.drinks.map((d) => (
            <label key={d.id} className="price-field">{d.name}
              <input type="number" inputMode="decimal" step="0.05" min={city.price_min} max={city.price_max} aria-label={`${d.name} price`}
                value={prices[d.id] ?? ""} onChange={(e) => setPrices({ ...prices, [d.id]: e.target.value })} />
            </label>
          ))}
          <button className="primary" onClick={savePrices}>Save prices</button>
        </div>
      </Card>

      <Card title="Deals" subtitle="Prices update for everyone within a minute.">
        {(rules.data ?? []).map((r) => (
          <div key={r.id} className="deal-row">
            <Toggle label={`${dealTitle(r)}`} checked={r.active} onChange={(v) => act(() => setDealActive(r.id!, v))} />
            <div className="row-between small"><span className="muted">{dealSchedule(r)}</span>
              {toDelete === r.id ? (
                <span className="confirm-inline"><span>Delete this deal?</span>
                  <button className="link danger-text" onClick={() => { setToDelete(null); act(() => deleteDeal(r.id!), "Deal deleted."); }}>Delete</button>
                  <button className="link" onClick={() => setToDelete(null)}>Cancel</button></span>
              ) : <button className="link danger-text" onClick={() => setToDelete(r.id!)}>Delete</button>}
            </div>
          </div>
        ))}
        {adding ? <DealEditor pubId={p.id} onDone={(saved) => { setAdding(false); if (saved) { setMessage("Deal added."); refresh(); } }} />
          : <button className="secondary" onClick={() => setAdding(true)}>＋ Add a deal</button>}
      </Card>

      <p className="muted small note">Limited offers, market pricing and payments (Stripe) are in the iPhone app.</p>
    </div>
  );
}

/** Your pub's features: Yes / No / Not set, shown to drinkers as confirmed ("set by the pub") */
function OwnerFeatures({ pubId, onMessage }: { pubId: number; onMessage: (m: string | null) => void }) {
  const { data: list = [] } = useFeatureList();
  const states = useQuery({ queryKey: ["features-one", pubId], queryFn: () => fetchFeatureStates([pubId]) });
  const value = (key: string): "notset" | "yes" | "no" => {
    const s = states.data?.[pubId]?.[key];
    return !s || s.source !== "pub" || s.value == null ? "notset" : s.value ? "yes" : "no";
  };
  async function set(key: string, v: "notset" | "yes" | "no") {
    try { await setOwnerFeatures(pubId, { [key]: v === "notset" ? null : v === "yes" }); onMessage(null); await states.refetch(); }
    catch (e) { onMessage(serverMessage(e, "Couldn't save that. Please try again.")); }
  }
  return (
    <Card title="Your pub's features" subtitle="Shown to drinkers as confirmed, &quot;set by the pub&quot;. They help people find you with the Map and Prices filters.">
      {FEATURE_GROUPS.map((group) => {
        const items = list.filter((f) => f.grp === group && f.kind === "yes_no");
        if (!items.length) return null;
        return (
          <details key={group} className="explain">
            <summary>{group}</summary>
            {items.map((f) => (
              <div key={f.key} className="feature-setting">
                <span>{featureIcon(f.key)} {f.label}</span>
                <Segmented label={f.label} value={value(f.key)} onChange={(v) => set(f.key, v)}
                  options={[{ label: "Not set", value: "notset" }, { label: "Yes", value: "yes" }, { label: "No", value: "no" }]} />
              </div>
            ))}
          </details>
        );
      })}
    </Card>
  );
}

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
// Deal times are the pub's city's clock, whatever time zone this device is in
const pad = (n: number) => String(n).padStart(2, "0");
const hhmm = (city: City, d: Date) => { const m = cityClock(city, d).minutes; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}:00`; };
const todayNumber = (city: City) => ((cityClock(city).weekday + 6) % 7) + 1;   // 1 = Monday ... 7 = Sunday

/** Add a deal (the app's DealEditorView): right now for a few hours, later today, or every week */
function DealEditor({ pubId, onDone }: { pubId: number; onDone: (saved: boolean) => void }) {
  const { city } = useCity();
  const [label, setLabel] = useState("Happy hour");
  const [discount, setDiscount] = useState(15);
  const [when, setWhen] = useState<"now" | "today" | "weekly">("now");
  const [hours, setHours] = useState(2);
  const [days, setDays] = useState<number[]>([todayNumber(city)]);
  const [starts, setStarts] = useState("15:00");
  const [ends, setEnds] = useState("18:00");
  const [message, setMessage] = useState<string | null>(null);
  const pastMidnight = starts >= ends;

  function rule(): PriceRule {
    const name = label.trim();
    if (when === "now") {
      const start = new Date(), end = new Date(start.getTime() + hours * 3600_000);
      return { pub_id: pubId, label: name, discount_percent: discount, days: [todayNumber(city)], starts_at: hhmm(city, start), ends_at: hhmm(city, end), active: true, expires_at: end.toISOString() };
    }
    if (when === "today") {
      // ends at the chosen time in the city (tomorrow morning if it runs past midnight)
      const [h, m] = ends.split(":").map(Number);
      const now = cityClock(city).minutes;
      const until = (h * 60 + m - now + 1440) % 1440;
      const end = new Date(Date.now() + until * 60_000);
      return { pub_id: pubId, label: name, discount_percent: discount, days: [todayNumber(city)], starts_at: `${starts}:00`, ends_at: `${ends}:00`, active: true, expires_at: end.toISOString() };
    }
    return { pub_id: pubId, label: name, discount_percent: discount, days: [...days].sort(), starts_at: `${starts}:00`, ends_at: `${ends}:00`, active: true };
  }
  async function save() {
    try { await addDeal(rule()); onDone(true); } catch (e) { setMessage(serverMessage(e, "Couldn't save that deal.")); }
  }

  return (
    <div className="form deal-editor" aria-label="New deal">
      <label>Name<input value={label} onChange={(e) => setLabel(e.target.value)} maxLength={40} /></label>
      <label>Discount: {discount}% off<input type="range" min={5} max={50} step={5} value={discount} onChange={(e) => setDiscount(Number(e.target.value))} /></label>
      <Segmented label="When" value={when} onChange={setWhen} options={[{ label: "Right now", value: "now" }, { label: "Later today", value: "today" }, { label: "Every week", value: "weekly" }]} />
      {when === "now" ? (
        <label>For {hours} hour{hours === 1 ? "" : "s"}<input type="range" min={1} max={6} value={hours} onChange={(e) => setHours(Number(e.target.value))} /></label>
      ) : (
        <>
          {when === "weekly" && (
            <div className="chips wrap" role="group" aria-label="Days">
              {DAY_NAMES.map((d, i) => (
                <button key={d} type="button" className={`fchip${days.includes(i + 1) ? " on" : ""}`} aria-pressed={days.includes(i + 1)}
                  onClick={() => setDays(days.includes(i + 1) ? days.filter((x) => x !== i + 1) : [...days, i + 1])}>{d}</button>
              ))}
            </div>
          )}
          <div className="two"><label>Starts<input type="time" value={starts} onChange={(e) => setStarts(e.target.value)} /></label>
            <label>Ends<input type="time" value={ends} onChange={(e) => setEnds(e.target.value)} /></label></div>
          {pastMidnight && <p className="muted small">This deal runs past midnight.</p>}
        </>
      )}
      <div className="actions">
        <button className="primary inline" disabled={!label.trim() || (when === "weekly" && !days.length)} onClick={save}>Save deal</button>
        <button className="link" onClick={() => onDone(false)}>Cancel</button>
      </div>
      {message && <p className="error">{message}</p>}
    </div>
  );
}
