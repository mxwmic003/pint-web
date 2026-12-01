import { test, expect } from "@playwright/test";

// Market search (the app's rule): name, brewery or alias, ignoring case and accents, combined with the type filter.
// A visitor test: it changes nothing.
test("search the practice market by drink, brewery or alias, with the type filter", async ({ page }) => {
  await page.goto("#/market");
  const list = page.locator("section", { has: page.getByRole("heading", { name: "Practice market" }) });
  await expect(list.getByRole("link", { name: /Camden Hells/ })).toBeVisible();
  const search = page.getByRole("searchbox", { name: "Search drinks or breweries" });

  await search.fill("GUIN");
  await expect(list.getByRole("link", { name: /Guinness/ })).toBeVisible();
  await expect(list.getByRole("link", { name: /Camden Hells/ })).toHaveCount(0);

  await search.fill("fuller's"); // London Pride's brewery
  await expect(list.getByRole("link", { name: /London Pride/ })).toBeVisible();
  await expect(list.getByRole("link")).toHaveCount(1);

  await search.fill("camden town hells lager"); // an alias
  await expect(list.getByRole("link", { name: /Camden Hells/ })).toBeVisible();

  await search.fill("xyz");
  await expect(list.getByRole("status")).toHaveText('No drinks match "xyz".');

  // with a type chosen, both must match, and the type's index card hides while searching
  await page.getByRole("group", { name: "Drink type" }).getByRole("button", { name: "Stout" }).click();
  await search.fill("hells");
  await expect(list.getByRole("status")).toHaveText('No stout matches "hells". Try All.');
  await search.fill("");
  await expect(list.getByRole("link", { name: /Guinness/ })).toBeVisible();
  await page.getByRole("group", { name: "Drink type" }).getByRole("button", { name: "All" }).click();
});
