import { supabase } from "./supabase";
import { cityArg, type City } from "./city";
import { LIVE_SQL } from "../config";

/** The practice market's city (42b: a separate market and PC balance per city). Sent only outside London, and only
 *  where 42b has run */
const simCity = (city: City) => (LIVE_SQL.cityPractice ? cityArg(city) : {});

// The practice market (Pint Credits, no real money): the same server functions as the app's SimData.swift and
// Trading.swift. Every rule (prices, fees, limits, names) is checked on the server.

export const STARTING_CREDITS = 100;

async function rpc<T>(name: string, params?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, params);
  if (error) throw error;
  return data as T;
}

/** The server's own message ("Comments can't include links or phone numbers") when it has one */
export function serverMessage(error: unknown, fallback = "Something went wrong. Please try again."): string {
  const e = error as { message?: string; code?: string } | null;
  if (e?.code && e.message && !/^(PGRST|42|08)/.test(e.code)) return e.message;
  return fallback;
}

// MARK: Market
export interface SimDrink {
  drink_name: string; drink_type: string | null; price: number; open_price: number; real_price: number;
  trades_today: number; news: string | null;
}
export const fetchSimMarket = (city: City) => rpc<SimDrink[]>("sim_market", simCity(city));

/** The practice market for guests (Chat 2's practice_prices, 49a, 30 Dec: visitors may call it): the price now, the
 *  open, and the last 24 hourly closes + now for a sparkline. Until 49a is on a server, sim_market (also real prices). */
export interface PracticePrice { drink_name: string; drink_type: string | null; price: number; open_price: number; points: number[] }
export async function fetchPracticePrices(city: City): Promise<PracticePrice[]> {
  const { data, error } = await supabase.rpc("practice_prices", cityArg(city));
  if (!error) return ((data ?? []) as PracticePrice[]).map((d) => ({ ...d, points: d.points ?? [] }));
  const missing = error.code === "PGRST202" || /Could not find the function/i.test(error.message ?? "");
  if (!missing) throw error;
  return (await fetchSimMarket(city)).map((d) => ({ drink_name: d.drink_name, drink_type: d.drink_type, price: d.price, open_price: d.open_price, points: [] }));
}

export interface PricePoint { at: string; price: number }
export const fetchSimHistory = (drink: string, hours: number, city: City) =>
  rpc<PricePoint[]>("sim_history_for", { p_drink_name: drink, p_hours: hours, ...simCity(city) });

export interface SimTrade { side: "buy" | "sell"; quantity: number; price: number; traded_at: string; is_bot: boolean }
export const fetchRecentTrades = (drink: string, city: City) => rpc<SimTrade[]>("sim_recent_trades", { p_drink_name: drink, ...simCity(city) });

export interface FeedTrade extends SimTrade { drink_name: string; is_mine: boolean }
export const fetchTradeFeed = (city: City, limit = 20) => rpc<FeedTrade[]>("sim_trade_feed", { p_limit: limit, ...simCity(city) });

export interface Candle { at: string; open: number; high: number; low: number; close: number; volume: number; people_volume: number }
export const CANDLE_INTERVALS = [
  { label: "5m", minutes: 5 }, { label: "15m", minutes: 15 }, { label: "1h", minutes: 60 },
  { label: "4h", minutes: 240 }, { label: "1D", minutes: 1440 },
] as const;
export const fetchCandles = (drink: string, minutes: number, city: City, count = 200) =>
  rpc<Candle[]>("sim_candles", { p_drink_name: drink, p_minutes: minutes, p_count: count, ...simCity(city) });

// MARK: Order book
export interface BookLevel { side: "bid" | "ask"; price: number; quantity: number; orders: number; issuer: boolean }
export interface MarketStats { last_price: number | null; volume_24h: number; trades_24h: number }
export const fetchInstrument = (drink: string, city: City) => rpc<number | null>("practice_instrument", { p_drink_name: drink, ...simCity(city) });
export const fetchOrderBook = (instrument: number, depth?: number) =>
  rpc<BookLevel[]>("order_book", depth ? { p_instrument: instrument, p_depth: depth } : { p_instrument: instrument });
export const fetchMarketStats = async (instrument: number) =>
  (await rpc<MarketStats[]>("market_stats", { p_instrument: instrument }))[0] ?? null;

export interface MyOrder {
  id: number; instrument_id: number; drink_name: string; side: "bid" | "ask"; type: string; price: number | null;
  quantity: number; filled: number; status: string; cancel_reason: string | null; created_at: string;
}
export const fetchMyOrders = (city: City) => rpc<MyOrder[]>("my_orders", { p_market: "practice", ...simCity(city) });
export interface PlacedOrder { id: number; quantity: number; filled: number; status: string }
export const placeOrder = (instrument: number, buy: boolean, price: number, quantity: number) =>
  rpc<PlacedOrder>("place_order", {
    p_instrument: instrument, p_side: buy ? "bid" : "ask", p_type: "limit", p_price: price, p_quantity: quantity, p_days: 7,
  });
export const cancelOrder = (id: number) => rpc<unknown>("cancel_order", { p_order: id });

// MARK: Your account
/** Your practice account in one city. start_cash: what that city started everyone with (100 PC London, 1000 PC Cape
 *  Town, 42b), for the move since the start */
export interface SimAccount { display_name: string; cash: number; start_cash: number }
export interface Holding { drink_name: string; quantity: number; avg_cost: number; price: number }

/** What practice accounts start with in this city (42b's sim_account start_cash: 100 PC London, 1000 PC Cape Town).
 *  Before 42b, or signed out: London's 100 */
export async function fetchStartCash(city: City): Promise<number> {
  if (!LIVE_SQL.cityPractice) return STARTING_CREDITS;
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return STARTING_CREDITS;
  const r = await rpc<{ start_cash: number } | null>("sim_account", simCity(city)).catch(() => null);
  return r?.start_cash != null ? Number(r.start_cash) : STARTING_CREDITS;
}

export async function fetchSimAccount(city: City): Promise<SimAccount | null> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  if (LIVE_SQL.cityPractice) {
    // 42b: sim_account(p_city) per city, never the account id; null or joined false = no practice account here yet
    const r = await rpc<{ joined: boolean; display_name: string | null; cash: number | null; start_cash: number } | null>("sim_account", simCity(city));
    return r?.joined && r.cash != null ? { display_name: r.display_name ?? "", cash: Number(r.cash), start_cash: Number(r.start_cash) } : null;
  }
  // Your own row only (row level security); London's, before 42b
  const { data, error } = await supabase.from("sim_accounts").select("display_name, cash").eq("user_id", auth.user.id).maybeSingle();
  if (error) throw error;
  return data ? { ...(data as { display_name: string; cash: number }), start_cash: STARTING_CREDITS } : null;
}
export const fetchHoldings = (city: City) => rpc<Holding[]>("sim_portfolio", simCity(city));
export const tradeAtBest = (drink: string, buy: boolean, quantity: number, city: City) =>
  rpc<SimAccount>("sim_trade", { p_drink_name: drink, p_side: buy ? "buy" : "sell", p_quantity: quantity, ...simCity(city) });

export async function joinSimMarket(city: City): Promise<SimAccount> {
  const { data } = await supabase.auth.getUser();
  const user = data.user;
  const name = (user?.user_metadata?.display_name as string | undefined)?.trim() || user?.email?.split("@")[0] || "Trader";
  return rpc<SimAccount>("sim_join", { p_display_name: name, ...simCity(city) });
}

// MARK: Portfolio analysis
export interface PerformancePoint { at: string; total: number; market: number | null }
export interface Attribution { drink_name: string; drink_type: string; quantity: number; value: number; unrealised: number; realised: number }
export interface MyTrade { drink_name: string; side: "buy" | "sell"; quantity: number; price: number; realised: number | null; traded_at: string }
export const fetchPerformance = (days: number, city: City) => rpc<PerformancePoint[]>("sim_performance", { p_days: days, ...simCity(city) });
export const fetchAttribution = (city: City) => rpc<Attribution[]>("sim_attribution", simCity(city));
export const fetchMyTrades = (city: City) => rpc<MyTrade[]>("sim_my_trades", simCity(city));

// MARK: Leaderboards
export interface LeaderRow { display_name: string; total: number; is_me: boolean }
export const fetchLeaderboard = (city: City) => rpc<LeaderRow[]>("sim_leaderboard", simCity(city));

export interface CupRow { place: number; name: string; gain_pct: number; trades: number; is_me: boolean; named: boolean }
export interface WeekendCup {
  status: "upcoming" | "live" | "finishing" | "finished"; starts_at: string; ends_at: string; next_starts_at: string;
  rows: CupRow[]; my_badges: { week: string; place: number }[];
}
export const fetchWeekendCup = (city: City, limit = 20) => rpc<WeekendCup>("weekend_cup", { p_limit: limit, ...cityArg(city) });
/** False if the name isn't shown any more */
export const reportLeaderboardName = (name: string) => rpc<boolean>("report_leaderboard_name", { p_name: name, p_reason: null });

export interface LeaderboardSetting { display_name: string; show_name: boolean }
export async function fetchLeaderboardSetting(): Promise<LeaderboardSetting | null> {
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;
  const { data, error } = await supabase.from("sim_accounts").select("display_name, show_name").eq("user_id", auth.user.id).maybeSingle();
  if (error) throw error;
  return data as LeaderboardSetting | null;
}
export const saveLeaderboardName = (show: boolean, name: string) =>
  rpc<LeaderboardSetting>("set_leaderboard_name", { p_show: show, p_name: show ? name : null });

// MARK: News
export interface NewsItem {
  id: number; category: string; headline: string; drink_name: string | null; effect: number; starts_at: string;
  ends_at: string; is_live: boolean; cheers: number; comments: number; cheered_by_me: boolean;
}
export interface NewsComment { id: number; display_name: string; body: string; created_at: string; is_mine: boolean }
export const fetchNewsFeed = (city: City, limit = 40) => rpc<NewsItem[]>("sim_news_feed", { p_limit: limit, ...simCity(city) });
export const fetchComments = (eventId: number) => rpc<NewsComment[]>("news_comments_for", { p_event_id: eventId });
export const postComment = (eventId: number, body: string) => rpc<unknown>("post_news_comment", { p_event_id: eventId, p_body: body });
export const setCheer = (eventId: number, on: boolean) =>
  rpc<{ cheers: number; cheered_by_me: boolean }[] | { cheers: number; cheered_by_me: boolean }>("set_news_cheer", { p_event_id: eventId, p_on: on });
export const reportComment = (id: number) => rpc<unknown>("report_news_comment", { p_comment_id: id });
/** True if it was yours and is now gone */
export const deleteComment = (id: number) => rpc<boolean>("delete_news_comment", { p_comment_id: id });

export const NEWS_CATEGORIES: Record<string, string> = {
  pubs: "New pubs", prices: "Prices", drinks: "Drinks", tax: "Tax & licensing", weather: "Weather", deals: "Deals",
};
export const categoryLabel = (c: string) => NEWS_CATEGORIES[c] ?? "Demand";

/** "Where your PC went" (37a, my_pc_ledger): every Pint Credit in and out, so the numbers add up. difference must be 0. */
export interface PcLedger {
  summary: { start: number; bought: number; sold: number; fees: number; auctions_won: number; auctions_sold: number;
             expected_cash: number; cash: number; difference: number; holdings_value: number; total: number };
  lines: { at: string; kind: "start" | "buy" | "sell" | "fee" | "auction_won" | "auction_sold"; text: string; amount: number; balance: number }[];
}
export const fetchPcLedger = (city: City, limit = 200) => rpc<PcLedger>("my_pc_ledger", { p_limit: limit, ...simCity(city) });
