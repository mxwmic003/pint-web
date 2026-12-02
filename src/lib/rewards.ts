import { supabase } from "./supabase";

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
