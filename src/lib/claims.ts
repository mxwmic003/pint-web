import { supabase } from "./supabase";

// Claim your bar (44c, PARITY gap 14): a signed-in drinker asks to manage a bar that isn't on Pint Trader. Nothing is
// linked by itself: it waits in the QC hub, where an admin phones the bar on its public number, then links or declines.
export type ClaimRole = "owner" | "manager" | "staff" | "other";
export const CLAIM_ROLES: [ClaimRole, string][] = [["owner", "Owner"], ["manager", "Manager"], ["staff", "Staff"], ["other", "Other"]];
export interface MyClaim {
  pub_id: number; pub: string; area: string | null; status: "open" | "linked" | "declined"; created_at: string; decided_at: string | null;
}

/** Returns the sentence to show; a refusal comes back as an error with a plain sentence */
export async function requestClaim(pubId: number, f: { name: string; role: ClaimRole | ""; phone: string; email: string }): Promise<string> {
  const { data, error } = await supabase.rpc("request_pub_claim", {
    p_pub_id: pubId, p_name: f.name, p_role: f.role, p_phone: f.phone.trim() || null, p_email: f.email.trim() || null,
  });
  if (error) throw error;
  return String(data);
}

export async function fetchMyClaims(): Promise<MyClaim[]> {
  const { data, error } = await supabase.rpc("my_pub_claims");
  if (error) throw error;
  return (data ?? []) as MyClaim[];
}

/** "13 Dec 2026" */
export const claimDate = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
