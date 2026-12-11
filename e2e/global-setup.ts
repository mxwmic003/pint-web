import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { accounts, ensureDeleteAccount, scraperDir, scriptsDir } from "./env";
import { testPsql } from "./helpers";

// Before every run: wait for the test project to be free (the app's UI tests use the same project and accounts), then
// clear what the test accounts did (pint-scraper's reset, the same one the app's UI tests use) and add the web tests'
// own rows (a Wallet pint, a news story, the bots' prices). TEST project only: both scripts refuse live.
// The pretend pubs are NOT re-seeded here (that would break an app UI test run): the owner tests undo their changes.
// E2E_READ_ONLY=1 skips the lock, the reset and the rows, for visitor-only runs that change nothing.
const LOCK = join(scraperDir, ".test-project.lock");
const STALE_MS = 60 * 60_000; // the app's full UI suite takes about 35 minutes

function sleep(ms: number) { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); }

/** A lock is stale only when it's old AND its owner (the "pid 123" in it, if any) is no longer running: a Mac that
 *  slept for an hour mid-run leaves an old lock whose run is still going (9 Dec, agreed with the app's runner) */
function lockIsStale(): boolean {
  if (Date.now() - statSync(LOCK).mtimeMs <= STALE_MS) return false;
  const pid = Number(/pid[ =](\d+)/.exec(readFileSync(LOCK, "utf8"))?.[1]);
  if (!pid) return true;
  try { process.kill(pid, 0); return false; } catch { return true; }   // signal 0 only checks the process exists
}

/** Take the lock in one step: "wx" creates the file only if it doesn't exist, so two runs can never both get it (10 Dec:
 *  check-then-write let this and the app's ui-tests.sh, which uses noclobber, both start in the same second) */
function takeLock() {
  for (let waited = 0; ; waited += 10_000) {
    try {
      writeFileSync(LOCK, `pint-web e2e, started ${new Date().toISOString()}, pid ${process.pid}\n`, { flag: "wx" });
      return;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
    }
    try {
      if (lockIsStale()) { rmSync(LOCK, { force: true }); continue; }
      if (waited === 0) console.log(`The test project is in use (${readFileSync(LOCK, "utf8").trim()}): waiting…`);
    } catch { continue; }   // the other run let go between the two steps: try again at once
    sleep(10_000);
  }
}

export default async function globalSetup() {
  if (process.env.E2E_READ_ONLY === "1") return;
  takeLock();
  const reset = join(scriptsDir, "supabase/test-project/setup.sh");
  if (!existsSync(reset)) throw new Error(`Can't find ${reset}`);
  execFileSync("zsh", [reset, "reset"], { stdio: "pipe" });
  await ensureDeleteAccount();

  testPsql(["-q", "-X", "-v", "ON_ERROR_STOP=1", "-v", `a_email=${accounts.A.email}`, "-v", `o_email=${accounts.OWNER.email}`,
    "-f", join(dirname(fileURLToPath(import.meta.url)), "seed-web.sql")]);

  // Keep the lock fresh while this run goes (every 5 minutes), so a long run never looks stale
  const keepFresh = setInterval(() => { try { const now = new Date(); utimesSync(LOCK, now, now); } catch { /* gone */ } }, 5 * 60_000);
  keepFresh.unref();

  // Playwright runs this when everything has finished: free the test project
  return () => {
    clearInterval(keepFresh); if (existsSync(LOCK) && readFileSync(LOCK, "utf8").startsWith("pint-web")) rmSync(LOCK, { force: true }); };
}
