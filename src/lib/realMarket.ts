import { supabase } from "./supabase";
import { fetchPubsByIds, type Pub } from "./pubs";

// The real market (the app's MarketData.swift): every drink across London's pubs, for Market > Buy at a pub.
// Real prices, never practice ones. London only for now, as in the app (Cape Town needs multi-currency first).
export interface MarketDrink {
  drink_name: string; drink_type: string | null; pubs: number; avg_price: number; normal_price: number; low_price: number;
  high_price: number; deals: number; price_24h_ago: number; pints_24h: number; buyable_pubs: number;
}
export const changeOf = (d: MarketDrink) => d.avg_price - d.price_24h_ago;
export const changePercentOf = (d: MarketDrink) => (d.price_24h_ago > 0 ? (changeOf(d) / d.price_24h_ago) * 100 : 0);

export async function fetchMarketOverview(): Promise<MarketDrink[]> {
  const { data, error } = await supabase.rpc("market_overview");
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
export async function fetchCheapestPubs(drink: string, limit = 10, onApp = true): Promise<Pub[]> {
  const { data, error } = await supabase.rpc("cheapest_pubs_for", { p_drink_name: drink, p_limit: limit, p_on_app: onApp });
  if (error) throw error;
  return fetchPubsByIds(((data ?? []) as { pub_id: number }[]).map((r) => Number(r.pub_id)));
}
