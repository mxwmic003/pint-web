import { useQuery } from "@tanstack/react-query";
import { LIVE_SQL } from "../config";
import { money, type City } from "./city";
import { metres } from "./pubs";
import { supabase } from "./supabase";

// Market naming, the bar price line and PC to currency (Michael's decisions, 9 Dec; K_DESIGN.md section 5; 38a).
// The same rules as the app: the Market column reads "5.12 PC" (at launch "£5.12"), balances read
// "PC 88.30 ≈ £88.30 practice value, not real money", and under each drink "At the bar from £4.95 · The Lamplighter ›".

export interface PcRate { rate: number; live: boolean }
/** Until 38a is run (or if pc_rates can't load): 1 PC = 1 of the city's currency, real money not live */
export const DEFAULT_RATE: PcRate = { rate: 1, live: false };

async function fetchPcRates(): Promise<Record<string, PcRate>> {
  const { data, error } = await supabase.rpc("pc_rates");
  if (error) throw error;
  const out: Record<string, PcRate> = {};
  for (const r of (data ?? []) as { city_id: string; pc_rate: number | string; real_money_live: boolean }[]) {
    out[r.city_id] = { rate: Number(r.pc_rate) || 1, live: !!r.real_money_live };
  }
  return out;
}

/** What 1 PC is worth in this city, and whether real money is live (the one launch switch), from the server */
export function usePcRate(city: City): PcRate {
  const q = useQuery({ queryKey: ["pc_rates"], queryFn: fetchPcRates, enabled: LIVE_SQL.marketNaming, staleTime: 10 * 60_000 });
  return q.data?.[city.id] ?? DEFAULT_RATE;
}

/** The Market column: "5.12 PC" while practice-only, "£5.12" once real money is live (same column, no layout change) */
export function marketPrice(pc: number, r: PcRate, city: City): string {
  return r.live ? money(pc * r.rate, city) : `${pc.toFixed(2)} PC`;
}

/** After a balance: "≈ £88.30 practice value, not real money" (worded so it can't read as real money) */
export function practiceValue(pc: number, r: PcRate, city: City): string {
  return `≈ ${money(pc * r.rate, city)} practice value, not real money`;
}

export interface BarPrice {
  pub_id: number; pub_name: string; area: string | null; latitude: number; longitude: number;
  price: number; checked_at: string | null; confidence: number; on_pint_trader: boolean;
  /** The size that price is for (42a; null = the city's size). The server ranks per 500 ml in Cape Town */
  serving_ml?: number | null;
}

/** The cheapest CONFIRMED ("Reliable") prices for one drink in a city, cheapest first. No location is sent. */
export async function fetchCheapestFor(drink: string, cityId: string, limit = 200): Promise<BarPrice[]> {
  const { data, error } = await supabase.rpc("cheapest_pubs_for_drink", { p_drink_name: drink, p_city_id: cityId, p_limit: limit });
  if (error) throw error;
  return (data ?? []) as BarPrice[];
}

export function useCheapestFor(drink: string, city: City) {
  return useQuery({ queryKey: ["cheapest_pubs_for_drink", drink, city.id], queryFn: () => fetchCheapestFor(drink, city.id),
                    enabled: LIVE_SQL.marketNaming && !!drink, staleTime: 5 * 60_000 });
}

export const NEAR_METRES = 1600;

/** The bar line's pick, worked out here: the cheapest within about a mile of you, else the city's cheapest */
export function barPick(rows: BarPrice[], at: { lat: number; lng: number } | null): BarPrice | null {
  if (!rows.length) return null;
  if (at) {
    const near = rows.filter((r) => metres(at.lat, at.lng, r.latitude, r.longitude) <= NEAR_METRES);
    if (near.length) return near.reduce((a, b) => (b.price < a.price ? b : a));
  }
  return rows[0];
}

/** "At the bar from £4.95 · The Lamplighter" (the pub name is cut short if long; never "tonight") */
export function barLine(p: BarPrice, city: City, max = 22): string {
  const name = p.pub_name.length > max ? `${p.pub_name.slice(0, max - 1).trimEnd()}…` : p.pub_name;
  return `At the bar from ${money(p.price, city)} · ${name}`;
}
