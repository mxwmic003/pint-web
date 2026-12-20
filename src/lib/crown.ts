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

/** Every crowned pub in the city, for the map pins (46b, 20 Dec): no names; the pub page's pub_crown gives the name */
export async function fetchPubCrowns(city: City): Promise<Map<number, boolean>> {
  const { data, error } = await supabase.rpc("pub_crowns", cityArg(city));
  if (error) throw error;
  return new Map(((data ?? []) as { pub_id: number; is_me: boolean | null }[]).map((r) => [Number(r.pub_id), r.is_me === true]));
}

const CROWN_PATH = "M2 11 L1 3.5 L5 6.5 L8 1.5 L11 6.5 L15 3.5 L14 11 Z";
/** Put the small crown on a map pin: amber, filled when it's yours, outlined otherwise; the spoken label says it */
export function crownPin(el: HTMLElement, mine: boolean | undefined): HTMLElement {
  if (mine === undefined) return el;
  el.classList.add("crowned");
  const c = document.createElement("span");
  c.className = `map-crown${mine ? " mine" : ""}`;
  c.setAttribute("aria-hidden", "true");
  c.innerHTML = `<svg viewBox="0 0 16 12" width="16" height="12"><path d="${CROWN_PATH}" /></svg>`;
  el.appendChild(c);
  el.setAttribute("aria-label", `${el.getAttribute("aria-label") ?? ""}, ${mine ? "your Price Scout crown" : "Price Scout crown"}`);
  return el;
}
