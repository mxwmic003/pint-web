import { supabase } from "./supabase";

// Pint passport (28a, the app's Passport.swift): one stamp per pub you've really been to, kept for good. Every rule is
// on the server (one stamp per pub, ratings never count, 3 new a day, never your own pub, no points); this only shows
// them. Private: only you see it. Both functions also collect any new stamps, so they're called with POST (rpc's default).

export interface PassportStamp { pub_id: number; pub: string; area: string | null; city: string | null; first_at: string; proof: string }
export interface PassportBadge { key: string; title: string; detail: string; progress: number; goal: number; earned: boolean }

export async function fetchStamps(): Promise<PassportStamp[]> {
  const { data, error } = await supabase.rpc("my_passport");
  if (error) throw error;
  return (data ?? []) as PassportStamp[];
}
export async function fetchBadges(): Promise<PassportBadge[]> {
  const { data, error } = await supabase.rpc("my_passport_badges");
  if (error) throw error;
  return (data ?? []) as PassportBadge[];
}

/** How the server knew you were there */
export function proofWords(proof: string): string {
  switch (proof) {
    case "here": return "I'm here";
    case "check_in": return "Checked in";
    case "photo": case "menu": return "Menu photo";
    case "receipt": return "Receipt";
    case "pint": return "Pint redeemed";
    default: return "Visited";
  }
}
export function proofIcon(proof: string): string {
  return ({ here: "📍", check_in: "📌", photo: "📷", menu: "📷", receipt: "🧾", pint: "🍺" } as Record<string, string>)[proof] ?? "✓";
}
export function badgeIcon(key: string): string {
  if (key.startsWith("areas")) return "🗺️";
  if (key.startsWith("patch")) return "🏠";
  if (key.startsWith("cities")) return "🌍";
  if (key === "first-stamp") return "🎖️";
  return "🏛️";
}

/** Stamps grouped by area: the area with most stamps first (then A–Z), newest stamp first inside each (like the app) */
export function byArea(stamps: PassportStamp[]): { name: string; stamps: PassportStamp[] }[] {
  const groups = new Map<string, PassportStamp[]>();
  for (const s of stamps) {
    const k = s.area ?? "Other";
    groups.set(k, [...(groups.get(k) ?? []), s]);
  }
  return [...groups].map(([name, list]) => ({ name, stamps: list.sort((a, b) => Date.parse(b.first_at) - Date.parse(a.first_at)) }))
    .sort((a, b) => b.stamps.length - a.stamps.length || a.name.localeCompare(b.name));
}
