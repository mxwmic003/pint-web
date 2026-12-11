import { supabase } from "./supabase";
import { cityArg, type City } from "./city";
export type { SimDrink } from "./sim";
export { fetchSimMarket } from "./sim";

// Step 4's indices, from pint_stats (the same function as Pint Stats in the app)
export interface IndexSeries {
  name: string; kind: "basket" | "drink" | "type"; avg_price: number | null; pubs: number; enough: boolean;
  change_pct: number; since: string; resolution: string; points: { at: string; change_pct: number }[];
}
export interface PintStats { pubs: number; priced_pubs: number; needed: number; unlocked: boolean; indices: IndexSeries[] | null }

export async function fetchPintStats(city: City): Promise<PintStats> {
  const { data, error } = await supabase.rpc("pint_stats", cityArg(city));
  if (error) throw error;
  return data as PintStats;
}
