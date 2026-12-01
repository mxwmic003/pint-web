import { test, expect } from "@playwright/test";

// Every page as a visitor (not signed in), at iPhone, Android and desktop sizes: it loads, the tab bar is there, nothing
// is wider than the screen, and there are no errors in the browser console.
const PAGES = [
  { path: "#/prices", heading: "Prices" },
  { path: "#/account/pubs/1", heading: "Your pub" },
  { path: "#/market", heading: "Market" },
  { path: "#/market/drink/Guinness", heading: "Guinness" },
  { path: "#/market/news", heading: "Market news" },
  { path: "#/market/portfolio", heading: "Portfolio" },
  { path: "#/map", heading: "Map" },
  { path: "#/wallet", heading: "Wallet" },
  { path: "#/account", heading: "Account" },
];

for (const { path, heading } of PAGES) {
  test(`${heading} (${path}) fits the screen with no errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(e.message));

    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: heading, exact: true })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link")).toHaveCount(5);
    await page.waitForTimeout(1500); // let charts, maps and lists draw
    const tooWide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(tooWide, "page is wider than the screen").toBeLessThanOrEqual(0);
    // Cloudflare's own check logs harmless messages on localhost; anything else is ours
    expect(errors.filter((e) => !/challenges\.cloudflare\.com|turnstile|Private Access Token/i.test(e))).toEqual([]);
  });
}

test("the tab bar matches the app: Prices, Market, Map, Wallet, Account", async ({ page }) => {
  await page.goto("#/market");
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link")).toHaveText(["Prices", "Market", "Map", "Wallet", "Account"]);
});

test("Account always has the Add to Home Screen steps", async ({ page }) => {
  await page.goto("#/account");
  const card = page.locator("section", { has: page.getByRole("heading", { name: "Add to Home Screen" }) });
  await expect(card).toBeVisible();
  await card.getByText("On iPhone or iPad").click();
  await expect(card.getByTestId("iphone-steps")).toContainText("Add to Home Screen");
});
