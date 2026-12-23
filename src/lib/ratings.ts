import { supabase } from "./supabase";
import { cityArg, type City } from "./city";

// Ratings (the app's RatingsData.swift; server rules in 18a-ratings.sql): only after a real visit in the last 48
// hours, one rating per drink per visit, scores are totals only (nobody sees who rated what, or when).
// "I'm here": the BROWSER checks you're within the "I'm here" distance of the pub (150 m, a server setting, 25b); only "I'm here at this pub" is sent, never
// your location.

export const TASTE = ["crisp", "malty", "hoppy", "bitter", "sweet", "smooth", "creamy", "fruity", "sour"] as const;
export const CONDITION = ["lively", "flat", "well_kept", "cold"] as const;
export const noteTitle = (n: string) => (n === "well_kept" ? "Well-kept" : n[0].toUpperCase() + n.slice(1));

export interface RatedDrink { drink: string; score: number; tags: string[]; editable: boolean; /** 45a: 0 flat, 1 OK, 2 fresh */ freshness?: number | null }
export interface MyPubRating { overall: number; service: number | null; atmosphere: number | null; value: number | null; editable: boolean }
export interface RatingStatus {
  signed_in: boolean;
  can_rate: boolean;
  own_pub?: boolean | null;
  visit?: "pint" | "photo" | "check_in_nearby" | "nearby" | "check_in" | "unverified" | null;
  until?: string | null;
  pints_left?: number | null;
  rated_drinks?: RatedDrink[] | null;
  /** 26a: false when there's no visit, so a rating counts much less */
  verified?: boolean | null;
  pub_rating?: MyPubRating | null;
}
export interface MyRating {
  kind: "pint" | "pub"; rating_id: number; pub_id: number; pub: string; drink: string | null; score: number; tags: string[];
  service: number | null; atmosphere: number | null; value: number | null; rated_at: string; editable: boolean;
  verified?: boolean;   // false = rated with no proof of a visit (26a)
}

/** "Rate where you've been" (26a): pubs with a proof of a visit in the last 7 days, newest first; your own only */
export interface RecentVisit { pub_id: number; pub: string; area: string | null; last_at: string; proof: string | null; rated_pints: number; rated_pub: boolean }
export async function fetchRecentVisits(): Promise<RecentVisit[]> {
  const { data, error } = await supabase.rpc("my_recent_visits");
  if (error) return []; // before 26a is run there's no such list: show nothing
  return (data ?? []) as RecentVisit[];
}
export interface BestRatedRow { place: number; pub_id: number; pub: string; area: string | null; score: number; raters: number }
export interface RatedDrinkCount { drink: string; pubs: number }

/** How close "I'm here" needs you to be, if the server's setting can't be read (the app's 150 m) */
export const HERE_METRES = 150;

/** The server's "I'm here" distance (25b: app_settings im_here_radius_m; set high for testing), else 150 m */
export async function fetchHereRadius(): Promise<number> {
  const { data, error } = await supabase.rpc("im_here_radius_m");
  const n = Number(data);
  return !error && Number.isFinite(n) && n > 0 ? n : HERE_METRES;
}

/** "150 m" / "50 km" */
export const distanceWords = (m: number) => (m >= 1000 ? `${Math.round(m / 100) / 10} km`.replace(".0 km", " km") : `${m} m`);

export function visitText(visit: RatingStatus["visit"]): string {
  switch (visit) {
    case "pint": return "You redeemed a pint here";
    case "photo": return "You scanned the menu or a receipt here";
    case "check_in_nearby": return "You checked in here, and your phone was at the pub";
    case "nearby": return "Your phone was at the pub";
    case "unverified": return "";
    case "check_in": return 'You checked in here. Tap "I\'m here" while you\'re at the pub to make your rating count more.';
    default: return "";
  }
}

async function call<T>(name: string, params?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, params);
  if (error) throw error;
  return data as T;
}

export const fetchRatingStatus = (pubId: number) => call<RatingStatus>("ratings_status", { p_pub_id: pubId });
/** Only call after the browser has checked you're within the "I'm here" distance of the pub */
export const ratingsHere = (pubId: number) => call<RatingStatus>("ratings_here", { p_pub_id: pubId });
/** freshness (45a, behind LIVE_SQL.freshness): 0 = flat, 1 = OK, 2 = fresh. Left out of the call when not chosen, so
 *  changing a rating keeps the earlier value, and calls work before 45a is live. */
export const ratePint = (pubId: number, drink: string, score: number, tags: string[], freshness: number | null = null) =>
  call<RatingStatus>("rate_pint", { p_pub_id: pubId, p_drink_name: drink, p_score: score, p_tags: [...tags].sort(),
    ...(freshness == null ? {} : { p_freshness: freshness }) });
export const ratePub = (pubId: number, r: { overall: number; service: number | null; atmosphere: number | null; value: number | null; toilets: number | null }) =>
  call<RatingStatus>("rate_pub", { p_pub_id: pubId, p_overall: r.overall, p_service: r.service, p_atmosphere: r.atmosphere, p_value: r.value, p_toilets: r.toilets });
export const fetchMyRatings = () => call<MyRating[]>("my_ratings");
export const deleteMyRating = (kind: string, id: number) => call<void>("delete_my_rating", { p_kind: kind, p_rating_id: id });
export const reportRating = (pubId: number, drink: string | null, reason: string | null) =>
  call<void>("report_rating", { p_pub_id: pubId, p_drink_name: drink, p_reason: reason });
export const fetchBestRated = (drink: string | null, area: string | null, city: City, limit = 10) =>
  call<BestRatedRow[]>("best_rated", { p_drink_name: drink, p_area: area, p_limit: limit, ...cityArg(city) });
export const fetchRatedDrinks = (area: string | null, city: City) => call<RatedDrinkCount[]>("rated_drinks", { p_area: area, ...cityArg(city) });

/** Any drink in the catalogue whose name contains the text ("guin" finds Guinness) */
export async function searchDrinkNames(text: string): Promise<string[]> {
  const cleaned = text.replace(/[%_\\]/g, " ").trim();
  if (cleaned.length < 2) return [];
  const { data, error } = await supabase.from("drink_catalogue").select("name").ilike("name", `%${cleaned}%`).order("name").limit(25);
  if (error) return [];
  return (data as { name: string }[]).map((d) => d.name);
}
