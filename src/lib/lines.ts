import { supabase } from "./supabase";

// Pubs along a transport line (51a, Chat 2 1 Jan 2027; TEST until Michael OKs it for live: LIVE_SQL.lines).
// All four functions answer visitors. Each line carries its own credit, shown wherever its data is.
export interface TransitLine { id: string | number; name: string; mode: string; colour: string | null; stations: number; credit: string }
export interface LineStation { branch: number | string; seq: number; station_id: string | number; name: string; latitude: number; longitude: number }
export interface NearLine { pub_id: number; station_id: string | number; station_name: string; metres: number }
export interface LineStop {
  stop_no: number; pub_id: number; pub_name: string; station_id: string | number; station_name: string;
  metres_to_station: number; metres_from_last: number | null; stations_skipped: number;
}

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}

/** Tube and Overground lines read "Victoria line"; the rest keep their name ("Elizabeth line", "DLR", "MyCiTi T01") */
export const lineTitle = (l: Pick<TransitLine, "name" | "mode">) => (l.mode === "tube" || l.mode === "overground") ? `${l.name} line` : l.name;

/** About a 5-minute walk, like the app */
export const NEAR_LINE_METRES = 400;

export const fetchTransitLines = (city: string) => rpc<TransitLine[]>("transit_lines", { p_city: city });
export const fetchLineStations = (line: string | number) => rpc<LineStation[]>("line_stations", { p_line: line });
export const fetchPubsNearLine = (line: string | number, metres = NEAR_LINE_METRES) => rpc<NearLine[]>("pubs_near_line", { p_line: line, p_metres: metres });
export const crawlAlongLine = (a: { line: string | number; from: string | number; to: string | number | null; stops: number }) =>
  rpc<LineStop[]>("crawl_along_line", { p_line: a.line, p_from: a.from, p_to: a.to, p_stops: a.stops, p_metres: 500 });

/** Each station once, in line order (a branching line lists its shared stations on every branch) */
export function stationsInOrder(rows: LineStation[]): LineStation[] {
  const seen = new Set<string>();
  return [...rows].sort((a, b) => String(a.branch).localeCompare(String(b.branch), undefined, { numeric: true }) || a.seq - b.seq)
    .filter((s) => { const k = String(s.station_id); if (seen.has(k)) return false; seen.add(k); return true; });
}

// The filter "Near a station on the ___ line" is one selected key: line:<id>|<title> (the title travels with it, so the
// chip can say "Near the Victoria line" before the lines have loaded)
export const LINE_PREFIX = "line:";
export const lineKey = (l: TransitLine) => `${LINE_PREFIX}${l.id}|${lineTitle(l)}`;
export function parseLineKey(key: string): { id: string; title: string } | null {
  if (!key.startsWith(LINE_PREFIX)) return null;
  const [id, ...rest] = key.slice(LINE_PREFIX.length).split("|");
  return { id, title: rest.join("|") };
}
