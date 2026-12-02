// Public settings. Only keys that are safe to publish may live here (see CLAUDE.md):
// the Supabase URL, the Supabase publishable key, the Turnstile SITE key and the Sentry DSN.
// Never a Supabase secret/service-role key, a Stripe key or a Turnstile SECRET key.

import { LIVE_SUPABASE_PUBLISHABLE_KEY, LIVE_SUPABASE_URL } from "./liveProject";

// The browser tests (npm run e2e) run the site on this computer in "e2e" mode, pointed at the separate TEST project.
// Its address and key come from pint-scraper's .env at test time and are never saved here. The published build is
// never in this mode, and the test mode refuses to start against the live project. (import.meta.env.X is written out
// in full so the published build replaces it with its value and drops the test-only code completely.)
export const IS_TEST_PROJECT = import.meta.env.MODE === "e2e";
function testProject(): { url: string; key: string } {
  const url = String(import.meta.env.VITE_TEST_SUPABASE_URL ?? "").replace(/\/(rest\/v1\/?)?$/, "");
  const key = String(import.meta.env.VITE_TEST_SUPABASE_PUBLISHABLE_KEY ?? "");
  if (!url.startsWith("https://") || !key) throw new Error("e2e mode needs the test project's address and key");
  if (url === LIVE_SUPABASE_URL) throw new Error("e2e mode refuses the live project");
  return { url, key };
}
export const SUPABASE_URL = IS_TEST_PROJECT ? testProject().url : LIVE_SUPABASE_URL;
export const SUPABASE_PUBLISHABLE_KEY = IS_TEST_PROJECT ? testProject().key : LIVE_SUPABASE_PUBLISHABLE_KEY;

// Cloudflare Turnstile ("are you human?") site key: public by design. The secret key lives only in Supabase.
// On your own computer (npm run dev) we use Cloudflare's published test key, which always shows and always passes,
// because the real key only works on the hostnames listed in Cloudflare.
const TURNSTILE_LIVE_KEY = "0x4AAAAAAGa1ojLPmNCDQ2v-";
const TURNSTILE_TEST_KEY = "1x00000000000000000000AA";
export const TURNSTILE_SITE_KEY = import.meta.env.DEV || IS_TEST_PROJECT ? TURNSTILE_TEST_KEY : TURNSTILE_LIVE_KEY;

// Supabase's captcha switch (Auth > Bot and Abuse Protection). OFF until the iPhone app sends Turnstile tokens too
// (it's one switch for both; agreed 1 Dec). While it's off, sign-in never waits for Turnstile. When it's turned on,
// set this to true in the same change.
export const CAPTCHA_REQUIRED = false;

// Sentry error reports: set as a GitHub repo variable (SENTRY_DSN) and passed in at build time. Empty = off.
export const SENTRY_DSN: string = IS_TEST_PROJECT ? "" : String(import.meta.env.VITE_SENTRY_DSN ?? "");

// Where sign-up confirmation emails send people back to (also listed in Supabase > Authentication > URL Configuration)
export const SITE_URL = "https://mxwmic003.github.io/pint-web/";

// Cities (CAPE_TOWN_PLAN.md): true once the app chat's `cities` table (step A1) is live, so the web reads every city's
// money, time zone, map area and price limits from it. Until then src/lib/city.ts uses its built-in row. (Off, because
// asking for a table that doesn't exist yet shows an error in every visitor's browser console.)
export const CITIES_TABLE = false;

// Features whose server part (an SQL file) is on the test project but not yet on live. Until Michael runs the file on
// live they show only in the browser tests (test project); then set it to true in the same change, and they're live.
export const LIVE_SQL = {
  deleteAccount: IS_TEST_PROJECT, // 20a-delete-account.sql
  rewards: IS_TEST_PROJECT,       // 21a-rewards.sql (Price Scout, "Still £5.50?", points for price reports)
  rewardCredit: IS_TEST_PROJECT,  // 24a (my_reward_credit, shown on Price Scout)
  rotatingQr: IS_TEST_PROJECT,    // 24c-rotating-qr.sql (a pint's QR changes every 30 seconds)
};

// Where people write to for help (shown on Delete my account)
export const SUPPORT_EMAIL = "enzulaltd@gmail.com";
