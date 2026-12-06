import { useEffect, useState } from "react";
import { isConfirmed, isOpen, type FeatureState, type Pub, type RatingPin } from "./pubs";
import type { City } from "./city";

// The filters (the app's PubFilter): shared by Prices and Map, kept while the site is open in this tab.
export const OPEN_NOW = "open_now";
export const SUN_OUT = "sun_out";
export const MATCH_ON = "match_on"; // Match on now (30a)
export const RATING_PUB = "rating_pub8";
export const RATING_WELL_KEPT = "rating_well_kept";
export const RATING_DRINK = "rating8:";
/** "Sun's out" counts these four only: places you can sit outside */
export const OUTSIDE_KEYS = ["beer_garden", "roof_terrace", "outdoor_seating", "waterside"];

export interface FilterState { selected: string[]; includeUnconfirmed: boolean }
const KEY = "pubFilters";
function load(): FilterState {
  try { return { selected: [], includeUnconfirmed: true, ...JSON.parse(sessionStorage.getItem(KEY) ?? "{}") }; } catch { return { selected: [], includeUnconfirmed: true }; }
}
let state = load();
const listeners = new Set<() => void>();
export function setFilters(next: FilterState) {
  state = next;
  try { sessionStorage.setItem(KEY, JSON.stringify(next)); } catch { /* fine */ }
  listeners.forEach((l) => l());
}
export function toggleFilter(key: string) {
  const on = state.selected.includes(key);
  setFilters({ ...state, selected: on ? state.selected.filter((k) => k !== key) : [...state.selected, key] });
}
export function useFilters(): FilterState {
  const [s, set] = useState(state);
  useEffect(() => { const l = () => set(state); listeners.add(l); l(); return () => { listeners.delete(l); }; }, []);
  return s;
}

export type Match = "no" | "confirmed" | "unconfirmed";
export interface MatchInputs {
  features: Record<number, Record<string, FeatureState>>;
  pins: Record<number, RatingPin>;
  sunIsOut: boolean;
  matchOn?: Set<number>; // pubs with a game on now (30a)
  city: City;
  now?: Date;
}

/** Does this pub have everything selected? "unconfirmed" = only thanks to an unconfirmed feature (dashed) */
export function matchPub(pub: Pub, filters: FilterState, x: MatchInputs): Match {
  let allConfirmed = true;
  for (const key of filters.selected) {
    const pin = x.pins[pub.id];
    if (key === OPEN_NOW) {
      if (isOpen(pub, x.city, x.now) !== true) return "no";
    } else if (key === MATCH_ON) {
      if (!x.matchOn?.has(pub.id)) return "no";
    } else if (key === RATING_PUB) {
      if ((pin?.pub_score ?? 0) < 8) return "no";
    } else if (key === RATING_WELL_KEPT) {
      if (pin?.well_kept !== true) return "no";
    } else if (key.startsWith(RATING_DRINK)) {
      if ((pin?.drinks?.[key.slice(RATING_DRINK.length)] ?? 0) < 8) return "no";
    } else if (key === SUN_OUT) {
      if (!x.sunIsOut) return "no";
      const outside = OUTSIDE_KEYS.map((k) => x.features[pub.id]?.[k]).filter((s): s is FeatureState => s?.value === true);
      if (outside.some(isConfirmed)) continue;
      if (!filters.includeUnconfirmed || outside.length === 0) return "no";
      allConfirmed = false;
    } else {
      const s = x.features[pub.id]?.[key];
      if (s?.value !== true) return "no";
      if (!isConfirmed(s)) {
        if (!filters.includeUnconfirmed) return "no";
        allConfirmed = false;
      }
    }
  }
  return allConfirmed ? "confirmed" : "unconfirmed";
}

export const applyFilters = (pubs: Pub[], filters: FilterState, x: MatchInputs) =>
  filters.selected.length === 0 ? pubs : pubs.filter((p) => matchPub(p, filters, x) !== "no");

/** The words for a filter key */
export function filterLabel(key: string, labels: Record<string, string>): string {
  if (key === SUN_OUT) return "Sun's out";
  if (key === OPEN_NOW) return "Open now";
  if (key === MATCH_ON) return "Match on now";
  if (key === RATING_PUB) return "Pub 8+";
  if (key === RATING_WELL_KEPT) return "Well-kept";
  if (key.startsWith(RATING_DRINK)) return `8+ ${key.slice(RATING_DRINK.length)}`;
  return labels[key] ?? key;
}

/** Web stand-ins for the app's SF Symbols (Apple's symbols aren't allowed on the web) */
const ICONS: Record<string, string> = {
  beer_garden: "🌳", outdoor_seating: "🪑", roof_terrace: "🏙️", waterside: "🌊", smoking_area: "🚬", heated_covered: "🔥",
  food: "🍽️", sunday_roast: "🥩", real_ale: "🍺", cocktails: "🍸", no_low: "💧", dog_friendly: "🐾", family_friendly: "👨‍👧",
  step_free: "♿", accessible_toilets: "🚻", toilet_cleanliness: "✨", live_sport: "⚽", pool: "🎱", darts: "🎯", quiz: "❓",
  live_music: "🎤", karaoke: "🎵", board_games: "🎲", open_now: "🕐", late_licence: "🌙", takes_bookings: "📅", wifi: "📶",
  quiet: "🤫", fireplace: "🪵", historic: "🏛️", [SUN_OUT]: "☀️", [MATCH_ON]: "⚽", [RATING_PUB]: "⭐", [RATING_WELL_KEPT]: "✅",
};
export const featureIcon = (key: string) => ICONS[key] ?? (key.startsWith(RATING_DRINK) ? "🍺" : "•");
