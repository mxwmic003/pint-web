import { useEffect, useState } from "react";
import { isConfirmed, isOpen, type FeatureState, type Pub, type RatingPin } from "./pubs";
import type { City } from "./city";
import { LINE_PREFIX, parseLineKey } from "./lines";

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
  nearLine?: Set<number>; // pubs near a station on the chosen line (51a)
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
    } else if (key.startsWith(LINE_PREFIX)) {
      if (!x.nearLine?.has(pub.id)) return "no";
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
      // a real log or open fire is a fireplace too, when nothing is known about the fireplace itself (50a, like the app)
      const s = key === "fireplace" && x.features[pub.id]?.fireplace?.value == null && x.features[pub.id]?.open_fire?.value === true
        ? x.features[pub.id]?.open_fire : x.features[pub.id]?.[key];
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
  const line = parseLineKey(key);
  if (line) return `Near the ${line.title}`;
  if (key === RATING_PUB) return "Pub 8+";
  if (key === RATING_WELL_KEPT) return "Well-kept";
  if (key.startsWith(RATING_DRINK)) return `8+ ${key.slice(RATING_DRINK.length)}`;
  return labels[key] ?? key;
}

/** Drawn line icons standing in for the app's SF Symbols (src/components/k/Icon.tsx; design batch 1, 24 Dec) */
const ICONS: Record<string, string> = {
  beer_garden: "tree", outdoor_seating: "chair", roof_terrace: "building", waterside: "wave", smoking_area: "smoke", heated_covered: "flame",
  food: "plate", sunday_roast: "roast", real_ale: "pint", cocktails: "cocktail", no_low: "drop", dog_friendly: "paw", family_friendly: "family",
  step_free: "access", accessible_toilets: "toilet", toilet_cleanliness: "sparkle", live_sport: "ball", pool: "pool", darts: "target", quiz: "question",
  live_music: "mic", karaoke: "note", board_games: "dice", open_now: "clock", late_licence: "moon", takes_bookings: "calendar", wifi: "wifi",
  quiet: "hush", fireplace: "logs", open_fire: "flame", historic: "columns", [SUN_OUT]: "sun", [MATCH_ON]: "ball", [RATING_PUB]: "star", [RATING_WELL_KEPT]: "check",
};
/** The icon's name for a feature or filter (render it with <Icon name={…} />) */
export const featureIcon = (key: string) => ICONS[key] ?? (key.startsWith(RATING_DRINK) ? "pint" : "dot");
