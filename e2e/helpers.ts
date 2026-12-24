import { execFileSync } from "node:child_process";
import { expect, type Browser, type BrowserContext, type Page, devices } from "@playwright/test";
import { accounts, dbPassword, testRef } from "./env";

export type Who = keyof typeof accounts;
export const authFile = (who: Who) => `e2e/.auth/${who}.json`;

/** Sign in through the Account tab, like a person would */
export async function signIn(page: Page, who: Who) {
  await page.goto("#/account");
  await page.getByLabel("Email").fill(accounts[who].email);
  await page.getByLabel(/^Password/).fill(accounts[who].password);
  const button = page.getByRole("button", { name: "Sign in", exact: true });
  await expect(button).toBeEnabled();
  await button.tap(); // a tap, like on an iPhone (WebKit's phone mode sometimes refuses a mouse click on this button)
  // Signing in lands on Home (9 Dec), which is the map with the new navigation (23 Dec)
  await expect(page).toHaveURL(/#\/map$/);
  await expect(page.getByTestId("nav-pint")).toBeVisible();
}

/** A second person on their own iPhone (for tests with A and B together) */
export async function personOnIPhone(browser: Browser, who: Who, extra: Parameters<Browser["newContext"]>[0] = {}): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ ...devices["iPhone 15"], storageState: authFile(who), ...extra });
  return { context, page: await context.newPage() };
}

/** Run psql on the TEST project. If the connection itself fails (a short network drop, e.g. while the Mac idles), wait
 *  and try again, up to 3 times; the SQL never ran in that case, so trying again is safe. SQL errors fail at once. */
export function testPsql(args: string[], input?: string): string {
  const pooler = process.env.TEST_SUPABASE_POOLER_HOST ?? "aws-1-eu-west-1.pooler.supabase.com";
  const all = [`host=${pooler} port=5432 user=postgres.${testRef} dbname=postgres sslmode=require`, ...args];
  for (let attempt = 1; ; attempt++) {
    try {
      return execFileSync(process.env.PSQL ?? "/opt/homebrew/opt/libpq/bin/psql", all, {
        input, stdio: ["pipe", "pipe", "pipe"], env: { ...process.env, PGPASSWORD: dbPassword(), PGCONNECT_TIMEOUT: "20" },
      }).toString().trim();
    } catch (e) {
      const err = String((e as { stderr?: Buffer }).stderr ?? e);
      if (attempt >= 3 || !/could not connect|timeout expired|Connection refused|could not translate host|server closed the connection unexpectedly before|no connection to the server/i.test(err)) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5000 * attempt);
    }
  }
}

/** One value from the TEST project's database (to check what the page must never show). Test project only. */
export function testValue(sql: string, vars: Record<string, string> = {}): string {
  const args = ["-At", "-X", "-v", "ON_ERROR_STOP=1"];
  for (const [k, v] of Object.entries(vars)) args.push("-v", `${k}=${v}`);
  return testPsql(args, sql);
}

export { accounts };

/** Flip an on/off switch by tapping its label, like a person (the real checkbox is hidden behind the drawn switch) */
export async function flip(scope: Page | import("@playwright/test").Locator, name: string | RegExp) {
  await scope.locator("label.toggle", { hasText: name }).click();
}

/** The map has drawn everything and stopped moving (MapPage marks its box data-map-idle) */
export async function mapIdle(page: Page) {
  await expect(page.locator('[data-map-idle="false"]')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator('[data-map-idle="true"]')).toHaveCount(1, { timeout: 15_000 });
}

/** Home's cards now live in "For you" over the map (new navigation, 23 Dec): open the map and that panel */
export async function openForYou(page: Page) {
  if (!/#\/map$/.test(page.url())) await page.goto("#/map");
  const toggle = page.getByTestId("nav-foryou-toggle");
  if ((await toggle.getAttribute("aria-expanded")) !== "true") await toggle.click();
  const panel = page.getByTestId("nav-foryou");
  await expect(panel).toBeVisible();
  return panel;
}

/** In For you: tap "Find the pub I'm at", unless the map has already found you (it asks for the location itself) */
export async function findMe(page: Page) {
  const find = page.getByRole("button", { name: "📍 Find the pub I'm at" });
  await expect(find.or(page.getByTestId("home-near-pub"))).toBeVisible({ timeout: 15_000 });
  if (await find.isVisible()) await find.click();
}
