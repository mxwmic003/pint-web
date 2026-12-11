import { supabase } from "./supabase";
import { cityArg, type City } from "./city";

// Pint Stats (the app's PintStatsData.swift): worked out on the server every hour (pint_stats), read in one call.
// The city's price stats stay locked until enough pubs are priced; trading stats are always there.

export interface PriceSummary { avg: number | null; median: number | null; low: number | null; high: number | null; prices: number; pubs: number; drinks: number }
export interface BasketDrink { name: string; avg: number | null; pubs: number; counted: boolean }
export interface IndexChange { at: string; change_pct: number }
export interface IndexSeries { name: string; kind: "basket" | "drink" | "type"; avg_price: number | null; pubs: number; enough: boolean; change_pct: number; since: string; resolution: string; points: IndexChange[] }
export interface AreaStat { district: string; neighbourhood: string | null; avg: number; pubs: number }
export interface PintStat { pub_id: number; pub: string; area: string | null; drink: string; price: number; on_app: boolean }
export interface PriceSpread { width: number; p10: number | null; p90: number | null; buckets: { from: number; prices: number }[] }
export interface ValuePub { pub_id: number; pub: string; area: string | null; on_app: boolean; vs_london_pct: number; drinks: number }
export interface PriceStats {
  summary?: PriceSummary | null; index?: { value: number | null; pubs: number; drinks: BasketDrink[] } | null; areas?: AreaStat[] | null;
  cheapest?: PintStat[] | null; priciest?: PintStat[] | null; spread?: PriceSpread | null; best_value?: ValuePub[] | null;
}
export interface TradingStats {
  volume?: { pints: number; value: number; trades: number; traders: number; pints_before: number; hourly?: { hour: string; pints: number }[] | null } | null;
  most_traded?: { drink: string; pints: number; trades: number }[] | null;
  movers?: { drink: string; price: number; before: number; change_pct: number }[] | null;
  most_wanted?: { pub_id: number; pub: string; area: string | null; people: number; bidders: number | null; asks: number | null; total: number; top_drink: string | null }[] | null;
}
export interface PintStats {
  updated_at: string | null; priced_pubs: number; pubs: number; needed: number; unlocked: boolean; prices: PriceStats | null;
  index_history: { at: string; value: number }[]; indices: IndexSeries[] | null;
  pub_names: { pubs: number; names: number; common: { name: string; pubs: number; priced: number | null; avg: number | null }[]; words: { word: string; pubs: number }[] } | null;
  trading: TradingStats | null;
}
export interface StatsLeader { rank: number; display_name: string; total: number; gain_pct: number; trades: number; is_me: boolean; named: boolean }

export async function fetchPintStats(city: City): Promise<PintStats> {
  const { data, error } = await supabase.rpc("pint_stats", cityArg(city));
  if (error) throw error;
  return data as PintStats;
}
export async function fetchStatsLeaderboard(city: City, limit = 20): Promise<StatsLeader[]> {
  const { data, error } = await supabase.rpc("stats_leaderboard", { p_limit: limit, ...cityArg(city) });
  if (error) throw error;
  return (data ?? []) as StatsLeader[];
}

// The app's helpers
export const pubsText = (n: number) => `${n.toLocaleString("en-GB")} ${n === 1 ? "pub" : "pubs"}`;
/** "+2.4%" / "−1.0%" / "0.0%" */
export function signedPercent(v: number, digits = 1): string {
  const r = Math.round(v * 10 ** digits) / 10 ** digits;
  return `${r > 0 ? "+" : r < 0 ? "−" : ""}${Math.abs(r).toFixed(digits)}%`;
}
/** Prices going up are red and down green, like the rest of the app */
export const changeClass = (v: number) => (v > 0.05 ? "up" : v < -0.05 ? "down" : "muted");
/** "12% below" / "3% above" / "Right on" */
export function valueText(pct: number, short = false): string {
  if (Math.abs(pct) < 0.5) return short ? "Average" : "Right on";
  const a = `${Math.abs(pct).toFixed(0)}%`;
  return pct < 0 ? `${a} ${short ? "cheaper" : "below"}` : `${a} ${short ? "pricier" : "above"}`;
}

/** One share card (the app's ShareCardContent) */
export interface ShareCardContent { kicker: string; headline: string; caption: string; rows?: [string, string][]; basedOn: string; isPractice?: boolean }
