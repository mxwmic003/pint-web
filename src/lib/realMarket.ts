import { supabase } from "./supabase";
import { fetchPubsByIds, type Pub } from "./pubs";
import { cityArg, type City } from "./city";

// The real market (the app's MarketData.swift): every drink across London's pubs, for Market > Buy at a pub.
// Real prices, never practice ones. London only for now, as in the app (Cape Town needs multi-currency first).
export interface MarketDrink {
  drink_name: string; drink_type: string | null; pubs: number; avg_price: number; normal_price: number; low_price: number;
  high_price: number; deals: number; price_24h_ago: number; pints_24h: number; buyable_pubs: number;
}
export const changeOf = (d: MarketDrink) => d.avg_price - d.price_24h_ago;
export const changePercentOf = (d: MarketDrink) => (d.price_24h_ago > 0 ? (changeOf(d) / d.price_24h_ago) * 100 : 0);

export async function fetchMarketOverview(city: City): Promise<MarketDrink[]> {
  const { data, error } = await supabase.rpc("market_overview", cityArg(city));
  if (error) throw error;
  return (data ?? []) as MarketDrink[];
}

export type MarketSort = "Movers" | "Traded" | "Cheapest" | "A–Z";
export const MARKET_SORTS: MarketSort[] = ["Movers", "Traded", "Cheapest", "A–Z"];
/** The same orders as the app's MarketView.Sort */
export function sortMarket(rows: MarketDrink[], sort: MarketSort): MarketDrink[] {
  const r = [...rows];
  switch (sort) {
    case "Movers": return r.sort((a, b) => Math.abs(changePercentOf(b)) - Math.abs(changePercentOf(a)));
    case "Traded": return r.sort((a, b) => b.pints_24h - a.pints_24h || b.pubs - a.pubs);
    case "Cheapest": return r.sort((a, b) => a.avg_price - b.avg_price);
    case "A–Z": return r.sort((a, b) => a.drink_name.localeCompare(b.drink_name));
  }
}

/** The pubs selling a drink cheapest right now, cheapest first. onApp: true = on Pint Trader (you can buy there) */
export async function fetchCheapestPubs(drink: string, city: City, limit = 10, onApp = true): Promise<Pub[]> {
  const { data, error } = await supabase.rpc("cheapest_pubs_for", { p_drink_name: drink, p_limit: limit, p_on_app: onApp, ...cityArg(city) });
  if (error) throw error;
  return fetchPubsByIds(((data ?? []) as { pub_id: number }[]).map((r) => Number(r.pub_id)));
}

// MARK: The drink's price chart (the app's DrinkMarketView): the London average over time, real prices

export interface MarketPoint { at: string; price: number }
/** The chart ranges, as the app's: 1H, 1D (the default), 1W, 1M */
export const MARKET_RANGES = [{ label: "1H", value: 1 }, { label: "1D", value: 24 }, { label: "1W", value: 24 * 7 }, { label: "1M", value: 24 * 30 }];

export async function fetchMarketHistory(drink: string, hours: number, city: City): Promise<MarketPoint[]> {
  const { data, error } = await supabase.rpc("market_history", { p_drink_name: drink, p_hours: hours, ...cityArg(city) });
  if (error) throw error;
  return (data ?? []) as MarketPoint[];
}

/** "▲ 10p (▲ 1.6%)", "▼ 5p (▼ 0.8%)" or "No change": the app's ChangeText, the arrow so it reads without colour */
export function changeText(first: number, last: number): string {
  const change = last - first;
  if (Math.abs(change) < 0.005) return "No change";
  const pct = first > 0 ? (change / first) * 100 : 0;
  const arrow = (v: number, cut: number) => (v > cut ? "▲ " : v < -cut ? "▼ " : "");
  return `${arrow(change, 0)}${Math.round(Math.abs(change) * 100)}p (${arrow(pct, 0.05)}${Math.abs(pct).toFixed(1)}%)`;
}
