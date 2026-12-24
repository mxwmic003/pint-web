import { test, expect } from "@playwright/test";
import { openForYou } from "./helpers";

// Design K motion (9 Dec): the departures-board name lands on PINT TRADER left to right; screen readers just get
// "Pint Trader"; with reduced motion the final letters show at once. Visitor only (changes nothing).
const tiles = (page: import("@playwright/test").Page) => page.getByTestId("flap-text").first().locator(".k-tile:not(.k-space)");

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("welcomeDone", "true"); localStorage.setItem("installHintDismissed", "1"); } catch { /* */ } });
});

test("Welcome: PINT / TRADER lands the same way", async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.removeItem("welcomeDone"); } catch { /* */ } });
  await page.goto("#/welcome");
  const flap = page.getByTestId("flap-text").first();
  await expect(flap).toHaveAttribute("data-settled", "true", { timeout: 4000 });
  await expect(tiles(page)).toHaveText(["P", "I", "N", "T", "T", "R", "A", "D", "E", "R"]);
});

// 9 Dec feedback: the name and the pint replay every 20 s while on screen (paused in a background tab, none with reduced motion)
test("overscroll: html is the gradient's top colour (lager in light mode, stout in dark mode)", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("#/home");
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe("rgb(42, 23, 6)");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe("rgb(62, 52, 42)");
  await page.goto("#/market");
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)).toBe("rgb(10, 9, 7)");
});

// "Lights dim": going to the Market is a view transition (a real crossfade), and the board shows at once
test("Market: the tab crossfades into the board, which shows straight away", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    const d = document as Document & { startViewTransition?: (cb: () => void) => unknown };
    if (!d.startViewTransition) return;
    const real = d.startViewTransition.bind(d);
    (window as unknown as { vtCount: number }).vtCount = 0;
    d.startViewTransition = (cb) => { (window as unknown as { vtCount: number }).vtCount++; return real(cb); };
  });
  await page.goto("#/home");
  const supported = await page.evaluate(() => "startViewTransition" in document);
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Market" }).tap();
  await expect(page.locator("html")).toHaveAttribute("data-look", "board");
  await expect(page.getByTestId("flap-text").first()).toBeVisible();   // the board's MARKET name, never a blank screen
  if (supported) expect(await page.evaluate(() => (window as unknown as { vtCount: number }).vtCount)).toBe(1);
});

// Stout tints (10 Dec, the same as the app): only stand-alone cards are tinted; lists and forms keep the one card colour
test("Stout: Home's Cheapest near you card is ruby; Explore's list cards keep the one card colour", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await openForYou(page);
  const cheapest = page.getByTestId("home-cheapest");
  await expect(cheapest).toContainText(/Cheapest .+ near you/);
  const fill = (el: Element) => getComputedStyle(el).getPropertyValue("--k-glass-card").replace(/\s/g, "");
  expect(await cheapest.evaluate(fill)).toBe("rgba(178,52,64,.2)");
  await page.goto("#/prices");
  const cards = page.locator(".stack > .card");
  await expect(cards.first()).toBeVisible();
  const fills = await cards.evaluateAll((els, f) => els.map((e) => getComputedStyle(e).getPropertyValue("--k-glass-card").replace(/\s/g, "")), null);
  expect(new Set(fills).size).toBe(1);
  expect(fills[0]).not.toBe("rgba(178,52,64,.2)");
});
