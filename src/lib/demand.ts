import { supabase } from "./supabase";

// "I'd buy here" (11j, 12a; the app's NotOnAppCard and DemandBidSection, PARITY gap 4). For pubs not on Pint Trader:
// ask them to join (a count, never who), and "I'd buy here at £X" bids. No money is involved: nothing is charged.

export interface DemandDrink { name: string; type: string; typical_price: number; on_menu: boolean }
export interface DemandSummary { people: number; total: number; bids: number }

export async function fetchJoinRequestCount(pubId: number): Promise<number> {
  const { data, error } = await supabase.rpc("join_request_count", { p_pub_id: pubId });
  if (error) throw error;
  return Number(data ?? 0);
}

/** Asking twice is harmless: counted once (the server fills in who from the sign-in) */
export async function askPubToJoin(pubId: number): Promise<void> {
  const { error } = await supabase.from("join_requests").upsert({ pub_id: pubId }, { onConflict: "pub_id,user_id", ignoreDuplicates: true });
  if (error) throw error;
}

export async function fetchDemandDrinks(pubId: number): Promise<DemandDrink[]> {
  const { data, error } = await supabase.rpc("demand_drinks", { p_pub_id: pubId });
  if (error) throw error;
  return (data ?? []) as DemandDrink[];
}

export async function fetchDemandSummary(pubId: number): Promise<DemandSummary | null> {
  const { data, error } = await supabase.rpc("demand_summary", { p_pub_id: pubId });
  if (error) throw error;
  return ((data ?? []) as DemandSummary[])[0] ?? null;
}

export async function placeDemandBid(pubId: number, drinkName: string, price: number): Promise<void> {
  const { error } = await supabase.rpc("place_demand_bid", { p_pub_id: pubId, p_drink_name: drinkName, p_price: price });
  if (error) throw error;
}

/** The app's starting price: 10% under the usual price, to the nearest 10p */
export const startingBid = (typical: number) => Math.round(typical * 0.9 * 10) / 10;
