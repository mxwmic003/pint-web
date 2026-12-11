import { supabase } from "./supabase";
import { cityArg, type City } from "./city";
import { LIVE_SQL } from "../config";

// Practice auctions (35a, the app's Auctions.swift): Pint Credits only, no money, no real pints. Every rule (5% steps,
// 2 more minutes for a late bid, no bidding on your own, settling) is on the server. Bidders show as "Bidder N".
export interface Auction {
  id: number; drink_name: string; quantity: number; seller: string; start_price: number; top_bid: number | null; min_bid: number;
  bids: number; ends_at: string; status: "open" | "sold" | "unsold" | "cancelled"; final_price: number | null; is_mine: boolean;
  my_status: "leading" | "outbid" | "won" | "lost" | null;
}
export interface AuctionBid { bidder: string; amount: number; at: string }

export const RULES = "Practice only: Pint Credits, no money, no real pints. Bids go up at least 5%; a bid in the last 2 minutes adds 2 minutes. You can't bid on your own auction.";

/** "1h 05m" or "4m 09s", "Ended" (like the app) */
export function countdown(endsAt: string, now = Date.now()): string {
  const s = Math.floor((Date.parse(endsAt) - now) / 1000);
  if (s <= 0) return "Ended";
  if (s >= 3600) return `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}m`;
  return `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;
}

export function myLine(a: Auction): string | null {
  if (a.is_mine) return "Your auction";
  const words = { leading: "You're the top bidder", outbid: "You've been outbid", won: "You won", lost: "Someone else won" } as const;
  return a.my_status ? words[a.my_status] : null;
}

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}
export const fetchAuctions = (city: City) => rpc<Auction[]>("practice_auctions_list", LIVE_SQL.cityPractice ? cityArg(city) : {});
export const fetchAuctionBids = (id: number) => rpc<AuctionBid[]>("practice_auction_bids", { p_id: id });
export const placeBid = (id: number, amount: number) => rpc<string>("practice_auction_bid", { p_id: id, p_amount: Math.round(amount * 100) / 100 });
export const createAuction = (drink: string, quantity: number, startPrice: number, minutes: number, city: City) =>
  rpc<number>("practice_auction_create", { p_drink_name: drink, p_quantity: quantity, p_start_price: Math.round(startPrice * 100) / 100, p_minutes: minutes, p_pub_id: null, ...(LIVE_SQL.cityPractice ? cityArg(city) : {}) });
export const cancelAuction = (id: number) => rpc<void>("practice_auction_cancel", { p_id: id });
