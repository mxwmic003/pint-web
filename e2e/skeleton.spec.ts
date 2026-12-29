import { test, expect, devices } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { authFile } from "./helpers";
import { contrastFails, describeFails } from "./contrast";

// Design batch 1, item 1 (Enzula Design Standard §5.1 #5): while a list or card loads, grey skeletons in its final
// layout, then the content fades in; the pour is no longer used inside pages. Visitor and A (reads only).
const SHOTS = "design/screenshots/1-skeletons";
const slow = (ms: number) => async (route: import("@playwright/test").Route) => { await new Promise((r) => setTimeout(r, ms)); await route.continue(); };

for (const scheme of ["light", "dark"] as const) {
  test(`Explore's list: a skeleton in the list's layout, then the pubs (${scheme})`, async ({ browser }) => {
    mkdirSync(SHOTS, { recursive: true });
    const context = await browser.newContext({ ...devices["iPhone 15"], colorScheme: scheme });
    await context.addInitScript(() => { localStorage.setItem("welcomeDone", "true"); localStorage.setItem("installHintDismissed", "1"); });
    const page = await context.newPage();
    await page.route(/\/rest\/v1\/pubs\?/, slow(2500));
    await page.goto("#/prices");
    const skel = page.getByTestId("skeleton").first();
    await expect(skel).toBeVisible();
    await expect(skel).toHaveAttribute("role", "status");
    await expect(skel).toHaveAttribute("aria-busy", "true");
    await expect(skel.locator(".visually-hidden")).toHaveText("Loading pubs…");
    await expect(page.locator(".k-pour")).toHaveCount(0);                           // no pour inside the page
    await page.screenshot({ path: `${SHOTS}/after-explore-loading-${scheme}.png` });
    expect(describeFails(await contrastFails(page)), "contrast while loading").toBe("");
    await expect(page.getByTestId("skeleton")).toHaveCount(0, { timeout: 15_000 });
    await expect(page.locator("ul.rows.content-in li").first()).toBeVisible();      // the list fades in
    await page.screenshot({ path: `${SHOTS}/after-explore-loaded-${scheme}.png` });
    await context.close();
  });
}

test("the pub page, the Market and Price Scout load with skeletons, never the pour", async ({ browser }) => {
  const context = await browser.newContext({ ...devices["iPhone 15"], storageState: authFile("A") });
  await context.addInitScript(() => { localStorage.setItem("welcomeDone", "true"); localStorage.setItem("installHintDismissed", "1"); });
  const page = await context.newPage();
  await page.route(/\/rest\/v1\/(rpc\/(sim_market|my_rewards)|pubs\?)/, slow(2000));
  for (const [path, name] of [["#/prices/pub/1", "pub"], ["#/market", "market"], ["#/account/price-scout", "price-scout"]] as const) {
    await page.goto(path);
    await expect(page.locator(".k-pour")).toHaveCount(0);
    const skel = page.getByTestId("skeleton").first();
    if (await skel.isVisible()) await page.screenshot({ path: `${SHOTS}/after-${name}-loading-light.png` });
    await expect(page.getByTestId("skeleton")).toHaveCount(0, { timeout: 15_000 });
  }
  await context.close();
});

test("Reduce Motion: the skeleton doesn't breathe, the content only crossfades", async ({ browser }) => {
  const context = await browser.newContext({ ...devices["iPhone 15"], reducedMotion: "reduce" });
  await context.addInitScript(() => { localStorage.setItem("welcomeDone", "true"); });
  const page = await context.newPage();
  await page.route(/\/rest\/v1\/pubs\?/, slow(2000));
  await page.goto("#/prices");
  const bone = page.getByTestId("skeleton").locator(".bone").first();
  await expect(bone).toBeVisible();
  expect(await bone.evaluate((b) => getComputedStyle(b).animationName)).toBe("none");
  await expect(page.locator("ul.rows.content-in").first()).toBeVisible({ timeout: 15_000 });
  expect(await page.locator("ul.rows.content-in").first().evaluate((u) => getComputedStyle(u).animationDuration)).toBe("0.15s");
  await context.close();
});
