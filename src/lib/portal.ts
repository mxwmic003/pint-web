import { supabase } from "./supabase";

// The pub portal on the web (PUB_PORTAL_PLAN.md; 39a team, 39b managers, 39c two-step), the same server functions as
// the app's PubTeam.swift, TwoStep.swift and the weekly report. Every rule is on the server (pub_role): staff never
// see prices, sales or payouts; managers never see payouts; the pub sees the names people give, never their emails.

export type PubRole = "owner" | "manager" | "staff";

export interface PubRoleRow { pub_id: number; pub_name: string; area: string | null; role: PubRole }
export interface TeamMember { member_id: number; display_name: string; role: PubRole; since: string; is_me: boolean }
export interface OpenInvite { invite_id: number; role: "manager" | "staff"; created_at: string; expires_at: string }
export interface NewInvite { code: string; role: "manager" | "staff"; expires_at: string }
export interface PubScan { redeemed_at: string; drink: string | null; quantity: number; code_end: string; scanned_by: string }
export interface TeamLogRow { at: string; action: string; by_name: string; detail: Record<string, unknown> }
export interface OwnerScreening {
  id: number; title: string; sport: string; starts_at: string; ends_at: string; sound: boolean | null; note: string | null;
  deal_percent: number | null; deal_live: boolean;
}
export interface TwoStepStatus { required: boolean; manages_a_pub: boolean; enrolled: boolean; done: boolean; backup_codes_left: number }

export interface PubWeekReport {
  pub: string; week_start: string;
  sales: { pints_sold: number; takings: number; pints_redeemed: number; first_visits: number } | null;
  visitors: string; new_visitors: string;
  ratings: { pub_score: number | null; raters: number | null; pint_ratings_this_week: number; best_pints: { drink: string; score: number }[] };
  prices: { listed: number; checked_this_week: number; confirmed_by_drinkers: number; oldest_days: number | null };
  area_compare: { pub: number | null; area: number | null; district: string | null } | null;
  games_shown: number; deals: number;
}

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data as T;
}

// MARK: Roles and the team
export const fetchMyPubRoles = () => call<PubRoleRow[]>("my_pub_roles").then((r) => r ?? []);
export const fetchTeam = (pubId: number) => call<TeamMember[]>("pub_members_list", { p_pub_id: pubId }).then((r) => r ?? []);
export const fetchOpenInvites = (pubId: number) => call<OpenInvite[]>("pub_invites_open", { p_pub_id: pubId }).then((r) => r ?? []);
export const createInvite = (pubId: number, role: "manager" | "staff") => call<NewInvite>("pub_invite_create", { p_pub_id: pubId, p_role: role });
export const cancelInvite = (inviteId: number) => call<void>("pub_invite_cancel", { p_invite_id: inviteId });
export const removeMember = (memberId: number) => call<void>("pub_member_remove", { p_member_id: memberId });
export const leavePub = (pubId: number) => call<void>("pub_leave", { p_pub_id: pubId });
export const fetchScans = (pubId: number) => call<PubScan[]>("pub_redemptions", { p_pub_id: pubId }).then((r) => r ?? []);
export const fetchTeamLog = (pubId: number) => call<TeamLogRow[]>("pub_audit", { p_pub_id: pubId }).then((r) => r ?? []);
export const fetchPintsToServe = (pubId: number) => call<number>("pub_pints_to_serve", { p_pub_id: pubId });

/** Joins a team with a code. A wrong code comes back as an answer ({error}), every other problem as an error */
export async function joinTeam(code: string, name: string, adult: boolean): Promise<{ pub_name: string; role: PubRole }> {
  const answer = await call<{ error?: string; pub_name?: string; role?: PubRole }>("pub_invite_accept",
    { p_code: code, p_display_name: name.trim(), p_adult: adult });
  if (answer?.error) throw { message: answer.error, code: "P0001" };
  return { pub_name: answer?.pub_name ?? "the pub", role: answer?.role ?? "staff" };
}

// MARK: Games shown and the weekly report (owners and managers)
export const fetchOwnerScreenings = (pubId: number) => call<OwnerScreening[]>("my_pub_screenings", { p_pub_id: pubId }).then((r) => r ?? []);
export const removeScreening = (id: number) => call<void>("remove_screening", { p_id: id });
export const addScreening = (a: { pubId: number; title: string; sport: string; startsAt: Date; minutes: number; sound: boolean | null; note: string; dealPercent: number | null }) =>
  call<number>("add_screening", {
    p_pub_id: a.pubId, p_title: a.title.trim(), p_sport: a.sport, p_starts_at: a.startsAt.toISOString(), p_minutes: a.minutes,
    p_sound: a.sound, p_note: a.note.trim() || null, p_deal_percent: a.dealPercent,
  });
export const fetchWeekReport = (pubId: number, weekStart: string) => call<PubWeekReport>("my_pub_week_report", { p_pub_id: pubId, p_week_start: weekStart });

// MARK: Two-step sign-in (Supabase Auth MFA, an authenticator app) and backup codes
export const fetchTwoStep = () => call<TwoStepStatus>("my_two_step");
export const newBackupCodes = () => call<string[]>("two_step_backup_codes_new");

/** Phone lost: a backup code switches two-step off so it can be set up again */
export async function redeemBackupCode(code: string): Promise<void> {
  const answer = await call<{ error?: string }>("two_step_backup_code_use", { p_code: code });
  if (answer?.error) throw { message: answer.error, code: "P0001" };
}

/** Starts set-up: clears any half-finished one, then makes a new authenticator entry */
export async function enrollTwoStep(): Promise<{ id: string; uri: string; secret: string }> {
  const factors = await supabase.auth.mfa.listFactors();
  for (const f of factors.data?.all ?? []) if (f.status !== "verified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", issuer: "Pint Trader", friendlyName: `Pint Trader ${Math.floor(Date.now() / 1000)}` });
  if (error) throw error;
  return { id: data.id, uri: data.totp.uri, secret: data.totp.secret };
}

/** Checks a 6-digit code; on success this session counts as two-step ("aal2") */
export async function verifyTwoStep(factorId: string, code: string): Promise<void> {
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) throw error;
}

export async function verifiedFactorId(): Promise<string | null> {
  const { data } = await supabase.auth.mfa.listFactors();
  return data?.totp.find((f) => f.status === "verified")?.id ?? null;
}

// MARK: Pure helpers (tested in portal.test.ts)
export const roleName = (role: string) => (role === "owner" ? "Owner" : role === "manager" ? "Manager" : "Staff");

/** "ABCD-EFGH": easier to read out at the bar */
export const spacedCode = (code: string) => (code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code);

/** Letters and digits only, upper case (what the server compares) */
export const codeChars = (typed: string) => typed.replace(/[^A-Za-z0-9]/g, "").toUpperCase();

/** Owner removes anyone; a manager removes staff (the server checks too) */
export const canRemove = (me: PubRole, member: Pick<TeamMember, "role" | "is_me">) =>
  !member.is_me && (me === "owner" || (me === "manager" && member.role === "staff"));

/** A manager can cancel staff codes only; the owner any */
export const canCancel = (me: PubRole, invite: Pick<OpenInvite, "role">) => me === "owner" || invite.role === "staff";

/** The team log's words (the same as the app's) */
export function logWords(action: string): string {
  switch (action) {
    case "invite_created": return "made an invite code";
    case "invite_cancelled": return "cancelled an invite code";
    case "joined": return "joined the team";
    case "removed": return "removed someone";
    case "left": return "left the team";
    case "out_of_stock": return "marked a drink out of stock";
    case "back_in_stock": return "marked a drink back in stock";
    default: return action.replaceAll("_", " ");
  }
}

/** What the gate shows: set-up (when required and not set up), the 6-digit code (set up, not done this session), or the page */
export function gateStep(s: TwoStepStatus | null | undefined): "setup" | "code" | "open" {
  if (!s) return "open";
  if (s.manages_a_pub && !s.enrolled && s.required) return "setup";
  if (s.enrolled && !s.done) return "code";
  return "open";
}

/** The day a week-ago report starts from, as "2026-12-01" in the city's calendar (what the server's date means) */
export function reportDay(weeksBack: number, timeZone: string, now = new Date()): string {
  const d = new Date(now.getTime() - weeksBack * 7 * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

const csvCell = (v: unknown) => {
  const s = v == null ? "" : String(v);
  // Quote when needed, and stop a spreadsheet reading a cell as a formula
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};

/** The weekly report as CSV: one line per figure (Section, Figure, Value) */
export function reportCsv(r: PubWeekReport): string {
  const rows: [string, string, unknown][] = [["Report", "Pub", r.pub], ["Report", "Week starting", r.week_start]];
  if (r.sales) rows.push(["Pint Trader sales", "Pints sold", r.sales.pints_sold], ["Pint Trader sales", "Takings", r.sales.takings.toFixed(2)],
    ["Pint Trader sales", "Redeemed at the bar", r.sales.pints_redeemed], ["Pint Trader sales", "First visits", r.sales.first_visits]);
  rows.push(["Drinkers", "Came in", r.visitors], ["Drinkers", "For the first time", r.new_visitors]);
  if (r.ratings.pub_score != null) rows.push(["Drinkers", "Pub score (out of 10)", r.ratings.pub_score.toFixed(1)], ["Drinkers", "Raters", r.ratings.raters ?? 0]);
  rows.push(["Drinkers", "Pints rated this week", r.ratings.pint_ratings_this_week]);
  for (const p of r.ratings.best_pints) rows.push(["Drinkers", `Best rated: ${p.drink}`, p.score.toFixed(1)]);
  rows.push(["Prices", "Listed", r.prices.listed], ["Prices", "Checked this week", r.prices.checked_this_week], ["Prices", "Confirmed by drinkers", r.prices.confirmed_by_drinkers]);
  if (r.prices.oldest_days != null) rows.push(["Prices", "Oldest price (days)", r.prices.oldest_days]);
  if (r.area_compare?.pub != null && r.area_compare.area != null)
    rows.push(["Prices", `Your lager vs ${r.area_compare.district ?? "the area"}`, `${r.area_compare.pub.toFixed(2)} vs ${r.area_compare.area.toFixed(2)}`]);
  rows.push(["Other", "Games shown", r.games_shown], ["Other", "Deals running", r.deals]);
  return [["Section", "Figure", "Value"], ...rows].map((row) => row.map(csvCell).join(",")).join("\n") + "\n";
}
