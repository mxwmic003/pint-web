import { supabase } from "./supabase";
import { LIVE_SQL } from "../config";
import { cityClock, comparePrice, LONDON, type City } from "./city";

// Pubs, their drinks, features, ratings and deals: the same tables and functions as the app (Database.swift,
// PubFeatures.swift, RatingsData.swift, Deals.swift). Pubs never send the owner's account id (on_pint_trader instead).
export const PUB_COLUMNS =
  "id, name, area, latitude, longitude, on_pint_trader, address, closed_until, opening_schedule, " +
  "drinks(id, name, type, price, live_price, source, price_checked_at, reporters, available, ai_confidence, source_url" +
  // A drink's own size (42a; null = the city's size): only asked for where 42a has run, or live would refuse the query
  (LIVE_SQL.capeTown ? ", serving_ml)" : ")");

export type OpeningSchedule = Record<string, string[][]>;
export interface DrinkRow {
  id: number; name: string; type: string; price: number; live_price: number | null; source: string | null;
  price_checked_at: string | null; reporters: number | null; available: boolean | null; ai_confidence: string | null;
  source_url: string | null;
  /** The size this price is for, in ml (42a). Missing or null = the city's size (568 London, 500 Cape Town) */
  serving_ml?: number | null;
}
export interface Pub {
  id: number; name: string; area: string; latitude: number; longitude: number; on_pint_trader: boolean | null;
  address: string | null; closed_until: string | null; opening_schedule: OpeningSchedule | null; drinks: DrinkRow[];
}

const tidy = (p: Pub): Pub => ({ ...p, drinks: [...(p.drinks ?? [])].sort((a, b) => a.id - b.id) });

/** Pubs inside a box (the app loads 500 at a time the same way) */
export type Box = { minLat: number; maxLat: number; minLng: number; maxLng: number };

// Your location stays in the browser: pubs are always asked for in fixed grid cells (about 2 km square), never in a
// box centred on you, so the server (and anything in between) can't work out where you are from the request.
// The list is then narrowed to the box here, in the browser.
export const CELL_LAT = 0.02, CELL_LNG = 0.03;
const edge = (v: number) => Number(v.toFixed(4));
/** The grid cells that cover a box (at most 16; a bigger box is asked for as one snapped box) */
export function cellsFor(box: Box): Box[] {
  const lat0 = Math.floor(box.minLat / CELL_LAT), lat1 = Math.ceil(box.maxLat / CELL_LAT);
  const lng0 = Math.floor(box.minLng / CELL_LNG), lng1 = Math.ceil(box.maxLng / CELL_LNG);
  if ((lat1 - lat0) * (lng1 - lng0) > 16) {
    return [{ minLat: edge(lat0 * CELL_LAT), maxLat: edge(lat1 * CELL_LAT), minLng: edge(lng0 * CELL_LNG), maxLng: edge(lng1 * CELL_LNG) }];
  }
  const cells: Box[] = [];
  for (let a = lat0; a < lat1; a++) for (let b = lng0; b < lng1; b++) {
    cells.push({ minLat: edge(a * CELL_LAT), maxLat: edge((a + 1) * CELL_LAT), minLng: edge(b * CELL_LNG), maxLng: edge((b + 1) * CELL_LNG) });
  }
  return cells;
}

async function fetchCell(cell: Box): Promise<Pub[]> {
  const { data, error } = await supabase.from("pubs").select(PUB_COLUMNS)
    .gte("latitude", cell.minLat).lt("latitude", cell.maxLat).gte("longitude", cell.minLng).lt("longitude", cell.maxLng)
    .limit(1000);
  if (error) throw error;
  return (data as unknown as Pub[]).map(tidy);
}

/** The pubs in a box, asked for by grid cell (see above) */
export async function fetchPubsIn(box: Box): Promise<Pub[]> {
  const found = (await Promise.all(cellsFor(box).map(fetchCell))).flat();
  const inBox = (p: Pub) => p.latitude >= box.minLat && p.latitude <= box.maxLat && p.longitude >= box.minLng && p.longitude <= box.maxLng;
  return [...new Map(found.filter(inBox).map((p) => [p.id, p])).values()];
}

/** Search a city's pubs by name ("red lion") */
export async function searchPubs(text: string, city: City): Promise<Pub[]> {
  // % and _ are wildcards to the database: take them out; brackets and commas are fine ("The Lamplighter (test)")
  const safe = text.replace(/[%_\\]/g, "").trim();
  const { data, error } = await supabase.from("pubs").select(PUB_COLUMNS).ilike("name", `%${safe}%`)
    .gte("latitude", city.min_lat).lte("latitude", city.max_lat).gte("longitude", city.min_lng).lte("longitude", city.max_lng)
    .order("name").limit(50);
  if (error) throw error;
  return (data as unknown as Pub[]).map(tidy);
}

export async function fetchPub(id: number): Promise<Pub | null> {
  const { data, error } = await supabase.from("pubs").select(PUB_COLUMNS).eq("id", id).maybeSingle();
  if (error) throw error;
  return data ? tidy(data as unknown as Pub) : null;
}

/** Several pubs by id in one request (Popular near you, 46b); the order is the caller's */
export async function fetchPubsById(ids: number[]): Promise<Pub[]> {
  if (ids.length === 0) return [];
  const { data, error } = await supabase.from("pubs").select(PUB_COLUMNS).in("id", ids);
  if (error) throw error;
  return (data as unknown as Pub[]).map(tidy);
}

/** Every pub's position in the city (no drinks), for the Map's bubbles when zoomed out */
export interface PubPoint { id: number; latitude: number; longitude: number }
export async function fetchPubPoints(city: City): Promise<PubPoint[]> {
  const all: PubPoint[] = [];
  for (;;) {
    const { data, error } = await supabase.from("pubs").select("id, latitude, longitude")
      .gte("latitude", city.min_lat).lte("latitude", city.max_lat).gte("longitude", city.min_lng).lte("longitude", city.max_lng)
      .order("id").range(all.length, all.length + 999);
    if (error) throw error;
    all.push(...(data as PubPoint[]));
    if (data.length < 1000 || all.length >= 20_000) return all;
  }
}

/** Every pub's neighbourhood and postcode district in the city, for finding an area by name (the app's PubPoints) */
export interface AreaPoint { neighbourhood: string | null; postcode_district: string | null }
export async function fetchAreaPoints(city: City): Promise<AreaPoint[]> {
  const all: AreaPoint[] = [];
  for (;;) {
    const { data, error } = await supabase.from("pubs").select("neighbourhood, postcode_district")
      .gte("latitude", city.min_lat).lte("latitude", city.max_lat).gte("longitude", city.min_lng).lte("longitude", city.max_lng)
      .order("id").range(all.length, all.length + 999);
    if (error) throw error;
    all.push(...(data as AreaPoint[]));
    if (data.length < 1000 || all.length >= 20_000) return all;
  }
}

/** Neighbourhoods and postcode districts whose name contains the text ("clap" finds Clapham, "sw4" finds SW4), with how
 *  many pubs each has; names starting with the text first, then most pubs (the app's areas(matching:)). */
export function areasMatching(points: AreaPoint[], text: string, limit = 12): { name: string; pubs: number }[] {
  const q = text.trim().toLowerCase();
  if (!q) return [];
  const counts = new Map<string, number>();
  for (const p of points) {
    for (const name of [p.neighbourhood, p.postcode_district]) {
      if (name && name.toLowerCase().includes(q)) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }
  const starts = (n: string) => n.toLowerCase().split(/[\s-]+/).some((w) => w.startsWith(q)) || n.toLowerCase().startsWith(q);
  return [...counts].map(([name, pubs]) => ({ name, pubs }))
    .sort((a, b) => Number(starts(b.name)) - Number(starts(a.name)) || b.pubs - a.pubs || a.name.localeCompare(b.name)).slice(0, limit);
}

// MARK: drinks (the app's Drink rules)
export const livePrice = (d: DrinkRow) => d.live_price ?? d.price;
export const isDeal = (d: DrinkRow) => livePrice(d) < d.price - 0.001;
export const featured = (p: Pub): DrinkRow | undefined => p.drinks[0];
/** The price used to compare and rank drinks: at the city's compare size (500 ml in Cape Town, 42a). In London every
 *  price is a pint, so this is just the price */
export const rankPrice = (d: DrinkRow, city: City) => (city.id === LONDON ? livePrice(d) : comparePrice(livePrice(d), d.serving_ml, city));
/** The bounty map (27a): no price checked here in 30 days, so a report or photo earns double Price Scout points */
/** What an unpriced pub says wherever it shows (PARITY gap 12, Michael 13 Dec: never a blank; the same words as the app).
 *  An unpriced pub is always a bounty (no price checked in 30 days), so a report earns double Price Scout points. */
export const NO_PRICE_YET = "No price yet: be the first (×2 points)";

export const isBounty = (p: { drinks: { price: number | null; price_checked_at: string | null }[] }, now = Date.now()) =>
  !p.drinks.some((d) => d.price != null && d.price_checked_at != null && Date.parse(d.price_checked_at) > now - 30 * 86_400_000);

export const isStale = (d: DrinkRow, now = Date.now()) => !!d.price_checked_at && new Date(d.price_checked_at).getTime() < now - 30 * 86_400_000;

export function trustLine(d: DrinkRow): string {
  if (d.source === "drinker" && (d.reporters ?? 0) > 1) return `Confirmed by ${d.reporters} drinkers`;
  if (d.source === "scraped" && d.ai_confidence === "low") return "From the pub's website, unconfirmed";
  return d.source === "pub" ? "Confirmed by the pub" : d.source === "scraped" ? "From the pub's website"
    : d.source === "drinker" ? "Reported by a drinker" : "Sample price";
}

/** Reliable / Likely / Unconfirmed, exactly like the app's confidence score */
export function confidenceLevel(d: DrinkRow, now = Date.now()): "Reliable" | "Likely" | "Unconfirmed" {
  let score: number;
  switch (d.source) {
    case "pub": score = 90; break;
    case "scraped": score = d.ai_confidence === "low" ? 30 : d.ai_confidence === "medium" ? 55 : 75; break;
    case "drinker": score = Math.min(40 + 15 * Math.max((d.reporters ?? 0) - 1, 0), 85); break;
    default: score = 10;
  }
  const daysOld = Math.floor((now - new Date(d.price_checked_at ?? now).getTime()) / 86_400_000);
  if (daysOld > 7) score -= daysOld - 7;
  score = Math.max(score, 5);
  return score >= 70 ? "Reliable" : score >= 45 ? "Likely" : "Unconfirmed";
}

// MARK: opening hours (the app's Pub.isOpen, in the city's time zone)
const DAYS = ["su", "mo", "tu", "we", "th", "fr", "sa"];
const mins = (hhmm: string) => { const [h, m] = hhmm.split(":").map(Number); return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null; };
export const isClosedTonight = (p: Pub, now = Date.now()) => !!p.closed_until && new Date(p.closed_until).getTime() > now;

/** Open now by its OpenStreetMap hours (null = we don't know its hours). "Closed tonight" always wins. */
export function isOpen(p: Pub, city: City, date = new Date()): boolean | null {
  if (isClosedTonight(p, date.getTime())) return false;
  if (!p.opening_schedule) return null;
  const { weekday, minutes } = cityClock(city, date);
  const openOn = (day: number, minute: number) => (p.opening_schedule![DAYS[(day + 7) % 7]] ?? []).some((r) => {
    const start = r.length === 2 ? mins(r[0]) : null, end = r.length === 2 ? mins(r[1]) : null;
    return start != null && end != null && minute >= start && minute < end;
  });
  // today's hours, or last night's that run past midnight
  return openOn(weekday, minutes) || openOn(weekday - 1, minutes + 24 * 60);
}

/** Distance in metres */
export function metres(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const r = 6_371_000, rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad, dLng = (bLng - aLng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * r * Math.asin(Math.sqrt(h));
}
export const distanceText = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m away` : `${(m / 1000).toFixed(1)} km away`);

// MARK: features (step 15) and ratings (step 14)
export interface FeatureInfo { key: string; label: string; question: string; grp: string; kind: string; icon: string; sort: number; ask: boolean }
export interface FeatureState { pub_id: number; key: string; value: boolean | null; status: string | null; source: string | null; yes: number; no: number; rating: number | null; ratings: number }
export const FEATURE_GROUPS = ["Outside", "Food & drink", "Access & toilets", "Games & entertainment", "Practical", "Character"];
export const isConfirmed = (s: FeatureState) => s.status === "confirmed" || s.status === "worked_out";

export async function fetchFeatureList(): Promise<FeatureInfo[]> {
  const { data, error } = await supabase.from("pub_feature_list").select().order("sort");
  if (error) throw error;
  return data as FeatureInfo[];
}

/** Each pub's features: pub id -> key -> state */
export async function fetchFeatureStates(pubIds: number[]): Promise<Record<number, Record<string, FeatureState>>> {
  const out: Record<number, Record<string, FeatureState>> = {};
  for (const id of pubIds) out[id] = {};
  for (let i = 0; i < pubIds.length; i += 200) {
    const batch = pubIds.slice(i, i + 200);
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase.from("pub_feature_status").select().in("pub_id", batch).range(from, from + 999);
      if (error) throw error;
      for (const row of data as FeatureState[]) out[row.pub_id][row.key] = row;
      if (data.length < 1000) break;
    }
  }
  return out;
}

export interface RatingPin { pub_id: number; pub_score: number | null; drinks: Record<string, number>; well_kept: boolean }
export async function fetchRatingPins(pubIds: number[]): Promise<Record<number, RatingPin>> {
  const out: Record<number, RatingPin> = {};
  for (let i = 0; i < pubIds.length; i += 200) {
    const { data, error } = await supabase.rpc("rating_pins", { p_pub_ids: pubIds.slice(i, i + 200) });
    if (error) throw error;
    for (const pin of (data ?? []) as RatingPin[]) out[pin.pub_id] = pin;
  }
  return out;
}

export interface PubScores {
  min_raters: number;
  pub: { score: number | null; raters: number; verified: number; service: number | null; atmosphere: number | null; value: number | null } | null;
  drinks: { drink: string; score: number; raters: number; verified: number; tags: { tag: string; pct: number }[] }[];
}
export async function fetchPubScores(pubId: number): Promise<PubScores> {
  const { data, error } = await supabase.rpc("pub_rating_scores", { p_pub_id: pubId });
  if (error) throw error;
  return data as PubScores;
}

/** A drinker's answer to a quick question: yes/no, or a score out of 10 (clean toilets) */
export async function answerFeature(pubId: number, key: string, answer: { yes?: boolean; score?: number }) {
  const { error } = await supabase.rpc("answer_pub_feature", { p_pub_id: pubId, p_key: key, p_answer: answer.yes ?? null, p_rating: answer.score ?? null });
  if (error) throw error;
}
/** Which questions this drinker has answered at a pub (their own answers only, by row level security) */
export async function fetchMyAnswers(pubId: number): Promise<Set<string>> {
  const { data, error } = await supabase.from("pub_feature_votes").select("key").eq("pub_id", pubId);
  if (error) return new Set();
  return new Set((data as { key: string }[]).map((r) => r.key));
}

// MARK: deals (price_rules)
export interface PriceRule {
  id?: number; pub_id: number; label: string; discount_percent: number; days: number[]; starts_at: string; ends_at: string;
  active: boolean; expires_at?: string | null;
}
export async function fetchDeals(pubId: number): Promise<PriceRule[]> {
  const { data, error } = await supabase.from("price_rules").select().eq("pub_id", pubId)
    .or(`expires_at.is.null,expires_at.gt.${new Date().toISOString()}`).order("starts_at");
  if (error) throw error;
  return data as PriceRule[];
}
const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const dealTitle = (r: PriceRule) => `${r.label}: ${Math.trunc(r.discount_percent)}% off`;
export function dealSchedule(r: PriceRule): string {
  const days = r.expires_at ? "One-off" : r.days.length === 7 ? "Every day" : [...r.days].sort().map((d) => DAY_NAMES[d - 1]).join(", ");
  return `${days} · ${r.starts_at.slice(0, 5)}–${r.ends_at.slice(0, 5)}`;
}

// MARK: report a price (signed in)
export const DRINK_TYPES = ["Lager", "Ale", "Pale Ale", "IPA", "Stout", "Cider", "Alcohol-free"];
/** servingMl: Cape Town's "Size" (42a); London sends none, exactly as today */
export async function reportPrice(pubId: number, drinkName: string, drinkType: string, price: number, servingMl?: number) {
  const { error } = await supabase.from("price_reports").insert({ pub_id: pubId, drink_name: drinkName, drink_type: drinkType, price, ...(servingMl ? { serving_ml: servingMl } : {}) });
  if (error) throw error;
}
export async function fetchCatalogue(): Promise<{ name: string; type: string }[]> {
  const { data, error } = await supabase.from("drink_catalogue").select("name, type").order("popularity", { ascending: false }).limit(400);
  if (error) return [];
  return data as { name: string; type: string }[];
}

// MARK: pub owners (minus Stripe and pint sales, which stay in the app)
export async function fetchMyPubIds(): Promise<number[]> {
  const { data, error } = await supabase.rpc("my_pub_ids");
  if (error) return [];
  return (data ?? []) as number[];
}
export async function setPubClosed(pubId: number, closed: boolean) {
  const { error } = await supabase.rpc("set_pub_closed", { p_pub_id: pubId, p_closed: closed });
  if (error) throw error;
}
export async function setDrinkAvailable(drinkId: number, available: boolean) {
  const { error } = await supabase.rpc("set_drink_available", { p_drink_id: drinkId, p_available: available });
  if (error) throw error;
}
export async function setOwnerFeatures(pubId: number, values: Record<string, boolean | null>) {
  const { error } = await supabase.rpc("set_pub_features", { p_pub_id: pubId, p_values: values });
  if (error) throw error;
}
/** Saves one drink's normal price; false if this account may not change it */
export async function saveDrinkPrice(drinkId: number, price: number): Promise<boolean> {
  const { data, error } = await supabase.from("drinks").update({ price }).eq("id", drinkId).select("id");
  if (error) throw error;
  return (data ?? []).length > 0;
}
export async function addDeal(rule: PriceRule) {
  const { error } = await supabase.from("price_rules").insert(rule);
  if (error) throw error;
}
export async function setDealActive(id: number, active: boolean) {
  const { error } = await supabase.from("price_rules").update({ active }).eq("id", id);
  if (error) throw error;
}
export async function deleteDeal(id: number) {
  const { error } = await supabase.from("price_rules").delete().eq("id", id);
  if (error) throw error;
}

/** A drinker reports a problem with a pub (25a): closed for good, a duplicate, in the wrong place, other. 10 a day. */
export async function reportPub(pubId: number, kind: "closed" | "duplicate" | "wrong_place" | "other", note: string | null): Promise<string> {
  const { data, error } = await supabase.rpc("report_pub", { p_pub_id: pubId, p_kind: kind, p_note: note });
  if (error) throw error;
  return String(data);
}

/** Every area label in the city ("Borough · SE1"), with how many pubs each has: the home-area list (matched locally) */
export async function fetchAreaLabels(city: City): Promise<{ label: string; pubs: number }[]> {
  const counts = new Map<string, number>();
  for (let from = 0; from < 20_000; from += 1000) {
    const { data, error } = await supabase.from("pubs").select("area")
      .gte("latitude", city.min_lat).lte("latitude", city.max_lat).gte("longitude", city.min_lng).lte("longitude", city.max_lng)
      .not("area", "is", null).order("id").range(from, from + 999);
    if (error) throw error;
    for (const r of data as { area: string }[]) counts.set(r.area, (counts.get(r.area) ?? 0) + 1);
    if (data.length < 1000) break;
  }
  return [...counts].map(([label, pubs]) => ({ label, pubs }));
}

/** Area labels matching what's typed: any word starting with it first ("bor" finds "Borough · SE1"), then anywhere */
export function labelsMatching(labels: { label: string; pubs: number }[], text: string, limit = 8): string[] {
  const q = text.trim().toLowerCase();
  if (!q) return [];
  const starts = (l: string) => l.toLowerCase().split(/[\s·,-]+/).some((w) => w.startsWith(q)) || l.toLowerCase().startsWith(q);
  return labels.filter((l) => l.label.toLowerCase().includes(q))
    .sort((a, b) => Number(starts(b.label)) - Number(starts(a.label)) || b.pubs - a.pubs || a.label.localeCompare(b.label))
    .slice(0, limit).map((l) => l.label);
}

/** Some pubs by id, in the order given (the app's fetchCheapestPubs reads the pubs after cheapest_pubs_for) */
export async function fetchPubsByIds(ids: number[]): Promise<Pub[]> {
  if (!ids.length) return [];
  const { data, error } = await supabase.from("pubs").select(PUB_COLUMNS).in("id", ids);
  if (error) throw error;
  const byId = new Map((data as unknown as Pub[]).map((p) => [p.id, tidy(p)]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}
