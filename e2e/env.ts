import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

// The test project's settings and the test accounts' logins, read from pint-scraper's .env on this computer.
// They're never printed, saved in this repo or sent anywhere but the test project.
const LIVE_REF = "uwtmahxfxkowsiihfowc";
const ENV_FILE = process.env.PINT_SCRAPER_ENV ?? join(homedir(), "Projects/pint-scraper/.env");

function load(): Record<string, string> {
  let text: string;
  try { text = readFileSync(ENV_FILE, "utf8"); } catch {
    throw new Error(`Can't read ${ENV_FILE} (the web tests need pint-scraper's .env with the TEST_ settings)`);
  }
  const out: Record<string, string> = {};
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
  return out;
}

const raw = load();
function need(name: string): string {
  const v = raw[name];
  if (!v) throw new Error(`${name} is missing from pint-scraper's .env`);
  return v;
}

export const testUrl = need("TEST_SUPABASE_URL").replace(/\/(rest\/v1\/?)?$/, "");
export const testRef = testUrl.match(/^https:\/\/([a-z0-9]+)\./)?.[1] ?? "";
if (!testRef || testRef === LIVE_REF) throw new Error("Refusing: TEST_SUPABASE_URL is missing or is the live project");

export const testKey = need("TEST_SUPABASE_PUBLISHABLE_KEY");
export const dbPassword = () => need("TEST_SUPABASE_DB_PASSWORD");
export const accounts = {
  A: { email: need("TEST_USER_A_EMAIL"), password: need("TEST_USER_A_PASSWORD") },
  B: { email: need("TEST_USER_B_EMAIL"), password: need("TEST_USER_B_PASSWORD") },
  OWNER: { email: need("TEST_USER_OWNER_EMAIL"), password: need("TEST_USER_OWNER_PASSWORD") },   // owns The Lamplighter (test)
  DELETE: { email: need("TEST_USER_DELETE_EMAIL"), password: need("TEST_USER_DELETE_PASSWORD") }, // deleted by delete.spec.ts
};

/**
 * Make the DELETE test account again if a "Delete my account" test deleted it (the same as pint-scraper's setup.sh
 * reset on its delete-account branch). Uses the test project's secret key from .env, only for this; never printed.
 */
export async function ensureDeleteAccount(): Promise<void> {
  const key = need("TEST_SUPABASE_SECRET_KEY");
  const call = (method: string, path: string, body?: unknown) => fetch(`${testUrl}/auth/v1${path}`, {
    method, headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const listing = await call("GET", "/admin/users?per_page=200");
  if (!listing.ok) throw new Error(`Couldn't list the test accounts (HTTP ${listing.status})`);
  const users = ((await listing.json()).users ?? []) as { id: string; email: string }[];
  const found = users.find((u) => u.email === accounts.DELETE.email);
  const r = found
    ? await call("PUT", `/admin/users/${found.id}`, { password: accounts.DELETE.password, email_confirm: true })
    : await call("POST", "/admin/users", { email: accounts.DELETE.email, password: accounts.DELETE.password, email_confirm: true });
  if (!r.ok) throw new Error(`Couldn't make the DELETE test account (HTTP ${r.status})`);
}
/**
 * Make an unconfirmed account on the test project as sign-up does, without sending an email (the test accounts use
 * example.com addresses, which the server's sign-up refuses). Secret key from .env, only for this; never printed.
 */
export async function adminSignUp(email: string, password: string, data: Record<string, unknown>): Promise<unknown> {
  const key = need("TEST_SUPABASE_SECRET_KEY");
  const r = await fetch(`${testUrl}/auth/v1/admin/users`, {
    method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password, email_confirm: false, user_metadata: data }),
  });
  if (!r.ok) throw new Error(`Couldn't make the sign-up account (HTTP ${r.status})`);
  return r.json();
}
export const scraperDir = join(ENV_FILE, "..");   // where .env and the shared lock live
/** Where the test project's scripts come from (setup.sh reset): pint-scraper's main checkout, never whatever branch the
 *  shared folder happens to be on (11 Dec: an old branch's reset.sql cleared 42a's Cape Town tester list). The scripts
 *  still read the logins from the shared folder's .env. PINT_SCRAPER_SCRIPTS overrides it. */
const MAIN_CHECKOUT = join(homedir(), "Projects/pint-scraper-main");
export const scriptsDir = process.env.PINT_SCRAPER_SCRIPTS ?? (existsSync(join(MAIN_CHECKOUT, "supabase/test-project/setup.sh")) ? MAIN_CHECKOUT : scraperDir);
