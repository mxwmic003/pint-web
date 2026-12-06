import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { accounts, ensureDeleteAccount, scraperDir } from "./env";
import { testPsql } from "./helpers";

// Before every run: wait for the test project to be free (the app's UI tests use the same project and accounts), then
// clear what the test accounts did (pint-scraper's reset, the same one the app's UI tests use) and add the web tests'
// own rows (a Wallet pint, a news story, the bots' prices). TEST project only: both scripts refuse live.
// The pretend pubs are NOT re-seeded here (that would break an app UI test run): the owner tests undo their changes.
// E2E_READ_ONLY=1 skips the lock, the reset and the rows, for visitor-only runs that change nothing.
const LOCK = join(scraperDir, ".test-project.lock");
const STALE_MS = 60 * 60_000; // the app's full UI suite takes about 35 minutes

function sleep(ms: number) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); }

function takeLock() {
  for (let waited = 0; existsSync(LOCK); waited += 10_000) {
    if (Date.now() - statSync(LOCK).mtimeMs > STALE_MS) { rmSync(LOCK, { force: true }); break; }
    if (waited === 0) console.log(`The test project is in use (${readFileSync(LOCK, "utf8").trim()}): waiting…`);
    sleep(10_000);
  }
  writeFileSync(LOCK, `pint-web e2e, started ${new Date().toISOString()}\n`);
}

export default async function globalSetup() {
  if (process.env.E2E_READ_ONLY === "1") return;
  takeLock();
  const reset = join(scraperDir, "supabase/test-project/setup.sh");
  if (!existsSync(reset)) throw new Error(`Can't find ${reset}`);
  execFileSync("zsh", [reset, "reset"], { stdio: "pipe" });
  await ensureDeleteAccount();

  testPsql(["-q", "-X", "-v", "ON_ERROR_STOP=1", "-v", `a_email=${accounts.A.email}`, "-v", `o_email=${accounts.OWNER.email}`,
    "-f", join(dirname(fileURLToPath(import.meta.url)), "seed-web.sql")]);

  // Playwright runs this when everything has finished: free the test project
  return () => { if (existsSync(LOCK) && readFileSync(LOCK, "utf8").startsWith("pint-web")) rmSync(LOCK, { force: true }); };
}
