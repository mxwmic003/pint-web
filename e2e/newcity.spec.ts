import { test, expect, type Page } from "@playwright/test";
import { personOnIPhone, openForYou } from "./helpers";

// "New in Cape Town" (PARITY gap 11, Michael 13 Dec; the app's banner): on Home and Explore's list outside London while
// the city hasn't enough priced pubs for its stats (pint_stats(p_city).unlocked false; TEST's Cape Town has 4 of 20).
// Tapping it opens Report a price: a pub picker, unpriced pubs first, then that pub's report form. Never in London.
const chooseCity = (page: Page, id: string) => page.getByTestId("city-chip").first().getByRole("combobox", { name: "City" }).selectOption(id);
const TEXT = "New in Cape Town: prices are still coming in.Report one and earn double points.";

test("the banner on Explore and Home in Cape Town, never in London", async ({ page }) => {
  await page.goto("#/prices");
  await expect(page.getByLabel("Search pubs by name")).toBeVisible();
  await expect(page.getByTestId("new-city-banner")).toHaveCount(0);           // London
  await chooseCity(page, "cape-town");
  await expect(page.getByTestId("new-city-banner")).toHaveText(new RegExp(`^${TEXT.replace(/[.:]/g, "\\$&")}`));
  await openForYou(page);
  await expect(page.getByTestId("new-city-banner")).toBeVisible();
  await page.goto("#/prices");                                          // the city chip is on the list
  await chooseCity(page, "london");
  await expect(page.getByTestId("new-city-banner")).toHaveCount(0);
  await openForYou(page);
  await expect(page.getByTestId("nav-foryou").getByTestId("new-city-banner")).toHaveCount(0);
});

test("banner › Report a price: unpriced pubs first with be the first (×2 points), then the pub's report form", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  await page.goto("#/prices");
  await chooseCity(page, "cape-town");
  await page.getByTestId("new-city-banner").tap();
  await expect(page.getByRole("heading", { level: 1, name: "Report a price" })).toBeVisible();
  await expect(page.getByRole("searchbox", { name: "Find a pub" })).toHaveAttribute("placeholder", "Find a pub");
  const rows = page.getByTestId("report-picker").getByRole("link");
  await expect(rows.first()).toContainText("Long Street Bar CPT (test)");     // the only unpriced pub in the seed
  await expect(rows.first().getByTestId("no-price-yet")).toHaveText("No price yet: be the first (×2 points)");
  await expect(rows.nth(1).getByTestId("no-price-yet")).toHaveCount(0);       // priced pubs after it
  await expect(rows.nth(1)).toContainText(/R\d+/);

  // Search finds a priced pub too
  await page.getByRole("searchbox", { name: "Find a pub" }).fill("Kloof");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("Kloof Tavern CPT (test)");
  await page.getByRole("searchbox", { name: "Find a pub" }).fill("");

  await rows.first().tap();
  await expect(page.getByRole("heading", { level: 1, name: "Long Street Bar CPT (test)" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Report a price" })).toBeVisible();
  await context.close();
});
