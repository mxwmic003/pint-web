import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LIVE_SQL, TASTE_OPT_IN } from "../config";
import { useAuth } from "./auth";
import { loadPreferences, type Preferences } from "./preferences";
import { supabase } from "./supabase";
import { loadAppearance } from "./theme";

// AI core, the web's part (Michael's 20 Dec item C; pint-scraper AI_CORE_PLAN.md item 9; SQL 47c–47e and the `assistant`
// Edge Function; the app's AICore.swift, word for word). The server tailors Pint Trader to each person; the web only
// shows it:
//   * the opt-in at the welcome ("Let Pint Trader learn what you like", OFF until chosen) and Me › What we think you like
//     (47c: my_taste_profile, set_taste_learning, reset_taste_profile, not_for_me);
//   * the experience plan (47d: my_experience): For you's card order, up to 3 shortcuts brought forward, compact spacing,
//     and the look (lager / stout) only for people who never chose an appearance. It can only reorder, never hide a card;
//   * the assistant in Ask (POST `assistant` {job, text, city, lat?, lng?}): only the typed words, the city id and, if the
//     browser already has one, the location rounded to about 100 m. Never the taste profile or account details;
//   * Me › Alerts (47e: my_alerts, alert_settings, set_alert_kind, alert_read, alert_fewer), each kind OFF until chosen.
// Nothing here encourages drinking or spending. Until LIVE_SQL.aiCore is on (TEST only until Chat 2 says 47a–47f are
// live) everything shows as before: the Me rows stay hidden, For you keeps its own order, Ask keeps only search.

// MARK: availability

/** The function isn't on this server (PostgREST: no such function) */
export function isMissing(e: unknown): boolean {
  const err = e as { code?: string; status?: number; message?: string } | null;
  return err?.code === "PGRST202" || err?.status === 404 || /Could not find the function/i.test(err?.message ?? "");
}

// MARK: taste learning (47c)

export interface StartTaste { types: Record<string, number>; features: Record<string, number> }
export interface TasteProfileReply {
  learning: boolean;
  types?: { name: string; strength: number; why?: string | null }[];
  features?: { key: string; label: string; strength: number; why?: string | null }[];
  notes?: string[];
  not_for_me?: number;
}

/** The welcome toggle, kept in this browser */
/** The opt-in, word for word as Michael approved it (30 Dec; the app uses the same words): the label, then the text */
export const LEARN_LABEL = "Let Pint Trader learn what you like";
export const LEARN_TEXT = "We use the pints you rate and the pubs you look at to suggest pints and pubs you'll probably like. "
  + "This is saved on our server, linked to your account. Only you see it in the app; it's never shown to other people, sold "
  + "or shared, and only Pint Trader staff can access it if needed to run the service. You can see it, reset it or turn it "
  + "off any time in Me › What we think you like. If you turn learning off or delete your account, we delete it within 30 days.";

export const CHOICE_KEY = "tasteLearningChoice";
/** The welcome said yes and the server hasn't been told yet */
export const PENDING_KEY = "tasteLearningPending";
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage blocked: fine */ } };

// The same mappings as the browser's own taste (forYou.ts) and the app's TasteProfile
const DRINK_TYPES: Record<string, string> = { Guinness: "Stout", Lager: "Lager", "Pale ale": "Pale Ale", Ale: "Ale", Stout: "Stout", Cider: "Cider", "Alcohol-free": "Alcohol-free" };
const VIBE_FEATURES: Record<string, string> = { "Quiet pub": "quiet", "Beer garden": "beer_garden", "Live sport": "live_sport", "Live music": "live_music", "Quiz night": "quiz", "Dog-friendly": "dog_friendly", "Late night": "late_licence" };

/** The welcome answers as the start of the server's profile (null when there are none) */
export function startTaste(prefs: Preferences): StartTaste | null {
  const start: StartTaste = { types: {}, features: {} };
  for (const d of prefs.drinks) { const t = DRINK_TYPES[d]; if (t) start.types[t] = (start.types[t] ?? 0) + 1; }
  for (const v of prefs.vibes) { const f = VIBE_FEATURES[v]; if (f) start.features[f] = (start.features[f] ?? 0) + 1; }
  return Object.keys(start.types).length || Object.keys(start.features).length ? start : null;
}

export const learningChosen = () => get(CHOICE_KEY) === "true";

/** The welcome's last step: remember the choice; a yes is sent at once if signed in, otherwise at the next sign-in */
export function chooseAtWelcome(on: boolean) {
  set(CHOICE_KEY, String(on));
  set(PENDING_KEY, String(on));
}

export async function fetchTasteProfile(): Promise<TasteProfileReply> {
  const { data, error } = await supabase.rpc("my_taste_profile");
  if (error) throw error;
  return data as TasteProfileReply;
}

/** On (with the welcome answers, if there are any) or off (the server deletes everything it learned) */
export async function setLearning(on: boolean): Promise<TasteProfileReply> {
  const { data, error } = await supabase.rpc("set_taste_learning", { p_on: on, p_start: on ? startTaste(loadPreferences()) : null });
  if (error) throw error;
  set(CHOICE_KEY, String(on));
  return data as TasteProfileReply;
}

export async function resetTaste(): Promise<TasteProfileReply> {
  const { data, error } = await supabase.rpc("reset_taste_profile");
  if (error) throw error;
  return data as TasteProfileReply;
}

/** "Not for me" in For you: the browser keeps its own copy; with learning on, the server's profile hears it too */
export async function tellNotForMe(pubId: number) {
  const { error } = await supabase.rpc("not_for_me", { p_pub_id: pubId, p_hide: true });
  if (error) throw error;
}

/** At sign-in (and after the welcome): send a "yes" from the welcome, once. Not on this server or offline: next time. */
export async function syncPending(): Promise<boolean> {
  if (!TASTE_OPT_IN || get(PENDING_KEY) !== "true") return false;   // off on live until Michael approves the wording
  try { await setLearning(true); set(PENDING_KEY, "false"); return true; } catch { return false; }
}

export function useTasteProfile() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ["my_taste_profile", session?.user.id],
    queryFn: fetchTasteProfile,
    enabled: LIVE_SQL.aiCore && !!session,
    retry: (n, e) => !isMissing(e) && n < 2,
  });
}

// MARK: the experience plan (47d)

export interface ExperiencePlan {
  version: number; card_order: string[]; bring_forward: string[]; tone: string; theme: string; density: string; alert_kinds: string[];
}

/** experience_lists(), word for word */
export const CARDS = ["near_you", "cheapest_near", "for_you", "popular_near_you", "your_locals", "rate_where_youve_been",
  "best_rated", "pint_stats", "coming_next", "scout_week"];
export const FORWARD_KEYS = ["price_scout", "report_price", "passport", "crawls", "friends", "practice_market",
  "pint_stats", "best_rated", "your_taste", "match_day"];
const TONES = ["plain", "friendly", "playful"];
const THEMES = ["system", "lager", "stout"];
const DENSITIES = ["comfortable", "compact"];
export const ALERT_KINDS = ["price_move", "report_confirmed", "new_drink", "crawl_reminder"];

export const DEFAULT_PLAN: ExperiencePlan = {
  version: 1, card_order: CARDS, bring_forward: [], tone: "friendly", theme: "system", density: "comfortable", alert_kinds: [],
};

/** The same checks as experience_plan_ok(): anything odd means the default */
export function planOk(p: unknown): p is ExperiencePlan {
  if (!p || typeof p !== "object" || Array.isArray(p)) return false;
  const o = p as Record<string, unknown>;
  const keys = ["version", "card_order", "bring_forward", "tone", "theme", "density", "alert_kinds"];
  if (Object.keys(o).some((k) => !keys.includes(k))) return false;
  const list = (v: unknown, allowed: string[]) => Array.isArray(v) && v.every((x) => typeof x === "string" && allowed.includes(x)) && new Set(v).size === v.length;
  return o.version === 1 && list(o.card_order, CARDS) && list(o.bring_forward, FORWARD_KEYS) && list(o.alert_kinds, ALERT_KINDS)
    && (o.bring_forward as string[]).length <= 3 && (o.alert_kinds as string[]).length <= 4
    && TONES.includes(o.tone as string) && THEMES.includes(o.theme as string) && DENSITIES.includes(o.density as string);
}

const PLAN_KEY = "experiencePlan";
function savedPlan(): ExperiencePlan {
  try { const p = JSON.parse(get(PLAN_KEY) ?? "null"); return planOk(p) ? p : DEFAULT_PLAN; } catch { return DEFAULT_PLAN; }
}

export async function fetchExperience(): Promise<ExperiencePlan> {
  const { data, error } = await supabase.rpc("my_experience");
  if (error) {
    if (isMissing(error)) return DEFAULT_PLAN;   // not on this server: as before
    throw error;                                 // offline: keep the last plan (below)
  }
  const plan = (data as { plan?: unknown } | null)?.plan;
  return planOk(plan) ? plan : DEFAULT_PLAN;
}

/** The plan for this person (the default for guests, before it's on the server, and for anything odd) */
export function useExperience(): ExperiencePlan {
  const { session, ready } = useAuth();
  const q = useQuery({
    queryKey: ["my_experience", session?.user.id ?? null],
    queryFn: fetchExperience,
    enabled: LIVE_SQL.aiCore && ready,
    staleTime: 10 * 60_000,
    retry: 1,
  });
  useEffect(() => { if (q.data) set(PLAN_KEY, JSON.stringify(q.data)); }, [q.data]);
  if (!LIVE_SQL.aiCore) return DEFAULT_PLAN;
  return q.data ?? savedPlan();
}

/** The web's own order of the same cards (ForYouCards' default layout, the same as the app's HomeView) */
export const APP_ORDER = ["scout_week", "near_you", "cheapest_near", "coming_next", "for_you", "popular_near_you",
  "your_locals", "rate_where_youve_been", "best_rated", "pint_stats"];

/** For you's order, or null for the web's own layout (the default plan changes nothing). Cards the plan doesn't list
 *  keep the web's order, after the listed ones; no card is ever hidden. */
export function homeOrder(plan: ExperiencePlan): string[] | null {
  if (plan.card_order.length === CARDS.length && plan.card_order.every((c, i) => c === CARDS[i])) return null;
  return [...plan.card_order, ...APP_ORDER.filter((c) => !plan.card_order.includes(c))];
}

/** Set when the person changes Me › Settings › Appearance: from then on the plan never changes the look */
export const APPEARANCE_CHOSEN = "appearanceChosen";
export function markAppearanceChosen() { set(APPEARANCE_CHOSEN, "true"); }

/** Lager (light) or stout (dark), only if the person never chose an appearance. Never saved as their own choice. */
export function applyPlanLook(plan: ExperiencePlan) {
  if (get(APPEARANCE_CHOSEN) === "true" || loadAppearance() !== "system") return;
  const root = document.documentElement;
  const want = plan.theme === "lager" ? "light" : plan.theme === "stout" ? "dark" : null;
  if (want) root.setAttribute("data-theme", want); else root.removeAttribute("data-theme");
  window.dispatchEvent(new Event("appearancechange"));
}

/** Mounted once (Layout): at sign-in sends a welcome "yes", and applies the plan's look */
export function useAiCoreSync() {
  const { session } = useAuth();
  const qc = useQueryClient();
  const plan = useExperience();
  useEffect(() => {
    if (!LIVE_SQL.aiCore || !session) return;
    syncPending().then((sent) => {
      if (sent) { qc.invalidateQueries({ queryKey: ["my_taste_profile"] }); qc.invalidateQueries({ queryKey: ["my_experience"] }); }
    });
  }, [session, qc]);
  useEffect(() => { if (LIVE_SQL.aiCore) applyPlanLook(plan); }, [plan]);
}

// MARK: the assistant (the `assistant` Edge Function)

export const JOBS = [
  { job: "plan_night", title: "Plan my night", example: "e.g. a quiet evening near Soho" },
  { job: "find_pub", title: "Find a pub", example: "e.g. somewhere with a beer garden" },
  { job: "compare_prices", title: "Compare prices", example: "e.g. Guinness near me" },
  { job: "explain_portfolio", title: "Explain my practice portfolio", example: "e.g. why did my portfolio move?" },
  { job: "group_crawl", title: "A crawl for a group", example: "e.g. four of us, two like cider" },
] as const;
export type Job = (typeof JOBS)[number]["job"];

export interface AssistantRequest { job: Job; text: string; city: string; lat?: number; lng?: number }
export interface AssistantAnswer { text: string; pubs: { id: number; name: string; area?: string | null }[]; source: string }

export const UNAVAILABLE = "The assistant isn't available yet. Search still works.";

/** About 100 m: 3 decimals */
export const round3 = (v: number) => Math.round(v * 1000) / 1000;

/** Exactly what's sent: the job, the typed words (or the job's name), the city id, and the location only if the browser
 *  already has one, rounded to about 100 m. Never the taste profile or anything about the account. */
export function assistantRequest(job: Job, typed: string, city: string, at: { lat: number; lng: number } | null): AssistantRequest {
  const words = typed.trim().length >= 2 ? typed.trim() : JOBS.find((j) => j.job === job)!.title;
  const req: AssistantRequest = { job, text: words.slice(0, 400), city };
  if (at) { req.lat = round3(at.lat); req.lng = round3(at.lng); }
  return req;
}

export async function askAssistant(req: AssistantRequest): Promise<AssistantAnswer> {
  const { data, error } = await supabase.functions.invoke("assistant", { body: req });
  if (error) throw error;
  const a = data as AssistantAnswer;
  if (!a || typeof a.text !== "string" || !Array.isArray(a.pubs)) throw new Error("unexpected answer");
  return a;
}

// MARK: the assistant for guests (Chat 2's assistant-guest, 30 Dec)

/** The jobs a guest may ask (the server takes these two) */
export const GUEST_JOBS: Job[] = ["find_pub", "compare_prices"];
export const GUEST_PER_DAY = 3;
const BROWSER_KEY = "guestBrowserId";

/** This browser's own random id (not linked to anyone), so the server can count 3 questions a day */
export function guestBrowserId(): string {
  try {
    let id = localStorage.getItem(BROWSER_KEY);
    if (!id || !/^[A-Za-z0-9-]{16,64}$/.test(id)) { id = crypto.randomUUID(); localStorage.setItem(BROWSER_KEY, id); }
    return id;
  } catch { return crypto.randomUUID(); }
}

export interface GuestAnswer extends AssistantAnswer { left: number | null }
/** A refusal written for people by the server ("You've used today's 3 questions…"); `limit` when it's the daily limit */
export class GuestRefused extends Error { constructor(message: string, readonly limit: boolean) { super(message); } }

export async function askAssistantGuest(req: AssistantRequest, turnstile: string): Promise<GuestAnswer> {
  const { data, error } = await supabase.functions.invoke("assistant-guest", { body: { ...req, browser: guestBrowserId(), turnstile } });
  if (error) {
    const res = (error as { context?: Response }).context;
    let body: { error?: string; reason?: string } | null = null;
    try { body = res ? await res.json() : null; } catch { /* not JSON */ }
    if (body?.error) throw new GuestRefused(body.error, res?.status === 429 && (body.reason === "browser" || body.reason === "ip"));
    throw error;
  }
  const a = data as GuestAnswer;
  if (!a || typeof a.text !== "string" || !Array.isArray(a.pubs)) throw new Error("unexpected answer");
  return a;
}

export function footnote(source: string): string | null {
  return source === "ai" ? "Written by AI from Pint Trader's prices and ratings" : source === "fallback" ? "Plain answer (no AI)" : null;
}

// MARK: alerts (47e)

export interface AlertItem { id: number; kind: string; title: string; body: string; why: string; pub_id: number | null; created_at: string; is_read: boolean }
export interface AlertKindSetting { kind: string; label: string; description: string; is_on: boolean; paused_until: string | null }

export const LIMITS_LINE = "At most 3 a day, none between 23:00 and 10:00. Notifications come later; for now they're here.";

export async function fetchAlerts(): Promise<AlertItem[]> {
  const { data, error } = await supabase.rpc("my_alerts");
  if (error) throw error;
  return (data ?? []) as AlertItem[];
}
export async function fetchAlertSettings(): Promise<AlertKindSetting[]> {
  const { data, error } = await supabase.rpc("alert_settings");
  if (error) throw error;
  return (data ?? []) as AlertKindSetting[];
}
export async function setAlertKind(kind: string, on: boolean) {
  const { error } = await supabase.rpc("set_alert_kind", { p_kind: kind, p_on: on });
  if (error) throw error;
}
export async function alertRead(id: number) {
  const { error } = await supabase.rpc("alert_read", { p_id: id });
  if (error) throw error;
}
export async function alertFewer(id: number) {
  const { error } = await supabase.rpc("alert_fewer", { p_id: id });
  if (error) throw error;
}

export function useAlerts() {
  const { session } = useAuth();
  return useQuery({
    queryKey: ["my_alerts", session?.user.id],
    queryFn: fetchAlerts,
    enabled: LIVE_SQL.aiCore && !!session,
    retry: (n, e) => !isMissing(e) && n < 2,
  });
}

/** "2026-12-23T…" → "23 Dec" */
export function day(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}
