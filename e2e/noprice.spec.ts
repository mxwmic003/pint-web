import { test, expect, type Page } from "@playwright/test";
import { personOnIPhone } from "./helpers";

// PARITY gap 12 (Michael, 13 Dec: never a blank price): wherever an unpriced pub shows it says "No price yet: be the first
// (×2 points)", the same words as the app. Long Street Bar has no prices in the seed (seed-cape-town.sql); Cape Town
// is open to everyone on TEST (44a).
const NO_PRICE = "No price yet: be the first (×2 points)";
const BAR = "Long Street Bar CPT (test)";
const AT_BAR = { latitude: -33.9235, longitude: 18.416 };
const chooseCapeTown = (page: Page) => page.getByTestId("city-chip").first().getByRole("combobox", { name: "City" }).selectOption("cape-town");

test("an unpriced pub: the list row, the map card and its page all say be the first (×2 points)", async ({ page, context }) => {
  await page.goto("#/prices");
  await chooseCapeTown(page);
  await page.getByLabel("Search pubs by name").fill("Long Street");
  const row = page.getByRole("link", { name: new RegExp(`^${BAR.replace(/[()]/g, "\\$&")}`) });
  await expect(row.getByTestId("no-price-yet")).toHaveText(NO_PRICE);
  await expect(row).toHaveAttribute("aria-label", `${BAR}, ${NO_PRICE}`);

  // The pub page: "No price yet", then "Be the first (×2 points). Been to …? Add what you paid."; a visitor is asked to sign in
  await row.click();
  const empty = page.getByTestId("no-price-yet");
  await expect(empty.getByRole("heading", { name: "No price yet" })).toBeVisible();
  await expect(empty).toContainText(`Be the first (×2 points). Been to ${BAR}? Add what you paid.`);
  await expect(empty.getByRole("link", { name: "Sign in" })).toBeVisible();
  await expect(page.getByText("No prices yet")).toHaveCount(0);

  // The map's pub card
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(AT_BAR);
  await page.goto("#/map");
  const map = page.getByRole("region", { name: "Map of Cape Town pubs" });
  await expect(map.locator(".map-bubble, .map-pint").first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Find me" }).click();
  await map.locator(`.map-pint[aria-label^="${BAR}"]`).click();
  const card = page.getByRole("dialog", { name: BAR });
  await expect(card.getByTestId("no-price-yet")).toHaveText(NO_PRICE);
  await expect(card).not.toContainText("Bounty ×2");   // said once, not twice
});

test("signed in, the empty state's Report a price opens the form, and there's only one Report button", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  await page.goto("#/prices");
  await chooseCapeTown(page);
  await page.getByLabel("Search pubs by name").fill("Long Street");
  await page.getByRole("link", { name: new RegExp(`^${BAR.replace(/[()]/g, "\\$&")}`) }).click();
  const empty = page.getByTestId("no-price-yet");
  await expect(empty).toBeVisible();
  await expect(page.getByRole("button", { name: "＋ Report a price" })).toHaveCount(1);
  // ×2 is said once, in the "No price yet" box: no 30-day Bounty banner and no BOUNTY ×2 badge here (Michael, 13 Dec)
  await expect(page.getByTestId("bounty")).toHaveCount(0);
  await expect(page.locator(".k-bounty-badge")).toHaveCount(0);
  await expect(page.getByText("×2")).toHaveCount(1);
  await empty.getByRole("button", { name: "＋ Report a price" }).click();
  await expect(page.getByRole("region", { name: "Report a price" })).toBeVisible();
  await context.close();
});

test("a priced pub's row has no be-the-first line", async ({ page }) => {
  await page.goto("#/prices");
  await page.getByLabel("Search pubs by name").fill("Lamplighter");
  await expect(page.getByRole("link", { name: /^The Lamplighter \(test\)/ })).toBeVisible();
  await expect(page.getByTestId("no-price-yet")).toHaveCount(0);
});
