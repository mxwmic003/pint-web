import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { accounts, dbPassword, scraperDir, testRef } from "./env";

// Before every run: clear what the test accounts did (pint-scraper's reset, the same one the app's UI tests use),
// then add the web tests' own rows (a Wallet pint, a news story). TEST project only: both scripts refuse live.
export default function globalSetup() {
  const reset = join(scraperDir, "supabase/test-project/setup.sh");
  if (!existsSync(reset)) throw new Error(`Can't find ${reset}`);
  execFileSync("zsh", [reset, "reset"], { stdio: "pipe" });

  const psql = process.env.PSQL ?? "/opt/homebrew/opt/libpq/bin/psql";
  const pooler = process.env.TEST_SUPABASE_POOLER_HOST ?? "aws-1-eu-west-1.pooler.supabase.com";
  execFileSync(psql, [
    `host=${pooler} port=5432 user=postgres.${testRef} dbname=postgres sslmode=require`,
    "-q", "-X", "-v", "ON_ERROR_STOP=1", "-v", `a_email=${accounts.A.email}`, "-f", join(dirname(fileURLToPath(import.meta.url)), "seed-web.sql"),
  ], { stdio: "pipe", env: { ...process.env, PGPASSWORD: dbPassword() } });
}
