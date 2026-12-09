import { test, expect } from "@playwright/test";

// Design K motion (9 Dec): the departures-board name lands on PINT TRADER left to right; screen readers just get
// "Pint Trader"; with reduced motion the final letters show at once. Visitor only (changes nothing).
const tiles = (page: import("@playwright/test").Page) => page.getByTestId("flap-text").first().locator(".k-tile:not(.k-space)");

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("welcomeDone", "true"); localStorage.setItem("installHintDismissed", "1"); } catch { /* */ } });
});

test("Home: the name cycles through letters, then lands on PINT TRADER; screen readers read Pint Trader", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("#/home");
  await expect(page.getByRole("heading", { level: 1, name: "Pint Trader" })).toBeVisible();
  const flap = page.getByTestId("flap-text").first();
  await expect(flap).toHaveAttribute("data-settled", "false");       // still flipping just after it appears
  await expect(flap).toHaveAttribute("data-settled", "true", { timeout: 4000 });
  await expect(tiles(page)).toHaveText(["P", "I", "N", "T", "T", "R", "A", "D", "E", "R"]);
});

test("reduced motion: the final letters at once, nothing flips", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("#/home");
  const flap = page.getByTestId("flap-text").first();
  await expect(flap).toHaveAttribute("data-settled", "true");
  await expect(tiles(page)).toHaveText(["P", "I", "N", "T", "T", "R", "A", "D", "E", "R"]);
  await expect(page.locator(".k-flapping")).toHaveCount(0);
});

test("Welcome: PINT / TRADER lands the same way", async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.removeItem("welcomeDone"); } catch { /* */ } });
  await page.goto("#/welcome");
  const flap = page.getByTestId("flap-text").first();
  await expect(flap).toHaveAttribute("data-settled", "true", { timeout: 4000 });
  await expect(tiles(page)).toHaveText(["P", "I", "N", "T", "T", "R", "A", "D", "E", "R"]);
});
