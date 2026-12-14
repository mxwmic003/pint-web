import { supabase } from "./supabase";
import type { City } from "./city";
import type { ShareCardContent } from "./stats";

// Price Scout week (44e-price-scout-week.sql, 14 Dec; the app's ScoutWeek.swift): one board per city, Monday to Sunday
// in the city's own time zone, verified points only. When a week ends its top 3 are saved on the server and get a badge
// on their profile (Me) and a shout-out card to share. Recognition only: no money, credit or prizes, ever. Every rule is
// on the server (price_scout_week, my_scout_badges); the web only shows them.

export interface ScoutWeekRow { rank: number; name: string; points: number; prices: number; is_me: boolean; badges: number }
export interface ScoutWeekWinner { place: number; name: string; points: number; prices: number; pubs: number; is_me: boolean }
export interface ScoutWeekBoard {
  city: string; week_start: string; ends_at: string; top: ScoutWeekRow[];
  me: { rank: number | null; points: number; prices: number; pubs: number } | null;
  last_week: { week_start: string; top: ScoutWeekWinner[] };
}
export interface ScoutBadge { city_id: string; city: string; week_start: string; place: number; points: number; prices: number; pubs: number }

/** This week's board for the city on screen; null for a city you can't see */
export async function fetchScoutWeek(city: City): Promise<ScoutWeekBoard | null> {
  const { data, error } = await supabase.rpc("price_scout_week", { p_city: city.id });
  if (error) throw error;
  return (data as ScoutWeekBoard | null) ?? null;
}
export async function fetchMyScoutBadges(): Promise<ScoutBadge[]> {
  const { data, error } = await supabase.rpc("my_scout_badges");
  if (error) throw error;
  return (data as ScoutBadge[] | null) ?? [];
}

export const medal = (place: number) => ["🥇", "🥈", "🥉"][Math.max(1, Math.min(place, 3)) - 1];
export function ordinal(n: number): string {
  const suffix = [11, 12, 13].includes(n % 100) ? "th" : ({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th";
  return `${n}${suffix}`;
}
/** "7 Dec" from the server's "2026-12-07" (a calendar date, so no time zone shift) */
export function weekDay(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}
/** "3 days left · ends Sunday at midnight", "Ends tonight at midnight" */
export function endsText(endsAt: string, now = new Date()): string {
  const hours = (new Date(endsAt).getTime() - now.getTime()) / 3_600_000;
  if (hours <= 0) return "Ended";
  if (hours < 24) return "Ends tonight at midnight";
  return `${Math.ceil(hours / 24)} days left · ends Sunday at midnight`;
}
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The shout-out card for a top-3 place */
export function shoutOut(b: { place: number; city: string; week_start: string; points: number; prices: number; pubs: number }): ShareCardContent {
  return {
    kicker: "PRICE SCOUT WEEK",
    headline: `${medal(b.place)} ${ordinal(b.place)} in ${b.city}`,
    caption: `Top Price Scout for the week of ${weekDay(b.week_start)}: ${plural(b.prices, "price", "prices")} confirmed at ${plural(b.pubs, "bar", "bars")}, keeping pint prices right`,
    rows: [["Points that week", String(b.points)], ["Prices confirmed", String(b.prices)], ["Bars", String(b.pubs)]],
    basedOn: "Verified by other visitors · Pint Trader",
  };
}

/** Your line under the board */
export const meLine = (me: NonNullable<ScoutWeekBoard["me"]>) => me.rank != null
  ? `You: ${ordinal(me.rank)} with ${me.points} points (${me.prices} prices confirmed)`
  : "You haven't scored this week yet. Report or confirm a price: it counts once other visitors back it up.";

/** "🥇 You were 1st in Cape Town last week: 42 prices confirmed at 12 bars. Your badge is on your profile." */
export const wonLine = (w: ScoutWeekWinner, city: string) =>
  `${medal(w.place)} You were ${ordinal(w.place)} in ${city} last week: ${w.prices} prices confirmed at ${plural(w.pubs, "bar", "bars")}. Your badge is on your profile.`;

/** Home, outside London: "You're 4th. Top 3 this week get a badge and a shout-out card. 3 days left · ends Sunday at midnight." */
export const homeLine = (b: ScoutWeekBoard, now = new Date()) =>
  `${b.me?.rank != null ? `You're ${ordinal(b.me.rank)}. ` : ""}Top 3 this week get a badge and a shout-out card. ${endsText(b.ends_at, now)}.`;
