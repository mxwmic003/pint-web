import { test, expect } from "@playwright/test";
import { flip } from "./helpers";

// Session 7: the Prices list, search and the filter sheet, as a visitor, on the TEST project's pretend pubs near
// Trafalgar Square (pint-scraper's supabase/test-project/seed.sql).
test("Prices: the Pint Index card and the pubs around the centre", async ({ page }) => {
  await page.goto("#/prices");
  await expect(page.getByText(/^PINT INDEX · LONDON$/)).toBeVisible();
  await expect(page.getByText(/Average featured pint across \d+ pubs/)).toBeVisible();
  for (const name of ["The Lamplighter (test)", "The Copper Kettle (test)", "The Brass Compass (test)"]) {
    await expect(page.getByRole("link", { name: new RegExp(`^${name.replace(/[()]/g, "\\$&")}`) })).toBeVisible();
  }
});

test("Prices: Cheapest sorts the featured pints from cheapest up", async ({ page }) => {
  await page.goto("#/prices");
  await expect(page.locator("ul.rows li .number").first()).toBeVisible();   // real rows (the skeleton has the same list shape)
  await page.getByRole("group", { name: "Sort by" }).getByRole("button", { name: "Cheapest" }).click();
  const prices = (await page.locator("ul.rows li .number").allInnerTexts()).map((t) => Number(t.replace(/[^0-9.]/g, "")));
  expect(prices.length).toBeGreaterThan(3);
  expect(prices).toEqual([...prices].sort((a, b) => a - b));
  await page.getByRole("group", { name: "Sort by" }).getByRole("button", { name: "Best Nearby" }).click();
  await expect(page.getByText('Tap "Near me" to see the best value within a mile.')).toBeVisible();
});

test("Prices: search finds a pub anywhere in the city", async ({ page }) => {
  await page.goto("#/prices");
  await page.getByLabel("Search pubs by name").fill("Clapham");
  await expect(page.getByRole("link", { name: /^The Clapham Swan \(test\)/ })).toBeVisible();
  await page.getByLabel("Search pubs by name").fill("zzzz");
  await expect(page.getByText('No pubs called "zzzz" in London.')).toBeVisible();
});

test("Prices: the filter sheet (Beer garden, include unconfirmed, Open now, clear)", async ({ page }) => {
  await page.goto("#/prices");
  await expect(page.locator("ul.rows li .number").first()).toBeVisible();   // real rows (the skeleton has the same list shape)
  await page.getByRole("button", { name: "Filters" }).click();
  const sheet = page.getByRole("dialog", { name: "Filters" });
  await sheet.getByRole("button", { name: /Beer garden/ }).click();
  await expect(sheet.getByRole("button", { name: "Show 1 pub" })).toBeVisible();
  await sheet.getByRole("button", { name: "Show 1 pub" }).click();

  await expect(page.locator("ul.rows li")).toHaveCount(1);
  await expect(page.locator("ul.rows li")).toContainText("The Lamplighter (test)");
  await expect(page.locator("ul.rows li")).toContainText("Unconfirmed match"); // from OpenStreetMap only
  await expect(page.getByRole("button", { name: "Remove Beer garden filter" })).toBeVisible();

  await page.getByRole("button", { name: "Filters (1)" }).click();
  await flip(sheet, "Include unconfirmed");
  await sheet.getByRole("button", { name: /Show 0 pubs/ }).click();
  await expect(page.getByRole("heading", { name: "No pubs match these filters" })).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();

  await page.getByRole("button", { name: "Filters" }).click();
  await flip(sheet, "Include unconfirmed");
  await sheet.getByRole("button", { name: /Open now/ }).click();
  await expect(sheet.getByRole("button", { name: "Show 1 pub" })).toBeVisible(); // only The Lamplighter has hours
  await sheet.getByRole("button", { name: "Clear" }).click();
  await expect(sheet.getByRole("button", { name: "Done" })).toBeVisible();
});
