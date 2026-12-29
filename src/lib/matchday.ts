import { supabase } from "./supabase";
import { cityArg, type City } from "./city";

// Match-day mode (30a, the app's match-day screens): games pubs say they're showing, from the server's screenings()
// (live cities only, no owner ids). "Match on now" filter, a badge on the map, a line in the list, "Showing" on the pub.
// Match deals become normal deals at kick-off, so prices and deals need nothing extra here.

export interface Screening {
  id: number; pub_id: number; pub: string; area: string | null; title: string; sport: string;
  starts_at: string; ends_at: string; sound: boolean | null; note: string | null; deal_percent: number | null; on_now: boolean;
}

export async function fetchScreenings(city: City, hours = 36): Promise<Screening[]> {
  const { data, error } = await supabase.rpc("screenings", { p_hours: hours, ...cityArg(city) });
  if (error) throw error;
  return (data ?? []) as Screening[];
}

export const SPORTS: Record<string, { name: string; icon: string }> = {
  football: { name: "Football", icon: "ball" }, rugby: { name: "Rugby", icon: "rugby" }, cricket: { name: "Cricket", icon: "cricket" },
  tennis: { name: "Tennis", icon: "tennis" }, motor: { name: "Motor racing", icon: "flag" }, boxing: { name: "Boxing", icon: "glove" },
  darts: { name: "Darts", icon: "target" }, other: { name: "Other", icon: "stadium" },
};
export const sportIcon = (sport: string) => (SPORTS[sport] ?? SPORTS.other).icon;

export const isOn = (s: Screening, now = new Date()) => Date.parse(s.starts_at) <= now.getTime() && now.getTime() < Date.parse(s.ends_at);

/** "On now · sound on", "Tonight 20:00 · sound off", "Today 15:00", "Sat 17:30" (in the city's time) */
export function when(s: Screening, timeZone: string, now = new Date()): string {
  const parts: string[] = [];
  const start = new Date(s.starts_at);
  const day = (d: Date) => new Intl.DateTimeFormat("en-GB", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(start);
  if (isOn(s, now)) parts.push("On now");
  else if (day(start) === day(now)) {
    const hour = Number(new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", hourCycle: "h23" }).format(start));
    parts.push(`${hour >= 17 ? "Tonight" : "Today"} ${time}`);
  } else parts.push(`${new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "short" }).format(start)} ${time}`);
  if (s.sound != null) parts.push(s.sound ? "sound on" : "sound off");
  return parts.join(" · ");
}

/** The list's line under a pub's name: "On now: Arsenal v Spurs" or "Arsenal v Spurs · Tonight 20:00 · sound off" */
export function listLine(s: Screening, timeZone: string, now = new Date()): string {
  return isOn(s, now) ? `On now: ${s.title}` : `${s.title} · ${when(s, timeZone, now)}`;
}

/** Each pub's games, on-now first, then soonest */
export function byPub(list: Screening[], now = new Date()): Map<number, Screening[]> {
  const m = new Map<number, Screening[]>();
  for (const s of list) m.set(s.pub_id, [...(m.get(s.pub_id) ?? []), s]);
  for (const games of m.values()) games.sort((a, b) => Number(isOn(b, now)) - Number(isOn(a, now)) || Date.parse(a.starts_at) - Date.parse(b.starts_at));
  return m;
}
