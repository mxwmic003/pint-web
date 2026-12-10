import { supabase } from "./supabase";

// "Get a round in" (32a, the app's Rounds.swift): pint IOUs between friends and "Save my seat". Friends only, usernames
// only, all rules on the server. "A pint" means any drink. Nothing is paid here, and there are no reminders to settle.
// Sending a pint to a friend changes who holds it, like buying, so it stays in the app.

export interface Iou { id: number; friend: string; i_owe: boolean; note: string | null; status: string; waiting_for_me: boolean; created_at: string }
export interface FriendSpot { check_in_id: number; username: string; pub_id: number; pub: string; spot: string | null; spot_note: string | null; seats_saved: number | null }

export const SPOTS: { key: string; label: string }[] = [
  { key: "garden", label: "In the garden" }, { key: "bar", label: "By the bar" }, { key: "upstairs", label: "Upstairs" },
  { key: "downstairs", label: "Downstairs" }, { key: "back_room", label: "In the back room" }, { key: "outside_front", label: "Outside the front" },
  { key: "by_the_screen", label: "By the screen" }, { key: "other", label: "Somewhere else" },
];

/** "In the garden · saving 2 seats · Under the big umbrella" */
export function spotWords(s: Pick<FriendSpot, "spot" | "seats_saved" | "spot_note">): string {
  const parts: string[] = [];
  const label = SPOTS.find((x) => x.key === s.spot)?.label;
  if (label) parts.push(label);
  if (s.seats_saved && s.seats_saved > 0) parts.push(`saving ${s.seats_saved} ${s.seats_saved === 1 ? "seat" : "seats"}`);
  if (s.spot_note) parts.push(s.spot_note);
  return parts.join(" · ");
}

/** Where you're checked in now, with your saved seat (37a my_current_check_in, the app's AtTheBar) */
export interface CurrentCheckIn { check_in_id: number; pub_id: number; pub: string; here_until: string; spot: string | null; spot_note: string | null; seats_saved: number }
export async function fetchMyCurrentCheckIn(): Promise<CurrentCheckIn | null> {
  const { data, error } = await supabase.rpc("my_current_check_in");
  if (error) throw error;
  return ((data ?? []) as CurrentCheckIn[])[0] ?? null;
}

/** Open IOUs added up per friend: +2 = they owe you 2, −1 = you owe them 1 (only non-zero, A–Z) */
export function tally(ious: Iou[]): { friend: string; net: number }[] {
  const m = new Map<string, number>();
  for (const i of ious) if (i.status === "open") m.set(i.friend, (m.get(i.friend) ?? 0) + (i.i_owe ? -1 : 1));
  return [...m].filter(([, n]) => n !== 0).map(([friend, net]) => ({ friend, net })).sort((a, b) => a.friend.localeCompare(b.friend));
}

export const statusWords = (s: string) => (s === "pending" ? "waiting for them" : s);

async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}
export const fetchIous = () => rpc<Iou[]>("my_ious");
export const makeIou = (username: string, iOwe: boolean, note: string | null) => rpc<unknown>("iou_make", { p_username: username, p_i_owe: iOwe, p_note: note });
export const updateIou = (id: number, action: "accept" | "decline" | "settle" | "cancel") => rpc<unknown>("iou_update", { p_id: id, p_action: action });
export const setMySpot = (spot: string, seats: number, note: string | null) => rpc<unknown>("set_my_spot", { p_spot: spot, p_seats: seats, p_note: note });
export const fetchFriendsSpots = () => rpc<FriendSpot[]>("friends_spots");
