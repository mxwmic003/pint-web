import { test, expect } from "@playwright/test";

// Session 8: the Map as a visitor on the TEST project: tiles draw, pubs show as bubbles or dots, tapping one opens its
// card and then its page, and the OpenStreetMap credit is there.
test("the map draws the pubs and opens a pub", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("#/map");
  const map = page.getByRole("region", { name: "Map of London pubs" });
  await expect(map.locator("canvas")).toBeVisible();
  await expect(map.locator(".map-bubble, .map-dot, .map-pin").first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".maplibregl-ctrl-attrib")).toContainText(/OpenStreetMap/);

  // Tap bubbles until a single pub shows, then open it
  for (let i = 0; i < 4 && (await map.locator(".map-dot, .map-pin").count()) === 0; i++) {
    await map.locator(".map-bubble").first().click();
    await page.waitForTimeout(1200);
  }
  await map.locator(".map-dot, .map-pin").first().click();
  const card = page.locator(".map-card");
  await expect(card).toBeVisible();
  await card.getByRole("link", { name: "Open pub page" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /\(test\)$/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test("filters on the map: Beer garden leaves only matching pubs", async ({ page }) => {
  await page.goto("#/map");
  const map = page.getByRole("region", { name: "Map of London pubs" });
  await expect(map.locator(".map-bubble, .map-dot, .map-pin").first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Filters" }).click();
  await page.getByRole("dialog", { name: "Filters" }).getByRole("button", { name: /Beer garden/ }).click();
  await page.getByRole("dialog", { name: "Filters" }).getByRole("button", { name: /^Show \d+ pubs?$/ }).click();
  await expect(map.locator(".map-dot, .map-pin")).toHaveCount(1, { timeout: 15_000 });
  await expect(map.locator(".map-dot, .map-pin")).toHaveAttribute("aria-label", /The Lamplighter \(test\)/);
});
