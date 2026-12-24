import { test, expect, devices } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { authFile, openForYou } from "./helpers";
import { contrastFails, describeFails } from "./contrast";

// Design batch 1, item 2 (Enzula Design Standard §3): one drawn icon set instead of emoji. The centre 🍺 is Design K's
// filling-pint glass; ⚽ 🍻 🏅 👑 and the pub features are line icons whose stroke follows the label's weight.
const SHOTS = "design/screenshots/2-icons";
const GONE = /[⚽🍻🏅👑🌳🪑🏙️🌊🚬🔥🍽️🥩🍸💧🐾♿🚻🎱🎯❓🎤🎵🎲🕐🌙📅📶🤫🪵🏛️☀️]/u;
const visibleText = (page: import("@playwright/test").Page) => page.evaluate(() => document.body.innerText);

for (const scheme of ["light", "dark"] as const) {
  test(`drawn icons in the nav, filters, pub page and Me (${scheme})`, async ({ browser }) => {
    mkdirSync(SHOTS, { recursive: true });
    const context = await browser.newContext({ ...devices["iPhone 15"], colorScheme: scheme, storageState: authFile("A") });
    await context.addInitScript(() => { localStorage.setItem("welcomeDone", "true"); localStorage.setItem("installHintDismissed", "1"); });
    const page = await context.newPage();

    await page.goto("#/map");
    const pint = page.getByTestId("nav-pint");
    await expect(pint.locator("svg.k-glass")).toBeVisible();                        // the K glass, not 🍺
    expect(await pint.innerText()).not.toContain("🍺");
    await page.getByRole("navigation", { name: "Main" }).screenshot({ path: `${SHOTS}/after-nav-${scheme}.png` });

    await page.goto("#/prices");
    await expect(page.locator(".explore-chip svg[data-icon='cheers']")).toBeVisible();
    await page.getByRole("button", { name: /Filters/ }).click();
    const sheet = page.getByRole("dialog", { name: "Filters" });
    await expect(sheet.locator("svg.icon").first()).toBeVisible();
    expect(await sheet.innerText()).not.toMatch(GONE);
    await sheet.screenshot({ path: `${SHOTS}/after-filters-${scheme}.png` });
    expect(describeFails(await contrastFails(page)), "contrast: filters").toBe("");
    await page.keyboard.press("Escape");

    await page.goto("#/account");
    await expect(page.locator(".me-card svg[data-icon='medal']").first()).toBeVisible();
    expect(await visibleText(page)).not.toMatch(/[🍻🏅]/u);
    await page.screenshot({ path: `${SHOTS}/after-me-${scheme}.png`, fullPage: true });
    expect(describeFails(await contrastFails(page)), "contrast: Me").toBe("");

    await openForYou(page);
    // the List | Map switch: drawn icons, no emoji
    const sw = page.getByRole("group", { name: "Show the pubs as" });
    await expect(sw.locator("svg[data-icon='list']")).toBeVisible();
    await expect(sw.locator("svg[data-icon='map']")).toBeVisible();
    expect(await sw.innerText()).not.toMatch(/[☰🗺]/u);
    await context.close();
  });
}

test("the icon's stroke follows the label: bolder beside bold text", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("welcomeDone", "true"));
  await page.goto("#/prices");
  await page.getByRole("button", { name: /Filters/ }).click();
  const chip = page.getByRole("dialog", { name: "Filters" }).locator(".fchip").first();
  const before = await chip.locator("svg.icon").evaluate((s) => getComputedStyle(s).strokeWidth);
  await chip.click();
  await expect(chip).toHaveAttribute("aria-pressed", "true");
  const after = await chip.locator("svg.icon").evaluate((s) => getComputedStyle(s).strokeWidth);
  expect([before, after]).toEqual(["2px", "2.5px"]);
});
