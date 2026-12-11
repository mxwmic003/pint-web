import { test, expect, type Page } from "@playwright/test";
import { personOnIPhone } from "./helpers";

// Cape Town on the web (42a, CAPE_TOWN_PLAN.md, the same contract as the app): listed only to testers (A is one, B and
// guests aren't), R prices with the drink's size, "per 500 ml" where prices are compared or ranked, the "You're in Cape
// Town" card from the city's box (worked out here, never sent), and no buying there yet. London stays exactly as it was.

const IN_CAPE_TOWN = { latitude: -33.9249, longitude: 18.4241 };
/** London chosen by hand earlier, so the first-visit guess doesn't pick Cape Town by itself */
const londonChosen = (page: Page) => page.addInitScript(() => {
  if (!sessionStorage.getItem("seeded")) {
    localStorage.setItem("city", "london"); localStorage.setItem("cityPickedByHand", "1"); sessionStorage.setItem("seeded", "1");
  }
});
const cityChoices = (page: Page) => page.getByTestId("city-chip").first().getByRole("combobox", { name: "City" }).locator("option");

test("guests and non-testers see London only; a tester also sees Cape Town", async ({ browser, page }) => {
  await page.goto("#/home");
  await expect(cityChoices(page)).toHaveText(["London"]);

  const b = await personOnIPhone(browser, "B");
  await b.page.goto("#/home");
  await expect(cityChoices(b.page)).toHaveText(["London"]);
  await b.context.close();

  const a = await personOnIPhone(browser, "A");
  await a.page.goto("#/home");
  await expect(cityChoices(a.page)).toHaveText(["London", "Cape Town"]);
  await a.context.close();
});

test("a tester in Cape Town: R prices with the size, per 500 ml under ranked prices, ranked per 500 ml", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  await page.goto("#/prices");
  await page.getByTestId("city-chip").first().getByRole("combobox", { name: "City" }).selectOption("cape-town");
  await page.getByRole("button", { name: "Cheapest" }).tap();
  const rows = page.locator("li").filter({ hasText: "(CPT test)" });
  await expect(rows.first()).toBeVisible();
  await expect(rows.first()).toContainText(/R\d+(\.\d\d)?/);
  await expect(rows.first()).not.toContainText("£");
  const per = page.getByTestId("per-compare");
  await expect(per.first()).toHaveText(/^R\d+(\.\d\d)? per 500 ml$/);
  await expect(page.getByText(/^R\d+(\.\d\d)? · (330|440) ml$/).first()).toBeVisible();
  // Cheapest means cheapest per 500 ml
  const values = (await per.allInnerTexts()).map((t) => Number(t.replace(/^R/, "").replace(/ per 500 ml$/, "")));
  expect(values).toEqual([...values].sort((x, y) => x - y));
  await context.close();
});

test("London is unchanged: £, no size, no per line", async ({ page }) => {
  await page.goto("#/prices");
  await expect(page.locator("li").filter({ hasText: "(test)" }).first()).toContainText("£");
  await expect(page.getByTestId("per-compare")).toHaveCount(0);
  await expect(page.getByText(/ · \d+ ml$/)).toHaveCount(0);
});

test("You're in Cape Town: offered once per trip, from this device's location", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A", { geolocation: IN_CAPE_TOWN, permissions: ["geolocation"] });
  await londonChosen(page);
  await page.goto("#/home");
  const card = page.getByTestId("city-here");
  await expect(card).toContainText("You're in Cape Town. Switch to Cape Town?");
  await card.getByRole("button", { name: "Not now" }).tap();
  await expect(card).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "For you", exact: true })).toBeVisible();
  await expect(card).toHaveCount(0);                                   // not again this trip
  // back in London, then in Cape Town again: a new trip, so it's offered again; Switch changes the city
  await context.setGeolocation({ latitude: 51.5074, longitude: -0.1278 });
  await page.reload();
  await expect(page.getByRole("heading", { name: "For you", exact: true })).toBeVisible();
  await context.setGeolocation(IN_CAPE_TOWN);
  await page.reload();
  await card.getByRole("button", { name: "Switch" }).tap();
  await expect(page.getByTestId("city-chip").first()).toContainText("Cape Town");
  await context.close();
});

test("a guest in Cape Town isn't offered a city they can't see", async ({ browser }) => {
  const context = await browser.newContext({ geolocation: IN_CAPE_TOWN, permissions: ["geolocation"] });
  const page = await context.newPage();
  await londonChosen(page);
  await page.goto("#/home");
  await expect(page.getByRole("heading", { name: "For you", exact: true })).toBeVisible();
  await expect(page.getByTestId("city-here")).toHaveCount(0);
  await context.close();
});

test("Cape Town pubs on Pint Trader: 'Buying isn't open in Cape Town yet', no Buy rows; Report a price asks the size", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  await page.goto("#/prices");
  await page.getByTestId("city-chip").first().getByRole("combobox", { name: "City" }).selectOption("cape-town");
  await page.getByLabel("Search pubs by name").fill("CPT test");
  const onPT = page.getByRole("link", { name: /\(CPT test\)/ });
  await expect(onPT.first()).toBeVisible();
  // the seed's pub on Pint Trader (owned by OWNER): find it by its notice
  for (const link of await onPT.all()) {
    await link.tap();
    if (await page.getByText("Buying isn't open in Cape Town yet").isVisible().catch(() => false)) break;
    await page.goBack();
  }
  await expect(page.getByText("Buying isn't open in Cape Town yet")).toBeVisible();
  await expect(page.getByTestId("buy-drink")).toHaveCount(0);

  await page.getByRole("button", { name: /Report a price/ }).tap();
  const form = page.getByRole("region", { name: "Report a price" });
  const size = form.getByLabel("Size");
  await expect(size.locator("option")).toHaveText(["330 ml", "340 ml", "440 ml", "500 ml", "750 ml"]);
  await expect(size).toHaveValue("500");
  await size.selectOption("440");
  await expect(form.getByLabel(/Price for a 440 ml \(R\)/)).toBeVisible();
  await context.close();
});
