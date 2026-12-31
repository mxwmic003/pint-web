import { test, expect, devices } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { authFile } from "./helpers";
import { contrastFails, describeFails } from "./contrast";

// Design batch 1, item 8 (Enzula Design Standard §5.1 #12): balances, points and counts roll like an odometer when
// they change. Price Scout points are used here: the real answer comes back, then the same answer +15 points (faked,
// nothing changes on TEST). The page's text is always the number once; Reduce Motion shows the new number at once.
const SHOTS = "design/screenshots/8-odometer";

async function scout(browser: import("@playwright/test").Browser, opts: Parameters<import("@playwright/test").Browser["newContext"]>[0] = {}) {
  const context = await browser.newContext({ ...devices["iPhone 15"], storageState: authFile("A"), ...opts });
  await context.addInitScript(() => { localStorage.setItem("welcomeDone", "true"); localStorage.setItem("installHintDismissed", "1"); });
  const page = await context.newPage();
  let calls = 0;
  let first = 0;
  await page.route("**/rest/v1/rpc/my_rewards*", async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    const row = Array.isArray(body) ? body[0] : body;
    if (calls++ === 0) first = row.points; else row.points = first + 15;
    await route.fulfill({ response: res, json: body });
  });
  await page.goto("#/account/price-scout");
  const points = page.getByTestId("scout-points");
  await expect(points).toHaveText(/^\d+$/);
  const before = Number(await points.textContent());
  // leave and come back (hash links, the app stays loaded): the cached points show at once, then the page's own
  // fetch brings the new number, so the same Odometer rolls from one to the other
  // (wait for Me to show: pages load on demand, and a navigation away that hasn't finished loading never leaves)
  const more = async () => { await page.goto("#/account"); await expect(points).toHaveCount(0); await page.goto("#/account/price-scout"); };
  return { context, page, points, before, more };
}

for (const scheme of ["light", "dark"] as const) {
  test(`points roll to the new number (${scheme})`, async ({ browser }) => {
    mkdirSync(SHOTS, { recursive: true });
    const { context, page, points, before, more } = await scout(browser, { colorScheme: scheme });
    const hero = page.locator(".hero").first();
    await hero.screenshot({ path: `${SHOTS}/after-before-${scheme}.png` });
    await more();
    // while it changes, the rolling digits lie over the number and turn with the expressive spring
    const odo = page.locator(".hero .odo").first();
    await expect(odo).toHaveAttribute("data-rolling", "1", { timeout: 10_000 });
    expect(await odo.locator(".odo-col").last().evaluate((e) => getComputedStyle(e, "::before").transitionDuration)).toBe("0.45s");
    await page.waitForTimeout(150);
    await hero.screenshot({ path: `${SHOTS}/after-rolling-${scheme}.png` });
    // then plain text again: the number once
    await expect(odo).not.toHaveAttribute("data-rolling", "1");
    await expect(points).toHaveText(String(before + 15));
    expect(await odo.innerText()).toBe(String(before + 15));
    await hero.screenshot({ path: `${SHOTS}/after-done-${scheme}.png` });
    expect(describeFails(await contrastFails(page)), "contrast").toBe("");
    await context.close();
  });
}

test("Reduce Motion: the new number at once", async ({ browser }) => {
  const { context, page, points, before, more } = await scout(browser, { reducedMotion: "reduce" });
  await more();
  await expect(points).toHaveText(String(before + 15));
  await expect(page.locator(".odo-roll")).toHaveCount(0);   // never the rolling picture
  await context.close();
});

test("the Wallet summary still reads as one sentence", async ({ browser }) => {
  const context = await browser.newContext({ ...devices["iPhone 15"], storageState: authFile("A") });
  const page = await context.newPage();
  await page.goto("#/wallet");
  const summary = page.getByTestId("wallet-summary");
  await expect(page.getByRole("heading", { name: "No pints yet" }).or(summary)).toBeVisible();
  if (await summary.count()) expect(await summary.innerText()).toMatch(/^\d+ pints? held · worth £\d+\.\d\d/);
  await context.close();
});
