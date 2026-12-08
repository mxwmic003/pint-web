import { supabase } from "./supabase";
import { loadPreferences } from "./preferences";
import { isOpen, metres, type Pub } from "./pubs";
import type { City } from "./city";
import type { FeatureState } from "./pubs";

// "For you" and Ask in plain English (the app's ForYou.swift, 6 Dec). The taste profile lives in THIS browser only and
// is never sent anywhere; picks are worked out here. Asking sends only the words typed, signed in, never the location.

export interface TasteProfile { types: Record<string, number>; features: Record<string, number>; hiddenPubs: number[] }
const KEY = "tasteProfile";
const DRINK_TYPES: Record<string, string> = { Guinness: "Stout", Lager: "Lager", "Pale ale": "Pale Ale", Ale: "Ale", Stout: "Stout", Cider: "Cider", "Alcohol-free": "Alcohol-free" };
const VIBE_FEATURES: Record<string, string> = { "Quiet pub": "quiet", "Beer garden": "beer_garden", "Live sport": "live_sport", "Live music": "live_music", "Quiz night": "quiz", "Dog-friendly": "dog_friendly", "Late night": "late_licence" };

/** The saved profile, or one started from the onboarding answers */
export function loadTaste(): TasteProfile {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const p = JSON.parse(raw); return { types: p.types ?? {}, features: p.features ?? {}, hiddenPubs: p.hiddenPubs ?? [] }; }
  } catch { /* blocked or broken: start again */ }
  const prefs = loadPreferences();
  const t: TasteProfile = { types: {}, features: {}, hiddenPubs: [] };
  for (const d of prefs.drinks) if (DRINK_TYPES[d]) t.types[DRINK_TYPES[d]] = (t.types[DRINK_TYPES[d]] ?? 0) + 1;
  for (const v of prefs.vibes) if (VIBE_FEATURES[v]) t.features[VIBE_FEATURES[v]] = (t.features[VIBE_FEATURES[v]] ?? 0) + 1;
  return t;
}
export function saveTaste(t: TasteProfile) { try { localStorage.setItem(KEY, JSON.stringify(t)); } catch { /* fine */ } }

/** Opening a pub nudges its drink types (+0.1) and features (+0.05) up a little, capped at 3 */
export function noteOpened(t: TasteProfile, pub: Pub, presentFeatures: string[] = []): TasteProfile {
  const n = { ...t, types: { ...t.types }, features: { ...t.features } };
  for (const type of new Set(pub.drinks.map((d) => d.type))) n.types[type] = Math.min(3, (n.types[type] ?? 0) + 0.1);
  for (const k of presentFeatures) n.features[k] = Math.min(3, (n.features[k] ?? 0) + 0.05);
  return n;
}

export interface Pick { pub: Pub; score: number; reasons: string[] }
type Features = Record<number, Record<string, FeatureState>>;
const available = (pub: Pub) => pub.drinks.filter((d) => d.available !== false);

/** Up to 3 open pubs within about 1.5 km, scored on your taste, each with its reasons (like the app) */
export function picks(pubs: Pub[], at: { lat: number; lng: number } | null, t: TasteProfile, features: Features, labels: Record<string, string>, city: City, now = new Date()): Pick[] {
  const out: Pick[] = [];
  for (const pub of pubs) {
    if (t.hiddenPubs.includes(pub.id) || isOpen(pub, city, now) === false) continue;
    let score = 0;
    const reasons: string[] = [];
    const types = new Set(available(pub).map((d) => d.type));
    for (const [type, w] of Object.entries(t.types).sort((a, b) => b[1] - a[1])) {
      if (w > 0 && types.has(type)) { score += w; if (reasons.length < 3) reasons.push(`You like ${type === "Alcohol-free" ? "alcohol-free" : type}`); }
    }
    for (const [key, w] of Object.entries(t.features).sort((a, b) => b[1] - a[1])) {
      if (w > 0 && features[pub.id]?.[key]?.value === true) { score += w; if (reasons.length < 4 && labels[key]) reasons.push(labels[key]); }
    }
    const f = pub.drinks[0];
    if (f && (f.live_price ?? f.price) < f.price - 0.001) { score += 0.5; reasons.push("A deal on now"); }
    if (at) {
      const m = metres(at.lat, at.lng, pub.latitude, pub.longitude);
      if (m >= 1500) continue;
      score -= m / 1500;
      reasons.push(`${Math.max(1, Math.floor(m / 80))} min walk`);
    }
    if (score > 0.3) out.push({ pub, score, reasons });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 3);
}

export interface SearchQuery {
  drink: string | null; drink_type: string | null; max_price: number | null; features: string[]; area: string | null;
  open_now: boolean; sort: "cheapest" | "nearest" | "best_rated" | "none"; summary: string;
}

/** Without AI (guests, or if it fails): the app's keyword rules */
export function keywords(text: string): SearchQuery {
  const t = text.toLowerCase();
  const types: [string, string][] = [["guinness", "Stout"], ["stout", "Stout"], ["porter", "Stout"], ["ipa", "Pale Ale"], ["pale ale", "Pale Ale"],
    ["lager", "Lager"], ["pils", "Lager"], ["bitter", "Ale"], ["ale", "Ale"], ["cider", "Cider"], ["alcohol-free", "Alcohol-free"], ["alcohol free", "Alcohol-free"], ["0.0", "Alcohol-free"]];
  const q: SearchQuery = { drink: null, drink_type: types.find(([w]) => t.includes(w))?.[1] ?? null, max_price: null, features: [], area: null, open_now: false, sort: "none", summary: "" };
  if (t.includes("guinness")) q.drink = "Guinness";
  q.sort = t.includes("cheap") ? "cheapest" : t.includes("best") ? "best_rated" : t.includes("near") ? "nearest" : "none";
  q.open_now = t.includes("open now") || t.includes("tonight");
  const price = t.match(/(under|below|less than) £?(\d+(\.\d+)?)/);
  if (price) q.max_price = Number(price[2]);
  const words: [string, string][] = [["garden", "beer_garden"], ["terrace", "roof_terrace"], ["outside", "outdoor_seating"], ["river", "waterside"], ["canal", "waterside"],
    ["food", "food"], ["roast", "sunday_roast"], ["real ale", "real_ale"], ["dog", "dog_friendly"], ["famil", "family_friendly"], ["step-free", "step_free"],
    ["sport", "live_sport"], ["football", "live_sport"], ["rugby", "live_sport"], ["pool", "pool"], ["darts", "darts"], ["quiz", "quiz"], ["live music", "live_music"],
    ["karaoke", "karaoke"], ["board game", "board_games"], ["late", "late_licence"], ["quiet", "quiet"], ["fire", "fireplace"], ["historic", "historic"], ["wifi", "wifi"], ["wi-fi", "wifi"]];
  q.features = [...new Set(words.filter(([w]) => t.includes(w)).map(([, k]) => k))].sort();
  const area = t.match(/\b(in|near|around) ([a-z0-9' -]+)$/);
  if (area && !["me", "here", "now"].includes(area[2].trim())) q.area = area[2].trim().replace(/\b\w/g, (c) => c.toUpperCase());
  q.summary = [q.drink_type, q.max_price != null ? `under £${q.max_price.toFixed(2)}` : null, q.area, ...q.features.map((f) => f.replace(/_/g, " "))].filter(Boolean).join(" · ") || text;
  return q;
}

/** Signed in: parse-search (Claude Haiku) turns the words into a query. Only {text} is sent: no location, no profile.
 *  The same words again in this visit are answered here, without asking the server (it has its own cache too). */
const understood = new Map<string, SearchQuery>();
export async function understand(text: string, cityId = "london"): Promise<SearchQuery> {
  const key = `${cityId}|${text.toLowerCase().replace(/\s+/g, " ").trim()}`;
  const known = understood.get(key);
  if (known) return known;
  const { data, error } = await supabase.functions.invoke("parse-search", { body: { text, city: cityId } });   // the city's id, never a location
  if (error) {
    const body = await (error as { context?: Response }).context?.json?.().catch(() => null);
    const status = (error as { context?: Response }).context?.status;
    throw new Error(body?.error ?? (status === 429 ? "That's today's AI searches used up. The filters still work." : "Couldn't understand that. Try other words."));
  }
  const q = (data as { query: SearchQuery }).query;
  understood.set(key, q);
  return q;
}

/** Run a query over the pubs already loaded, here in the browser (like the app's ForYou.run) */
export function runQuery(q: SearchQuery, pubs: Pub[], at: { lat: number; lng: number } | null, features: Features, city: City, pubScore: (id: number) => number = () => 0): Pub[] {
  const matches = (pub: Pub) => available(pub).filter((d) => (q.drink ? d.name.toLowerCase().includes(q.drink.toLowerCase()) : true) && (q.drink_type ? d.type === q.drink_type : true));
  const found = pubs.filter((pub) => {
    const m = matches(pub);
    if ((q.drink || q.drink_type) && m.length === 0) return false;
    if (q.max_price != null && !(m.length ? m : available(pub)).some((d) => d.price <= q.max_price!)) return false;
    if (q.area && !(pub.area ?? "").toLowerCase().includes(q.area.toLowerCase())) return false;
    if (q.open_now && isOpen(pub, city) === false) return false;
    return q.features.every((k) => features[pub.id]?.[k]?.value === true);
  });
  const cheapest = (pub: Pub) => Math.min(...matches(pub).map((d) => d.price), Infinity);
  if (q.sort === "cheapest") found.sort((a, b) => cheapest(a) - cheapest(b));
  else if (q.sort === "best_rated") found.sort((a, b) => pubScore(b.id) - pubScore(a.id));
  else if (at) found.sort((a, b) => metres(at.lat, at.lng, a.latitude, a.longitude) - metres(at.lat, at.lng, b.latitude, b.longitude));
  return found.slice(0, 30);
}

/** When nothing matches everything: leave out one filter at a time (open now, then each feature, the area, the price,
 *  the exact drink, then the drink type) until something does, and say what was left out. */
export function runRelaxed(q: SearchQuery, pubs: Pub[], at: { lat: number; lng: number } | null, features: Features, city: City,
  pubScore: (id: number) => number = () => 0, label: (feature: string) => string = (f) => f.replace(/_/g, " "),
  money: (v: number) => string = (v) => `£${v.toFixed(2)}`): { pubs: Pub[]; relaxed: string[] } {
  let query: SearchQuery = { ...q, features: [...q.features] };
  const relaxed: string[] = [];
  let found = runQuery(query, pubs, at, features, city, pubScore);
  const steps: (() => string | null)[] = [
    () => (query.open_now ? ((query = { ...query, open_now: false }), "open now") : null),
    ...[...q.features].reverse().map((f) => () => (query.features.includes(f) ? ((query = { ...query, features: query.features.filter((x) => x !== f) }), label(f)) : null)),
    () => (query.area ? ((relaxed.push(`in ${query.area}`)), (query = { ...query, area: null }), null) : null),
    () => (query.max_price != null ? ((relaxed.push(`under ${money(query.max_price)}`)), (query = { ...query, max_price: null }), null) : null),
    () => (query.drink && query.drink_type ? ((relaxed.push(`just ${query.drink}`)), (query = { ...query, drink: null }), null) : null),
    () => (query.drink || query.drink_type ? ((relaxed.push(query.drink ?? query.drink_type!)), (query = { ...query, drink: null, drink_type: null }), null) : null),
  ];
  for (const step of steps) {
    if (found.length) break;
    const before = relaxed.length;
    const word = step();
    if (word) relaxed.push(word);
    if (relaxed.length === before) continue;
    found = runQuery(query, pubs, at, features, city, pubScore);
  }
  return { pubs: found, relaxed: found.length ? relaxed : [] };
}
