import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../lib/auth";
import { cityClock, money, useCity, type City } from "../lib/city";
import {
  addDeal, dealSchedule, dealTitle, deleteDeal, FEATURE_GROUPS, fetchDeals, fetchFeatureStates, fetchPub,
  isClosedTonight, saveDrinkPrice, setDealActive, setDrinkAvailable, setOwnerFeatures, setPubClosed, type PriceRule,
} from "../lib/pubs";
import { featureIcon } from "../lib/filters";
import { useFeatureList } from "../lib/pubHooks";
import { serverMessage } from "../lib/sim";
import { Card, PageHeader, Segmented } from "../components/PageHeader";
import { Toggle } from "../components/Toggle";
import { TwoStepGate } from "../components/TwoStepGate";
import { LIVE_SQL, SITE_URL } from "../config";
import {
  addScreening, fetchMyPubRoles, fetchOwnerScreenings, fetchPintsToServe, leavePub, removeScreening, roleName, type PubRole,
} from "../lib/portal";
import { SPORTS, sportIcon, when, type Screening } from "../lib/matchday";
import { SkeletonCard, SkeletonRows } from "../components/Skeleton";
import { Icon } from "../components/k/Icon";
import { toast } from "../lib/toast";

/** Me > Manage my pubs (the app's MyPubsView, behind the two-step gate): the pubs this account owns or manages */
export function MyPubsPage() {
  const { session } = useAuth();
  const roles = useMyPubRoles();
  const managed = (roles.data ?? []).filter((r) => r.role !== "staff");
  return (
    <div className="stack">
      <PageHeader title="Manage my pubs" back="/account" backLabel="Me" />
      {!session ? <p><Link to="/account">Sign in</Link> first.</p> : (
        <TwoStepGate>
          {roles.isPending ? <SkeletonRows rows={2} badge={false} right={false} /> : managed.length ? (
            <Card subtitle="For pub owners and managers: prices, deals, games shown, staff and your weekly report.">
              <ul className="rows">
                {managed.map((p) => (
                  <li key={p.pub_id}><Link className="row link-row" to={`/account/pubs/${p.pub_id}`}>
                    <span className="row-title">{p.pub_name}{p.role === "manager" && <span className="muted small block">Manager</span>}</span>
                    <span className="chev" aria-hidden="true">›</span></Link></li>
                ))}
              </ul>
            </Card>
          ) : <p className="muted" data-testid="no-pubs">This account doesn't manage any pubs.</p>}
        </TwoStepGate>
      )}
    </div>
  );
}

/** The table-talker as a PDF file, made on this device (src/lib/tableTalker.ts), QR to the bar's page on the website */
async function downloadTalker(pubId: number, pubName: string) {
  const { tableTalkerPdf, talkerFileName } = await import("../lib/tableTalker");
  const pdf = tableTalkerPdf({ pubName, url: `${SITE_URL}#/prices/pub/${pubId}`, contact: __OWNER_CONTACT__ });
  const href = URL.createObjectURL(new Blob([pdf as BlobPart], { type: "application/pdf" }));
  const a = document.createElement("a");
  a.href = href;
  a.download = talkerFileName(pubName);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 60_000);
}

export function useMyPubRoles() {
  const { session } = useAuth();
  return useQuery({ queryKey: ["my_pub_roles", session?.user.id], queryFn: fetchMyPubRoles, enabled: !!session && LIVE_SQL.pubPortal });
}

// Manage one pub (the app's ManagePubView, minus Stripe, limited offers, market pricing and app sales, still in the app).
// Owners and managers get the whole page behind the two-step gate; staff get the bar view.
export function OwnerPage() {
  const id = Number(useParams().id);
  const { session } = useAuth();
  const roles = useMyPubRoles();
  const role = roles.data?.find((r) => r.pub_id === id)?.role;
  if (!session) return <><PageHeader title="Your pub" back="/account" backLabel="Me" /><p><Link to="/account">Sign in</Link> first.</p></>;
  if (roles.isPending) return <><PageHeader title="Your pub" back="/account" backLabel="Me" /><SkeletonCard cards={2} /></>;
  if (!role) return <><PageHeader title="Your pub" back="/account" backLabel="Me" /><p className="muted">This account doesn't manage that pub.</p></>;
  if (role === "staff") return <StaffPubView pubId={id} />;
  return <TwoStepGate><ManagePub id={id} role={role} /></TwoStepGate>;
}

function ManagePub({ id, role }: { id: number; role: PubRole }) {
  const { city } = useCity();
  const queryClient = useQueryClient();
  const pub = useQuery({ queryKey: ["pub", id], queryFn: () => fetchPub(id) });
  const rules = useQuery({ queryKey: ["deals", id], queryFn: () => fetchDeals(id) });
  const toServe = useQuery({ queryKey: ["to_serve", id], queryFn: () => fetchPintsToServe(id) });
  const [prices, setPrices] = useState<Record<number, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [toDelete, setToDelete] = useState<number | null>(null);

  useEffect(() => {
    if (pub.data) setPrices(Object.fromEntries(pub.data.drinks.map((d) => [d.id, d.price.toFixed(2)])));
  }, [pub.data]);

  if (pub.isPending) return <><PageHeader title="Your pub" back="/account/pubs" backLabel="My pubs" /><SkeletonCard cards={2} /></>;
  if (!pub.data) return <><PageHeader title="Your pub" back="/account/pubs" backLabel="My pubs" /><p className="muted">Couldn't load this pub.</p></>;
  const p = pub.data;
  const refresh = () => { queryClient.invalidateQueries({ queryKey: ["pub", id] }); queryClient.invalidateQueries({ queryKey: ["deals", id] }); };
  const act = async (f: () => Promise<unknown>, done?: string) => {
    try { await f(); setMessage(null); if (done) toast(done); refresh(); } catch (e) { setMessage(serverMessage(e, "Couldn't save that. Please try again.")); }
  };
  const priceOk = (v: string) => Number(v) >= city.price_min && Number(v) <= city.price_max;

  async function savePrices() {
    for (const d of p.drinks) {
      const v = prices[d.id];
      if (v == null || Number(v) === d.price) continue;
      if (!priceOk(v)) { setMessage(`${d.name}: prices are between ${money(city.price_min, city)} and ${money(city.price_max, city)}.`); return; }
      if (!(await saveDrinkPrice(d.id, Math.round(Number(v) * 100) / 100))) { setMessage(`You don't have permission to change ${d.name}.`); return; }
    }
    setMessage(null); toast("Saved ✓");
    refresh();
  }

  return (
    <div className="stack">
      <PageHeader title={p.name} back="/account/pubs" backLabel="My pubs" />
      {message && <p className="notice small" role="status">{message}</p>}
      {role === "manager" && <p className="muted small">You're a manager here: prices, deals, games and staff. Payouts stay with the owner.</p>}

      <Card title="Tonight" subtitle="Switch off a pint that's run out, or mark yourself closed. App sales stop straight away, and drinkers holding those pints can swap, take credit or refund themselves in the app. Closing also gives everyone's pints an extra day.">
        {toServe.data != null && <p className="k-to-serve" data-testid="owner-to-serve">{toServe.data} {toServe.data === 1 ? "pint" : "pints"} to serve</p>}
        <Toggle label="🌙 Closed tonight" checked={isClosedTonight(p)} onChange={(v) => act(() => setPubClosed(p.id, v), v ? "Marked closed tonight." : "Open again.")} />
        {p.drinks.map((d) => (
          <Toggle key={d.id} label={`${d.name} in stock`} checked={d.available !== false} onChange={(v) => act(() => setDrinkAvailable(d.id, v))} />
        ))}
      </Card>

      <OwnerFeatures pubId={p.id} onMessage={setMessage} />

      <Card title="Staff and managers" subtitle="Invite bar staff to scan pints on their own account. They never see sales or payouts.">
        <Link className="row link-row" to={`/account/pubs/${p.id}/team`} data-testid="manage-team"><span className="row-title">👥 Staff and managers</span><span className="chev" aria-hidden="true">›</span></Link>
      </Card>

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

      <Card title="Weekly report" subtitle="Sales, ratings, prices and visitors, week by week. Visitor numbers only from 5 up, so nobody can be picked out.">
        <Link className="row link-row" to={`/account/pubs/${p.id}/report`} data-testid="owner-week-report"><span className="row-title">📊 Weekly report</span><span className="chev" aria-hidden="true">›</span></Link>
      </Card>

      <Card title="Table talker" subtitle="An A6 card for your tables: your prices are on Pint Trader, with a QR code to this bar's page so drinkers can check a price or report one. Print it at actual size (100%).">
        <button type="button" className="secondary-button" data-testid="owner-table-talker" onClick={() => downloadTalker(p.id, p.name)}>⬇ Download the table talker (PDF)</button>
      </Card>

      <OwnerGames pubId={p.id} />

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
        {adding ? <DealEditor pubId={p.id} onDone={(saved) => { setAdding(false); if (saved) { toast("Deal added."); refresh(); } }} />
          : <button className="secondary" onClick={() => setAdding(true)}>＋ Add a deal</button>}
      </Card>

      {/* PARITY GAP 6 (PARITY.md): Stripe payouts, app sales, limited offers and market pricing are still app-only */}
      <p className="muted small note">{role === "owner" ? "Getting paid (Stripe), app sales, limited offers and market pricing are in the iPhone app." : "App sales, limited offers and market pricing are in the iPhone app."}</p>
    </div>
  );
}

/** Staff at the bar (the app's Staff mode, minus the scanner): tonight's pints to serve and what's out of stock. Scanning is in the app. */
function StaffPubView({ pubId }: { pubId: number }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const roles = useMyPubRoles();
  const row = roles.data?.find((r) => r.pub_id === pubId);
  const toServe = useQuery({ queryKey: ["to_serve", pubId], queryFn: () => fetchPintsToServe(pubId), refetchInterval: 60_000 });
  const pub = useQuery({ queryKey: ["pub", pubId], queryFn: () => fetchPub(pubId) });
  const [message, setMessage] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  async function stock(drinkId: number, on: boolean) {
    try { await setDrinkAvailable(drinkId, on); setMessage(null); await queryClient.invalidateQueries({ queryKey: ["pub", pubId] }); }
    catch (e) { setMessage(serverMessage(e, "Couldn't save that. Please try again.")); }
  }
  async function leave() {
    try { await leavePub(pubId); await queryClient.invalidateQueries({ queryKey: ["my_pub_roles"] }); navigate("/account/work"); }
    catch (e) { setMessage(serverMessage(e, "Couldn't leave the team. Please try again.")); }
  }

  return (
    <div className="stack">
      <PageHeader title={row?.pub_name ?? "Your pub"} back="/account/work" backLabel="Work at a pub" />
      <section className="card k-staff-hero" aria-label="Staff">
        <span className="k-label">STAFF · {roleName(row?.role ?? "staff").toUpperCase()}</span>
        {toServe.data != null && <p className="k-to-serve" data-testid="staff-to-serve">{toServe.data} {toServe.data === 1 ? "pint" : "pints"} to serve</p>}
        <p className="muted small">Scan pints in the iPhone app: Me › Work at a pub › Staff mode. Scanning needs a connection: the server checks every pint.</p>
      </section>
      <Card title="In stock" subtitle="Switched off = out of stock: drinkers can't buy it, and anyone holding one can swap or get credit.">
        {(pub.data?.drinks ?? []).map((d) => <Toggle key={d.id} label={`${d.name} in stock`} checked={d.available !== false} onChange={(v) => stock(d.id, v)} />)}
      </Card>
      {message && <p className="error" role="alert">{message}</p>}
      {leaving ? (
        <p className="confirm-inline"><span>Leave this pub's team? You'll need a new code to come back.</span>
          <button className="link danger-text" onClick={leave}>Leave</button>
          <button className="link" onClick={() => setLeaving(false)}>Cancel</button></p>
      ) : <button className="link danger-text" onClick={() => setLeaving(true)}>Leave this pub's team</button>}
    </div>
  );
}

/** Games you're showing (the app's OwnerScreeningsSection): drinkers see them on your page, the list and the map */
function OwnerGames({ pubId }: { pubId: number }) {
  const { city } = useCity();
  const games = useQuery({ queryKey: ["owner_screenings", pubId], queryFn: () => fetchOwnerScreenings(pubId) });
  const queryClient = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const reload = () => { queryClient.invalidateQueries({ queryKey: ["owner_screenings", pubId] }); queryClient.invalidateQueries({ queryKey: ["screenings"] }); };
  async function remove(id: number) {
    try { await removeScreening(id); setMessage(null); reload(); } catch (e) { setMessage(serverMessage(e, "Couldn't remove that game.")); }
  }
  return (
    <Card title="Games you're showing" subtitle="Drinkers see these on your page, in the list and on the map (&quot;Match on now&quot;). A deal during the game starts by itself at kick-off.">
      <ul className="rows">
        {(games.data ?? []).map((g) => (
          <li key={g.id} className="row" data-testid="owner-match-row">
            <span className="row-title"><Icon name={sportIcon(g.sport)} /> {g.title}
              <span className="muted small block">{when(g as unknown as Screening, city.time_zone)}{g.deal_percent != null ? ` · ${Math.round(g.deal_percent)}% off during the game` : ""}</span></span>
            <button className="link danger-text" aria-label={`Remove ${g.title}`} onClick={() => remove(g.id)}>Remove</button>
          </li>
        ))}
      </ul>
      {adding ? <AddGame pubId={pubId} onDone={(saved) => { setAdding(false); if (saved) reload(); }} />
        : <button className="secondary" data-testid="owner-add-match" onClick={() => setAdding(true)}>＋ Add a game you're showing</button>}
      {message && <p className="error" role="alert">{message}</p>}
    </Card>
  );
}

/** Add a game (the app's AddScreeningView). The time is this device's clock, sent as an exact moment. */
function AddGame({ pubId, onDone }: { pubId: number; onDone: (saved: boolean) => void }) {
  const nextHour = () => { const d = new Date(Date.now() + 3600_000); d.setMinutes(0, 0, 0); const z = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}T${z(d.getHours())}:00`; };
  const [title, setTitle] = useState("");
  const [sport, setSport] = useState("football");
  const [starts, setStarts] = useState(nextHour);
  const [minutes, setMinutes] = useState(120);
  const [sound, setSound] = useState<"on" | "off" | "unsaid">("on");
  const [note, setNote] = useState("");
  const [deal, setDeal] = useState(false);
  const [percent, setPercent] = useState(10);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  async function save() {
    setSaving(true);
    try {
      await addScreening({ pubId, title, sport, startsAt: new Date(starts), minutes, sound: sound === "unsaid" ? null : sound === "on", note, dealPercent: deal ? percent : null });
      onDone(true);
    } catch (e) { setMessage(serverMessage(e, "Couldn't add that game.")); }
    setSaving(false);
  }
  return (
    <div className="form" aria-label="Add a game">
      <label>Game<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Arsenal v Spurs" maxLength={80} data-testid="match-title" /></label>
      <label>Sport<select value={sport} onChange={(e) => setSport(e.target.value)}>
        {Object.entries(SPORTS).map(([k, v]) => <option key={k} value={k}>{v.icon} {v.name}</option>)}</select></label>
      <label>Starts<input type="datetime-local" value={starts} onChange={(e) => setStarts(e.target.value)} /></label>
      <label>Lasts {Math.floor(minutes / 60)}h{minutes % 60 ? ` ${minutes % 60}m` : ""}<input type="range" min={30} max={480} step={15} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} /></label>
      <Segmented label="Sound" value={sound} onChange={setSound} options={[{ label: "On", value: "on" }, { label: "Off", value: "off" }, { label: "Not saying", value: "unsaid" }]} />
      <label>Note<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Big screen in the garden" maxLength={120} /></label>
      <Toggle label="A deal during the game" checked={deal} onChange={setDeal} />
      {deal && <label>{percent}% off<input type="range" min={5} max={50} step={5} value={percent} onChange={(e) => setPercent(Number(e.target.value))} /></label>}
      <p className="muted small">Starts by itself at kick-off and ends with the game, like your other deals.</p>
      <div className="actions">
        <button className="primary inline" data-testid="match-save" disabled={saving || title.trim().length < 3 || !starts} onClick={save}>Add</button>
        <button className="link" onClick={() => onDone(false)}>Cancel</button>
      </div>
      {message && <p className="error" role="alert">{message}</p>}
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
                <span><Icon name={featureIcon(f.key)} /> {f.label}</span>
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
