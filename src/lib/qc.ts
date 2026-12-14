import { supabase } from "./supabase";

// The data QC hub (25a-qc-hub.sql): admins only. Every check is on the server: qc_queue, qc_counts, qc_decide and
// qc_scorecard refuse anyone who isn't in the admins list, and the queue carries no account ids.

export interface QcItem {
  kind: string; ref_id: string; pub_id: number | null; pub: string | null; title: string; detail: string;
  evidence: Record<string, unknown>; created_at: string | null;
}
export interface ScoreWeek {
  week: string; coverage_pct: number | null; median_age_days: number | null; agreement_pct: number | null; queue: number | null;
  spot_accuracy_pct: number | null; ai_misread_pct: number | null; decisions: number; reports: number;
}
export type Decision = "approve" | "fix" | "reject";

async function call<T>(name: string, params?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, params);
  if (error) throw error;
  return data as T;
}
export const fetchIsAdmin = () => call<boolean>("is_admin");
export const fetchQueue = (kind: string | null) => call<QcItem[]>("qc_queue", { p_kind: kind, p_limit: 300 });
export const fetchCounts = () => call<{ kind: string; waiting: number }[]>("qc_counts");
export const fetchScorecard = (weeks = 8) => call<ScoreWeek[]>("qc_scorecard", { p_weeks: weeks });
export const decide = (item: QcItem, decision: Decision, fix: Record<string, unknown> | null = null, note: string | null = null) =>
  call<string>("qc_decide", { p_kind: item.kind, p_ref_id: item.ref_id, p_decision: decision, p_fix: fix, p_note: note });

/** What a fix needs: a price, a name, yes/no, or which of two pubs to hide */
export type FixField = "price" | "name" | "value" | "remove";
export interface KindInfo {
  label: string; approve: string; reject?: string; fix?: { label: string; field: FixField };
  /** Approving needs a note (the server refuses without one): the box's label */
  approveNote?: string;
  /** A fix with nothing to fill in, one tap (shown only when the evidence has `when`) */
  oneTapFix?: { label: string; when: string };
  /** Evidence to list on the card, in this order: [key, label] */
  show?: [string, string][];
}

// What each button does, per kind (the server does exactly this in qc_decide)
export const KINDS: Record<string, KindInfo> = {
  price_jump: { label: "Price jumps", approve: "Price is right", fix: { label: "Correct it", field: "price" }, reject: "Remove price" },
  price_outlier: { label: "Far from the area median", approve: "Price is right", fix: { label: "Correct it", field: "price" }, reject: "Remove price" },
  sense_check: { label: "Failed sense checks", approve: "Price is right", fix: { label: "Correct it", field: "price" }, reject: "Remove price" },
  disagreement: { label: "Website v drinkers", approve: "Shown price is right", fix: { label: "Set the price", field: "price" }, reject: "Dismiss" },
  low_confidence: { label: "AI menu reads (unsure)", approve: "Read is right", fix: { label: "Correct it", field: "price" }, reject: "Remove price" },
  pub_report: { label: "Pub reports", approve: "Confirm", reject: "Report is wrong" },
  duplicate_pub: { label: "Duplicate pubs", approve: "Same pub: hide one", fix: { label: "Choose which to hide", field: "remove" }, reject: "Different pubs" },
  drink_name: { label: "Drink names", approve: "Name is fine", fix: { label: "Rename", field: "name" }, reject: "Not a drink: remove" },
  feature_conflict: { label: "Feature conflicts", approve: "Leave it to votes", fix: { label: "Set it", field: "value" } },
  rating_flag: { label: "Flagged ratings", approve: "Count it", reject: "Delete rating" },
  score_report: { label: "Reported scores", approve: "Score is fine", reject: "Re-check its ratings" },
  comment: { label: "Reported comments", approve: "Keep", reject: "Hide comment" },
  checkin_note: { label: "Reported check-in notes", approve: "Keep", reject: "Remove note" },
  leaderboard_name: { label: "Reported names", approve: "Keep name", reject: "Reset name" },
  spot_check: { label: "Spot-checks", approve: "Right", reject: "Wrong" },
  // Found by the automatic checks (36a): entry checks, the nightly sweep and the weekly AI re-read
  stale_pub: { label: "Stale pubs", approve: "Keep: check later" },
  type_outlier: { label: "Far from the area's type median", approve: "Price is right", fix: { label: "Correct it", field: "price" }, reject: "Remove price" },
  recheck_mismatch: { label: "AI re-read differs", approve: "Saved price is right", fix: { label: "Correct it", field: "price" }, reject: "Remove price" },
  near_duplicate: { label: "Two pubs at one spot", approve: "Same pub: hide one", fix: { label: "Choose which to hide", field: "remove" }, reject: "Different pubs" },
  osm_gone: { label: "Gone from OpenStreetMap", approve: "Closed: hide it", reject: "Still open" },
  quiet_pub: { label: "Quiet, or website gone", approve: "Closed: hide it", reject: "Still open" },
  hours_check: { label: "Opening hours", approve: "Hours are right", reject: "Clear these hours" },
  pub_location: { label: "Outside the city", approve: "Position is right", reject: "Not a pub here: hide" },
  name_drift: { label: "Drink-name drift", approve: "Keep the name", fix: { label: "Rename", field: "name" } },
  rating_burst: { label: "Rating bursts", approve: "Ratings are fine", reject: "Stop counting them" },
  owner_circle: { label: "Rated by the owner's friends", approve: "Ratings are fine", reject: "Stop counting them" },
  // 44c (13 Dec): open-data venues hidden as not a bar, and Claim your bar requests. 44d (14 Dec): a real bar with the
  // wrong website (a charity, a lodge): the fix clears the website and shows the bar
  not_a_bar: { label: "Not a bar? (open-data venues)", approve: "Not a bar: keep it hidden", reject: "It's a bar: show it",
    oneTapFix: { label: "Clear website, keep the bar", when: "website" },
    show: [["hidden", "Hidden now"], ["reason", "Why"], ["website", "Website"], ["area", "Area"], ["source_id", "Source id"]] },
  pub_claim: { label: "Bar claims", approve: "Phoned the bar: link them", reject: "Decline",
    approveNote: "How you checked (needed to link)",
    show: [["name", "Name"], ["role", "Role"], ["phone", "Phone given"], ["email", "Email given"], ["area", "Area"],
      ["address", "Address"], ["website", "Website"], ["city", "City"], ["other_open_claims", "Other open claims for this bar"]] },
};

/** The automatic checks' health (36a): each check against its threshold, the last sweep, the AI re-reads */
export interface HealthRow { check_name: string; value: number | null; threshold: number | null; ok: boolean; detail: string }
export interface QcStatus {
  health: HealthRow[];
  last_sweep: { started_at: string; finished_at: string | null; new_flags: number; resolved: number; errors: number } | null;
  rechecks: { menus: number; same_menu: number; compared: number; mismatched: number };
}
export const fetchQcStatus = () => call<QcStatus>("qc_status");
export const kindLabel = (k: string) => KINDS[k]?.label ?? k;

/** A pub report's Confirm hides the pub only for "closed" and "duplicate" */
export function approveLabel(item: QcItem): string {
  if (item.kind === "pub_report") {
    const k = String(item.evidence.kind ?? "");
    return k === "closed" || k === "duplicate" ? "Confirm: hide the pub" : "Done";
  }
  return KINDS[item.kind]?.approve ?? "Approve";
}
