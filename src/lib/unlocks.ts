import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { LIVE_SQL } from "../config";
import { useAuth } from "./auth";
import { loadPreferences, type Preferences } from "./preferences";
import { supabase } from "./supabase";

// Progression (Michael, 19 Dec; pint-scraper ROADMAP "Progression"; 46a-unlocks.sql; the app's Unlocks.swift).
// Four features appear when the app knows enough to make them good, never as a prize: Pints you'd like, Your taste,
// Your locals and Friends extras. Until then one soft "Coming next" card says what's next and why (no counts, no
// targets). Anyone can switch each one on early, or off, in Me › Settings › Features (kept in this browser).
// Every line of wording comes from the server's `unlock_rules` (readable by visitors too), never copied here.
// Your locals is worked out in this browser only and never sent; the first-launch taps are sent only as a yes/no.

export const FEATURES = ["pints_you_like", "your_taste", "your_locals", "friends_extras"] as const;
export type Feature = (typeof FEATURES)[number];
export type Mode = "automatic" | "on" | "off";

export interface UnlockRule {
  feature: string; label: string; kind: string; needed: number;
  next_step: string; why: string; early_note: string; sort: number;
}
interface MyUnlock { feature: string; unlocked: boolean | null }
export interface TasteCount { note: string; times: number; ready: boolean }

/** Any of the 4 first-launch taps made (any answer), sent only as a yes/no */
export const hasAnswers = (p: Preferences) => p.uses.length > 0 || p.drinks.length > 0 || p.vibes.length > 0 || p.homeArea.trim() !== "";

export async function fetchUnlockRules(): Promise<UnlockRule[]> {
  const { data, error } = await supabase.from("unlock_rules")
    .select("feature, label, kind, needed, next_step, why, early_note, sort").order("sort");
  if (error) throw error;
  return (data ?? []) as UnlockRule[];
}

export async function fetchMyUnlocks(hasPrefs: boolean): Promise<MyUnlock[]> {
  const { data, error } = await supabase.rpc("my_unlocks", { p_has_prefs: hasPrefs });
  if (error) throw error;
  return (data ?? []) as MyUnlock[];
}

export async function fetchMyTaste(): Promise<TasteCount[]> {
  const { data, error } = await supabase.rpc("my_taste");
  if (error) throw error;
  return (data ?? []) as TasteCount[];
}

// MARK: Your locals, in this browser only

const LOCALS_KEY = "localsDays";
const WINDOW_DAYS = 60;

/** A date as YYYY-MM-DD in this browser's own time zone */
export function dayOf(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function loadDays(): Record<string, string[]> {
  try {
    const raw = JSON.parse(localStorage.getItem(LOCALS_KEY) ?? "{}") as unknown;
    if (!raw || typeof raw !== "object") return {};
    const out: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(raw)) if (Array.isArray(v)) out[k] = v.filter((x): x is string => typeof x === "string");
    return out;
  } catch { return {}; }
}

/** A pub's page was opened (many times in one day count once). Days older than 60 are forgotten. */
export function pubOpened(pubId: number, now = new Date()) {
  if (!LIVE_SQL.unlocks || !Number.isFinite(pubId)) return;
  const oldest = dayOf(new Date(now.getTime() - WINDOW_DAYS * 86_400_000));
  const all: Record<string, string[]> = {};
  for (const [k, days] of Object.entries(loadDays())) {
    const kept = days.filter((d) => d >= oldest);
    if (kept.length) all[k] = kept;
  }
  const today = dayOf(now);
  const mine = all[String(pubId)] ?? [];
  if (!mine.includes(today)) all[String(pubId)] = [...mine, today];
  try { localStorage.setItem(LOCALS_KEY, JSON.stringify(all)); } catch { /* storage blocked: fine */ }
  window.dispatchEvent(new CustomEvent("storedchange", { detail: LOCALS_KEY }));
}

/** Your locals: pubs opened on at least `needed` different days in the last 60, most days first */
export function localPubIds(needed: number, now = new Date()): number[] {
  const oldest = dayOf(new Date(now.getTime() - WINDOW_DAYS * 86_400_000));
  return Object.entries(loadDays())
    .map(([k, days]) => ({ id: Number(k), days: new Set(days.filter((d) => d >= oldest)).size }))
    .filter((x) => Number.isFinite(x.id) && x.id > 0 && x.days >= needed)
    .sort((a, b) => b.days - a.days || a.id - b.id)
    .map((x) => x.id);
}

// MARK: The Settings › Features switches, in this browser only

const modeKey = (f: Feature) => `feature.${f}`;

export function loadMode(f: Feature): Mode {
  try {
    const v = localStorage.getItem(modeKey(f));
    return v === "on" || v === "off" ? v : "automatic";
  } catch { return "automatic"; }
}

/** Switching to what it would be anyway goes back to automatic, so it still turns on by itself later (as the app) */
export function saveMode(f: Feature, on: boolean, ready: boolean) {
  try {
    if (on === ready) localStorage.removeItem(modeKey(f));
    else localStorage.setItem(modeKey(f), on ? "on" : "off");
  } catch { /* fine */ }
  window.dispatchEvent(new CustomEvent("storedchange", { detail: modeKey(f) }));
}

/** Re-render when a switch or Your locals changes (in this tab or another) */
function useStoreTick() {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const bump = () => setTick((t) => t + 1);
    window.addEventListener("storedchange", bump);
    window.addEventListener("storage", bump);
    return () => { window.removeEventListener("storedchange", bump); window.removeEventListener("storage", bump); };
  }, []);
  return tick;
}

export interface Unlocks {
  /** false on live until 46a is run: everything shows as before and nothing new appears */
  active: boolean;
  rule: (f: Feature) => UnlockRule | undefined;
  ready: (f: Feature) => boolean;
  mode: (f: Feature) => Mode;
  isOn: (f: Feature) => boolean;
  set: (f: Feature, on: boolean) => void;
  comingNext: Feature | null;
  locals: number[];
  taste: TasteCount[];
}

export function useUnlocks(): Unlocks {
  const { session } = useAuth();
  const uid = session?.user.id;
  useStoreTick();
  const active = LIVE_SQL.unlocks;
  const hasPrefs = hasAnswers(loadPreferences());
  const rules = useQuery({ queryKey: ["unlock_rules"], queryFn: fetchUnlockRules, enabled: active, staleTime: 10 * 60_000 });
  const mine = useQuery({ queryKey: ["my_unlocks", uid, hasPrefs], queryFn: () => fetchMyUnlocks(hasPrefs),
    enabled: active && !!uid, refetchOnMount: "always" });
  const taste = useQuery({ queryKey: ["my_taste", uid], queryFn: fetchMyTaste, enabled: active && !!uid, refetchOnMount: "always" });

  const rule = (f: Feature) => rules.data?.find((r) => r.feature === f);
  const locals = active ? localPubIds(rule("your_locals")?.needed ?? 3) : [];
  const ready = (f: Feature) => {
    if (!active) return true;
    if (f === "your_locals") return locals.length > 0;
    return mine.data?.find((u) => u.feature === f)?.unlocked === true;   // signed out: not ready
  };
  const mode = (f: Feature): Mode => (active ? loadMode(f) : "automatic");
  const isOn = (f: Feature) => { const m = mode(f); return m === "on" || (m === "automatic" && ready(f)); };
  // Only once the rules have loaded (no card at all rather than a card without its line)
  const comingNext = active && rules.data
    ? FEATURES.filter((f) => rule(f)).sort((a, b) => rule(a)!.sort - rule(b)!.sort)
      .find((f) => mode(f) === "automatic" && !ready(f)) ?? null
    : null;
  return {
    active, rule, ready, mode, isOn, comingNext, locals, taste: taste.data ?? [],
    set: (f, on) => saveMode(f, on, ready(f)),
  };
}
