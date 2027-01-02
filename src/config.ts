// Public settings. Only keys that are safe to publish may live here (see CLAUDE.md):
// the Supabase URL, the Supabase publishable key, the Turnstile SITE key and the Sentry DSN.
// Never a Supabase secret/service-role key, a Stripe key or a Turnstile SECRET key.

import { LIVE_SUPABASE_PUBLISHABLE_KEY, LIVE_SUPABASE_URL } from "./liveProject";

// The browser tests (npm run e2e) run the site on this computer in "e2e" mode, pointed at the separate TEST project.
// Its address and key come from pint-scraper's .env at test time and are never saved here. The published build is
// never in this mode, and the test mode refuses to start against the live project. (import.meta.env.X is written out
// in full so the published build replaces it with its value and drops the test-only code completely.)
export const IS_TEST_PROJECT = import.meta.env.MODE === "e2e";
/** "Let Pint Trader learn what you like" (47c): OFF on live until Michael approves its privacy wording (30 Dec); the
 *  browser tests keep it, so it stays tested. On live, whoever already turned it on can still turn it off. */
export const TASTE_OPT_IN = true;   // on for live since 2 Jan 2027: Michael's final wording, privacy page live, app opens at the same time
function testProject(): { url: string; key: string } {
  const url = String(import.meta.env.VITE_TEST_SUPABASE_URL ?? "").replace(/\/(rest\/v1\/?)?$/, "");
  const key = String(import.meta.env.VITE_TEST_SUPABASE_PUBLISHABLE_KEY ?? "");
  // https for a hosted project; plain http only for the local Supabase on this computer (Docker, 25 Dec)
  if (!(url.startsWith("https://") || /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(url)) || !key) throw new Error("e2e mode needs the test project's address and key");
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

// The assistant for guests (Michael, 30 Dec; Chat 2's assistant-guest, 3 questions a day per browser, Turnstile on
// every question). Test builds have it; live once Chat 2 posts it's live there (49a + its secrets), then set true.
export const GUEST_ASSISTANT_LIVE = true;   // live since 1 Jan 2027 15:16 (Chat 2, inbox 4b93ff9)
export const GUEST_ASSISTANT = IS_TEST_PROJECT || GUEST_ASSISTANT_LIVE;

// Sentry error reports: set as a GitHub repo variable (SENTRY_DSN) and passed in at build time. Empty = off.
export const SENTRY_DSN: string = IS_TEST_PROJECT ? "" : String(import.meta.env.VITE_SENTRY_DSN ?? "");

// Where sign-up confirmation emails send people back to (also listed in Supabase > Authentication > URL Configuration)
export const SITE_URL = "https://mxwmic003.github.io/pint-web/";

// Cities (CAPE_TOWN_PLAN.md, 22a, live 2 Dec): the web reads every live city's money, time zone, map area and price
// limits from the server's cities() function. src/lib/city.ts keeps a built-in London row only for when it can't load.
export const CITIES_TABLE = true;

// Features whose server part (an SQL file) was on the test project before live. All run on live 2 Dec 2026 and switched
// on; kept so a future feature can wait the same way (set false until its SQL is live).
export const LIVE_SQL = {
  deleteAccount: true, // 20a-delete-account.sql
  rewards: true,       // 21a-rewards.sql (Price Scout, "Still £5.50?", points for price reports)
  rewardCredit: true,  // 24a (my_reward_credit, shown on Price Scout)
  rotatingQr: true,    // 24c-rotating-qr.sql (a pint's QR changes every 30 seconds)
  // Run on live 8 Dec 2026 (confirmed by calling each file's functions), so switched on:
  rewardsPhotos: true, // 27a-rewards-photos.sql (menu/receipt photos for points, the bounty map, scout leaderboards)
  passport: true,      // 28a-passport.sql (Pint passport)
  reports: true,       // 33a-reports.sql (Your month)
  rounds: true,        // 32a-rounds.sql (pint IOUs, Save my seat)
  crawls: true,        // 31a-crawls.sql (pub crawl planner)
  qcAuto: true,        // 36a-qc-automation.sql (automatic QC checks in the hub)
  auctions: true,      // 35a-practice-auctions.sql (practice auctions)
  aiSearch: true,      // 34a + 34b and the parse-search Edge Function (AI search, 20 a day, cached)
  matchDay: true,      // 30a-match-day.sql (Match on now)
  // Run on live after 8 Dec (confirmed by calling each file's functions), so switched on:
  simFixes: true, // 37a-sim-fixes.sql, live 8 Dec (Plan it for me with editable stops, Where your PC went)
  marketNaming: true,  // 38a-market-naming.sql, live 9 Dec (the bar price line, Where to get, pc_rates)
  pubPortal: true,     // 39a-pub-members + 39b-pub-managers + 39c-two-step, live 10 Dec (staff, managers, two-step sign-in)
  // On the test project only until Michael runs it on live, then true:
  busyPins: true,      // 41a-pub-busy.sql, live 11 Dec (pub_busy_levels: the map's "Fill shows: Busy", shown once there's enough data)
  capeTown: true,      // 42a, live 11 Dec (cities for testers, drinks.serving_ml, p_city on the city-aware functions)
  cityPractice: true,  // 42b, live 11 Dec (the practice market per city: p_city on sim_* and the practice functions)
  claims: true, // 44c-not-a-bar-and-claims.sql, live 14 Dec (checked read-only): Claim your bar; the QC hub's Bar claims and Not a bar
  scoutWeek: true, // 44e-price-scout-week.sql, live 14 Dec (checked read-only): Price Scout week, badges on Me, the Home card outside London
  cityWeather: true, // live 13 Dec (checked read-only): 43a + weather-now with a city ("Sun's out" from each city's own Met Office reading; my_month p_city)
  freshness: true, // 45a (live 17 Dec, pint-scraper 82f517e): freshness 0 flat / 1 OK / 2 fresh on rate_pint; the pour's head, new navigation only
  // 46a-unlocks.sql (progression, Michael 19 Dec): live since 20 Dec (checked read-only: unlock_rules matches TEST,
  // my_unlocks and my_taste refuse guests).
  unlocks: true,
  // 46b-crown-and-popular.sql (Michael, 20 Dec): the pub crown, its opt-out in Settings, guests' Popular near you and
  // crowns on map pins. Live since 23 Dec (checked read-only: pub_crowns, popular_pubs, pub_crown answer guests as on
  // TEST; my_crown_shown, crown_holders and crown_opt_outs refuse them).
  crown: true,
  // 47a–47f + the `assistant` Edge Function (AI core, Michael 20 Dec item C; pint-scraper AI_CORE_PLAN.md). Live since
  // 24 Dec (Chat 2, inbox 13:40; checked read-only: my_experience and experience_lists answer guests as on TEST; the
  // signed-in calls and the assistant refuse them). Off: the Me rows hide, For you keeps its own order, Ask only searches.
  aiCore: true,
  // 50a + 51a (Michael 1 Jan 2027: fireplace/log fire, pubs along a transport line): live since 2 Jan (run 10:24), line
  // data imported 14:10 (Chat 2, inbox 374f07c). A city with no lines yet hides "Near a station" and "Along a line".
  lines: true,
};

// Where people write to for help (shown on Delete my account)
export const SUPPORT_EMAIL = "enzulaltd@gmail.com";
