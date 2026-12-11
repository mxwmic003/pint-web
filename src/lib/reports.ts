import { supabase } from "./supabase";
import { LIVE_SQL } from "../config";
import { cityArg, type City } from "./city";

// "Your month" (33a, the app's YourMonthView): a private report for drinkers. Never shared (no share button, on
// purpose). Units are only an estimate from pints redeemed through Pint Trader, always shown with the NHS guide.
export interface MyMonth {
  month: string; pubs_explored: number; new_areas: number; new_pubs: string[]; money_saved: number;
  best_pints: { drink: string; pub: string; score: number }[]; scout_points: number; practice_trades: number;
  practice_change: number | null; practice_city?: string; pints_redeemed: number; units_estimate: number; units_per_week: number; nhs_guide: string;
}

/** The first day of the month, monthsBack months ago, as a London day "yyyy-MM-01" */
export function londonMonthStart(monthsBack: number, now = new Date()): string {
  const [y, m] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit" }).format(now).split("-").map(Number);
  const total = y * 12 + (m - 1) - monthsBack;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}-01`;
}
export const monthName = (yyyyMmDd: string) =>
  new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${yyyyMmDd}T00:00:00Z`));

/** city: the practice part's city (43a; sent only outside London). Everything else is the same in every city */
export async function fetchMyMonth(month: string, city: City): Promise<MyMonth> {
  const { data, error } = await supabase.rpc("my_month", { p_month: month, ...(LIVE_SQL.cityWeather ? cityArg(city) : {}) });
  if (error) throw error;
  return data as MyMonth;
}
