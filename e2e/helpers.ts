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
  await expect(page.getByRole("heading", { name: "Signed in as" })).toBeVisible();
}

/** A second person on their own iPhone (for tests with A and B together) */
export async function personOnIPhone(browser: Browser, who: Who, extra: Parameters<Browser["newContext"]>[0] = {}): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ ...devices["iPhone 15"], storageState: authFile(who), ...extra });
  return { context, page: await context.newPage() };
}

/** One value from the TEST project's database (to check what the page must never show). Test project only. */
export function testValue(sql: string, vars: Record<string, string> = {}): string {
  const pooler = process.env.TEST_SUPABASE_POOLER_HOST ?? "aws-1-eu-west-1.pooler.supabase.com";
  const args = [`host=${pooler} port=5432 user=postgres.${testRef} dbname=postgres sslmode=require`, "-At", "-X", "-v", "ON_ERROR_STOP=1"];
  for (const [k, v] of Object.entries(vars)) args.push("-v", `${k}=${v}`);
  return execFileSync(process.env.PSQL ?? "/opt/homebrew/opt/libpq/bin/psql", args, {
    input: sql, env: { ...process.env, PGPASSWORD: dbPassword() },
  }).toString().trim();
}

export { accounts };

/** Flip an on/off switch by tapping its label, like a person (the real checkbox is hidden behind the drawn switch) */
export async function flip(scope: Page | import("@playwright/test").Locator, name: string | RegExp) {
  await scope.locator("label.toggle", { hasText: name }).click();
}
