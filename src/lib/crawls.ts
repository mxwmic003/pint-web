import { supabase } from "./supabase";
import { loadPreferences } from "./preferences";

// Pub crawls (31a, the app's Crawls.swift): plan an evening of 2-5 pubs from a pub you pick, with friends. The server
// plans the route, prices, deals and hours, counts votes to swap a stop, and never shows account ids (usernames or
// "A friend"). Your location is never sent.

export interface CrawlSummary { code: string; title: string; starts_at: string; stops: number; members: number; is_organiser: boolean }
export interface CrawlStop {
  position: number; pub_id: number; pub: string; area: string | null; latitude: number | null; longitude: number | null;
  planned_at: string; walk_m: number; open: boolean | null; deal_percent: number | null; cheapest: { name: string; price: number } | null;
  outside: boolean; my_vote: number | null; votes: number;
}
export interface Crawl {
  code: string; title: string; starts_at: string; minutes_per_stop: number; is_organiser: boolean;
  members: string[]; likes: Record<string, number>; stops: CrawlStop[];
}
export interface CrawlChoice { pub_id: number; pub: string; walk_m: number; votes: number }

export const PACE_NOTE = "Pace yourself: water and soft drinks count at every stop. The NHS advises no more than 14 units a week. Plan how you'll get home.";
export const LIKE_TYPES = ["Lager", "Pale Ale", "Ale", "Stout", "Cider", "Alcohol-free"];
export const shareUrl = (code: string) => `https://mxwmic003.github.io/pint-web/#/crawl/${code}`;
export const shareText = (c: { title: string; code: string }) =>
  `Join my pub crawl "${c.title}" on Pint Trader: code ${c.code} (Me > Pub crawls), or ${shareUrl(c.code)}`;

/** Favourite drinks from onboarding, as the crawl's drink types (Guinness counts as Stout), like the app */
export function likesFromPreferences(drinks = loadPreferences().drinks): string[] {
  const map: Record<string, string> = { Guinness: "Stout", Lager: "Lager", "Pale ale": "Pale Ale", Ale: "Ale", Stout: "Stout", Cider: "Cider", "Alcohol-free": "Alcohol-free" };
  return [...new Set(drinks.map((d) => map[d]).filter(Boolean))].sort();
}

/** "3 min walk" (80 m a minute, at least 1), like the app */
export const walkMinutes = (m: number) => Math.max(1, Math.floor(m / 80));

/** A stop's details line: "19:00 · 3 min walk · open · outside space" */
export function stopDetails(s: CrawlStop, timeZone: string): string {
  const parts = [new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(s.planned_at))];
  if (s.position > 1) parts.push(`${walkMinutes(s.walk_m)} min walk`);
  parts.push(s.open === true ? "open" : s.open === false ? "closed then" : "hours unknown");
  if (s.outside) parts.push("outside space");
  return parts.join(" · ");
}

/** "2 like Stout · 1 like Lager" (counts only, never who) */
export const likesLine = (likes: Record<string, number>) =>
  Object.entries(likes).sort((a, b) => b[1] - a[1]).map(([t, n]) => `${n} like ${t}`).join(" · ");

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}
export const fetchMyCrawls = () => rpc<CrawlSummary[]>("my_crawls");
export const fetchCrawl = (code: string) => rpc<Crawl>("crawl", { p_code: code });
export const createCrawl = (a: { title: string; startPub: number; startsAt: string; stops: number; minutes: number; likes: string[] }) =>
  rpc<string>("create_crawl", { p_title: a.title, p_start_pub: a.startPub, p_starts_at: a.startsAt, p_stops: a.stops, p_minutes_per_stop: a.minutes, p_likes: a.likes });
export const joinCrawl = (code: string, likes = likesFromPreferences()) => rpc<string>("join_crawl", { p_code: code.trim().toUpperCase(), p_likes: likes });
export const leaveCrawl = (code: string) => rpc<void>("leave_crawl", { p_code: code });
export const replanCrawl = (code: string) => rpc<number>("replan_crawl", { p_code: code });
export const fetchCrawlChoices = (code: string, position: number) => rpc<CrawlChoice[]>("crawl_choices", { p_code: code, p_position: position });
export const voteCrawlSwap = (code: string, position: number, pubId: number) => rpc<string>("vote_crawl_swap", { p_code: code, p_position: position, p_pub_id: pubId });

// ---- Planning on Explore, and "Plan it for me" (37a: plan_crawl_route, create_crawl_with_stops) ----
export interface PlannedStop {
  position: number; pub_id: number; pub: string; area: string | null; latitude: number; longitude: number; planned_at: string;
  walk_m: number; open: boolean | null; deal_percent: number | null; cheapest: { name: string; price: number } | null; matches: boolean;
}
export interface RoutePlan {
  start: { pub_id: number; pub: string }; end: { name: string; latitude: number; longitude: number } | null; minutes_per_stop: number;
  stops: PlannedStop[]; others: { pub_id: number; pub: string; area: string | null; latitude: number; longitude: number }[];
}

/** "4 cheap pubs in Shoreditch ending near Liverpool St" -> how many stops, where it ends, and the rest for parse-search */
export function splitPlanWords(text: string): { stops: number | null; end: string | null; rest: string } {
  let rest = text.trim();
  let end: string | null = null;
  const e = rest.match(/[,;]?\s*\b(?:ending|end|finishing|finish)\s+(?:up\s+)?(?:near|at|by|in|around)\s+(.+)$/i);
  if (e) { end = e[1].trim().replace(/[.!?]+$/, ""); rest = rest.slice(0, e.index).trim(); }
  const n = rest.match(/\b([2-5]|two|three|four|five)\s+(?:[a-z'-]+\s+){0,3}?(?:pubs|stops|bars)\b/i);
  const words: Record<string, number> = { two: 2, three: 3, four: 4, five: 5 };
  const stops = n ? Number(words[n[1].toLowerCase()] ?? n[1]) : null;
  return { stops, end, rest: rest || text.trim() };
}

export const planRoute = (a: { startPub: number; end: string | null; query: Record<string, unknown>; stops: number; startsAt: string; minutes: number }) =>
  rpc<RoutePlan>("plan_crawl_route", { p_start_pub: a.startPub, p_end: a.end, p_query: a.query, p_stops: a.stops, p_starts_at: a.startsAt, p_minutes_per_stop: a.minutes });
export const createCrawlWithStops = (a: { title: string; pubIds: number[]; startsAt: string; minutes: number; likes: string[] }) =>
  rpc<string>("create_crawl_with_stops", { p_title: a.title, p_pub_ids: a.pubIds, p_starts_at: a.startsAt, p_minutes_per_stop: a.minutes, p_likes: a.likes });
