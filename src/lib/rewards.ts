import { supabase } from "./supabase";
import { cityArg, type City } from "./city";

// Price Scout (rewards part 1, 21a-rewards.sql): points for prices and "Still £5.50?" confirmations, and levels.
// Every rule is on the server: points start pending and count once 3 independent visitors (or the pub) back the price
// up; wrong prices cost points; caps. The web only shows your own points, like the app's Rewards.swift.
// Never rewards drinking, buying, checking in or rating; points have no cash value.

export interface MyRewards {
  points: number;
  pending_points: number;
  verified: number;
  pending: number;
  rejected: number;
  level: number;
  level_name: string;
  level_starts_at: number;
  next_level_name: string | null;
  next_level_at: number | null;
  paused_until: string | null;
  reports_left_today: number;
  confirms_left_today: number;
}

export interface RewardRow {
  pub_name: string;
  drink_name: string;
  price: number;
  kind: string;
  points: number;
  status: string;
  reason: string | null;
  created_at: string;
}

export async function fetchMyRewards(): Promise<MyRewards> {
  const { data, error } = await supabase.rpc("my_rewards");
  if (error) throw error;
  return data as MyRewards;
}

export async function fetchRewardHistory(limit = 50): Promise<RewardRow[]> {
  const { data, error } = await supabase.rpc("my_reward_history", { p_limit: limit });
  if (error) throw error;
  return (data ?? []) as RewardRow[];
}

/** "Still £5.50?" Yes. The server checks you're at the pub ("I'm here" or a check-in in the last 12 hours). */
export async function confirmPrice(pubId: number, drinkName: string): Promise<{ points: number; status: string; reason: string | null }> {
  const { data, error } = await supabase.rpc("confirm_price", { p_pub_id: pubId, p_drink_name: drinkName });
  if (error) throw error;
  return data as { points: number; status: string; reason: string | null };
}

/** How far through this level (0–1) */
export function progress(r: MyRewards): number {
  if (r.next_level_at == null || r.next_level_at <= r.level_starts_at) return 1;
  return Math.min(1, Math.max(0, (r.points - r.level_starts_at) / (r.next_level_at - r.level_starts_at)));
}

/** In words, for after a report or confirmation (the app's Rewards.describe) */
export function describePoints(points: number, status: string, reason: string | null): string {
  return status === "pending"
    ? `+${points} points, pending until 3 other visitors (or the pub) confirm the same price.`
    : `No points this time: ${reason ?? ""}`;
}

export function statusText(row: RewardRow): string {
  switch (row.status) {
    case "pending": return `+${row.points} pending`;
    case "verified": return `+${row.points}`;
    case "rejected": return "−5";
    case "expired": return "Expired";
    default: return "No points";
  }
}

/** Prices nobody has checked for 2 weeks (the app's StillThePriceSection): at most 3 */
export function stillToCheck<T extends { price: number; price_checked_at: string | null }>(drinks: T[], now = Date.now()): T[] {
  return drinks.filter((d) => d.price > 0 && d.price_checked_at != null && Date.parse(d.price_checked_at) < now - 14 * 86_400_000).slice(0, 3);
}

/** Reward credit (24a): points also worth credit once buying is on (on=false until then). Amounts in pounds. */
export interface RewardCredit { on: boolean; pence_per_point: number; cap_month: number; earned_month: number; earned_total: number; unspent: number }
export async function fetchRewardCredit(): Promise<RewardCredit> {
  const { data, error } = await supabase.rpc("my_reward_credit");
  if (error) throw error;
  return data as RewardCredit;
}

// ---- Rewards parts 2 and 3 (27a) ----

/** What read-menu says about a menu or receipt photo: the drinks it read, and the points (or why not) */
export interface PhotoResult {
  drinks: { name: string; price: number }[];
  saved?: { saved: number; points: number; status: string; reason: string | null };
  refused?: string;
}

/** Shrink a photo to at most 1600 px and turn it into JPEG base64 (the photo itself is never kept anywhere) */
export async function photoToJpegBase64(file: Blob, max = 1600): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const url = canvas.toDataURL("image/jpeg", 0.8);
  return url.slice(url.indexOf(",") + 1);
}

/** Send a photo to read-menu, which reads it, checks it and saves the prices itself (signed in only) */
export async function sendPhoto(pubId: number, kind: "menu" | "receipt", image: string): Promise<PhotoResult> {
  const { data, error } = await supabase.functions.invoke("read-menu", { body: { image, pub_id: pubId, kind } });
  if (error) {
    // read-menu's own words (e.g. "Please sign in first") are in the reply body
    const body = await (error as { context?: Response }).context?.json?.().catch(() => null);
    throw new Error(body?.error ?? "Couldn't read the photo. Please try again.");
  }
  return data as PhotoResult;
}

/** What to say after a photo */
export function photoMessage(r: PhotoResult): string {
  if (r.refused) return r.refused;
  if (!r.drinks.length) return "We couldn't find any pint prices in that photo. Try closer, with the prices in focus.";
  const n = r.saved?.saved ?? r.drinks.length;
  const prices = `${n} ${n === 1 ? "price" : "prices"} saved`;
  if (r.saved?.status === "pending" && r.saved.points > 0) return `${prices}. +${r.saved.points} points, pending until one of them is confirmed.`;
  return `${prices}. No points this time${r.saved?.reason ? `: ${r.saved.reason}` : "."}`;
}

/** Price Scout leaderboards (27a): verified points only, opt-in names only */
export interface ScoutRow { rank: number; name: string; points: number; prices: number; is_me: boolean }
export async function fetchScoutLeaderboard(area: string | null, city: City, days = 30): Promise<ScoutRow[]> {
  const { data, error } = await supabase.rpc("scout_leaderboard", { p_area: area, p_days: days, ...cityArg(city) });
  if (error) throw error;
  return (data ?? []) as ScoutRow[];
}
export interface ScoutWeek { top: { rank: number; name: string; points: number; is_me: boolean }[]; me: { points: number; prices: number; pubs: number } | null }
export async function fetchScoutOfTheWeek(city: City): Promise<ScoutWeek> {
  const { data, error } = await supabase.rpc("scout_of_the_week", cityArg(city));
  if (error) throw error;
  return data as ScoutWeek;
}
