import { readFileSync } from "node:fs";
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
};
export const scraperDir = join(ENV_FILE, "..");
