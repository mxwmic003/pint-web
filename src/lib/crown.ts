import { supabase } from "./supabase";
import { cityArg, type City } from "./city";
import { metres } from "./pubs";

// 46b (Michael, 20 Dec; the app's CrownAndPopular.swift).
// The pub crown: each pub's top Price Scout over the last 30 days, from verified prices only (never drinks, visits or
// buying; the pub's own team can't hold it; anyone can opt out). Recognition only: no money, credit, points or prizes.
// Popular near you: for guests, the city's pubs that 3 or more different people rated this month. The server sends the
// city's list and the browser keeps the near ones, so the location is never sent.

export interface PubCrown { name: string; is_me: boolean }
export interface PopularPub { pub_id: number; people: number }

/** Near you = within this many metres, the same as the app */
export const POPULAR_METRES = 1_500;

export async function fetchPubCrown(pubId: number): Promise<PubCrown | null> {
  const { data, error } = await supabase.rpc("pub_crown", { p_pub_id: pubId });
  if (error) throw error;
  return ((data ?? []) as PubCrown[])[0] ?? null;
}

export async function fetchCrownShown(): Promise<boolean> {
  const { data, error } = await supabase.rpc("my_crown_shown");
  if (error) throw error;
  return data === true;
}

export async function setCrownShown(shown: boolean): Promise<boolean> {
  const { data, error } = await supabase.rpc("set_crown_shown", { p_shown: shown });
  if (error) throw error;
  return data === true;
}

export async function fetchPopularPubs(city: City): Promise<PopularPub[]> {
  const { data, error } = await supabase.rpc("popular_pubs", cityArg(city));
  if (error) throw error;
  return (data ?? []) as PopularPub[];
}

/** The server's order (most people first), kept to those near you when we know where you are; at most `limit` */
export function nearestPopular<P extends { id: number; latitude: number; longitude: number }>(
  rows: PopularPub[], pubs: P[], at: { lat: number; lng: number } | null, limit = 3,
): { pub: P; people: number }[] {
  const byId = new Map(pubs.map((p) => [p.id, p]));
  const out: { pub: P; people: number }[] = [];
  for (const r of rows) {
    const pub = byId.get(r.pub_id);
    if (!pub) continue;
    if (at && metres(at.lat, at.lng, pub.latitude, pub.longitude) > POPULAR_METRES) continue;
    out.push({ pub, people: r.people });
    if (out.length === limit) break;
  }
  return out;
}
