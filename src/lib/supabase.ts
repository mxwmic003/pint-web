import { createClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "../config";

// The one Supabase client. The publishable key only lets the website do what the database's own rules allow
// (row level security and function grants), exactly like the app.
// PKCE: links in sign-up emails come back as ?code=..., which doesn't clash with the #/ page addresses.

// Password reset links (from the app or the web) come back to the home page with the reset sign-in in the address
// fragment ("#access_token=…&type=recovery"). The PKCE client refuses that kind of link, so it's taken off the address
// here, before the client starts, and used by the "Set a new password" page (#/reset-password). Kept in memory only.
export interface Recovery { access_token: string; refresh_token: string }
export let recovery: Recovery | null = null;
export let recoveryProblem: string | null = null;
(function takeRecoveryFromAddress() {
  if (typeof window === "undefined") return;
  const frag = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const isRecovery = frag.get("type") === "recovery" && frag.get("access_token") && frag.get("refresh_token");
  const failed = frag.get("error_code") && /otp_expired|access_denied/.test(`${frag.get("error_code")} ${frag.get("error")}`);
  if (!isRecovery && !failed) return;
  if (isRecovery) recovery = { access_token: frag.get("access_token")!, refresh_token: frag.get("refresh_token")! };
  else recoveryProblem = "That reset link has expired or was already used. Ask for a new one.";
  window.history.replaceState(null, "", window.location.pathname + "#/reset-password");
})();

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});

/**
 * "Forgot password?": the email's link signs in with the reset in the address fragment, like the app's, so it works
 * in any browser or the app's own link handling (a PKCE link only works in the browser that asked for it).
 */
export async function sendPasswordReset(email: string, redirectTo: string, captchaToken?: string | null): Promise<void> {
  const once = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { flowType: "implicit", persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "pt-reset" },
  });
  await once.auth.resetPasswordForEmail(email, { redirectTo, ...(captchaToken ? { captchaToken } : {}) });
}
