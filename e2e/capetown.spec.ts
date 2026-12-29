import { test, expect, devices, type Page } from "@playwright/test";
import { mapIdle, personOnIPhone, openForYou, testValue } from "./helpers";

// Cape Town on the web (42a, CAPE_TOWN_PLAN.md, the same contract as the app): open to everyone since 44a (13 Dec,
// practice only; before that only testers saw it), R prices with the drink's size, "per 500 ml" where prices are compared or ranked, the "You're in Cape
// Town" card from the city's box (worked out here, never sent), and no buying there yet. London stays exactly as it was.

const IN_CAPE_TOWN = { latitude: -33.9249, longitude: 18.4241 };
/** London chosen by hand earlier, so the first-visit guess doesn't pick Cape Town by itself */
const londonChosen = (page: Page) => page.addInitScript(() => {
  if (!sessionStorage.getItem("seeded")) {
    localStorage.setItem("city", "london"); localStorage.setItem("cityPickedByHand", "1"); sessionStorage.setItem("seeded", "1");
  }
});
const cityChoices = (page: Page) => page.getByTestId("city-chip").first().getByRole("combobox", { name: "City" }).locator("option");

// 44a (Michael, 13 Dec): Cape Town is public, so guests and every account see it, not just the tester list
test("guests, non-testers and testers all see London and Cape Town", async ({ browser, page }) => {
  await page.goto("#/prices");
  await expect(cityChoices(page)).toHaveText(["London", "Cape Town"]);

  const b = await personOnIPhone(browser, "B");
  await b.page.goto("#/prices");
  await expect(cityChoices(b.page)).toHaveText(["London", "Cape Town"]);
  await b.context.close();

  const a = await personOnIPhone(browser, "A");
  await a.page.goto("#/prices");
  await expect(cityChoices(a.page)).toHaveText(["London", "Cape Town"]);
  await a.context.close();
});

test("a tester in Cape Town: R prices with the size, per 500 ml under ranked prices, ranked per 500 ml", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  await page.goto("#/prices");
  await page.getByTestId("city-chip").first().getByRole("combobox", { name: "City" }).selectOption("cape-town");
  await page.getByRole("button", { name: "Cheapest" }).tap();
  const rows = page.locator("li").filter({ hasText: "CPT (test)" });
  await expect(rows.first()).toBeVisible();
  await expect(rows.first()).toContainText(/R\d+(\.\d\d)?/);
  await expect(rows.first()).not.toContainText("£");
  await expect(rows.first()).toContainText(/R\d+(\.\d\d)? · \d+ ml/);   // the size with the price
  // a per-500 ml line only when the size isn't already 500 ml (11 Dec); Cheapest means cheapest per 500 ml
  const perRow: number[] = [];
  for (const row of await rows.all()) {
    const text = await row.innerText();
    const sized = text.match(/R(\d+(?:\.\d\d)?) · (\d+) ml/);       // no size shown = the city's 500 ml
    const [price, ml] = sized ? [sized[1], sized[2]] : [text.match(/R(\d+(?:\.\d\d)?)/)![1], "500"];
    if (ml === "500") await expect(row.getByTestId("per-compare")).toHaveCount(0);
    else await expect(row.getByTestId("per-compare")).toHaveText(/^R\d+(\.\d\d)? per 500 ml$/);
    perRow.push((Number(price) * 500) / Number(ml));
  }
  expect(perRow).toEqual([...perRow].sort((x, y) => x - y));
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
  await openForYou(page);
  const card = page.getByTestId("city-here");
  await expect(card).toContainText("You're in Cape Town. Switch to Cape Town?");
  await card.getByRole("button", { name: "Not now" }).tap();
  await expect(card).toHaveCount(0);
  await page.reload();
  await openForYou(page);
  await expect(card).toHaveCount(0);                                   // not again this trip
  // back in London, then in Cape Town again: a new trip, so it's offered again; Switch changes the city
  await context.setGeolocation({ latitude: 51.5074, longitude: -0.1278 });
  await page.reload();
  await openForYou(page);                                              // the card that notices you've left Cape Town
  // seen outside Cape Town's box: the trip is over (kept only in this browser)
  await expect.poll(() => page.evaluate(() => localStorage.getItem("cityTripAnswered"))).toBeNull();
  await context.setGeolocation(IN_CAPE_TOWN);
  await page.reload();
  await openForYou(page);
  await card.getByRole("button", { name: "Switch" }).tap();
  await page.goto("#/prices");
  await expect(page.getByTestId("city-chip").first()).toContainText("Cape Town");
  await context.close();
});

test("a guest in Cape Town is offered Cape Town too (44a: it's public), and still can't buy there", async ({ browser }) => {
  const context = await browser.newContext({ geolocation: IN_CAPE_TOWN, permissions: ["geolocation"] });
  const page = await context.newPage();
  await londonChosen(page);
  await openForYou(page);
  const card = page.getByTestId("city-here");
  await expect(card).toContainText("You're in Cape Town. Switch to Cape Town?");
  await card.getByRole("button", { name: "Switch" }).click();
  await page.goto("#/prices");
  await expect(page.getByTestId("city-chip").first()).toContainText("Cape Town");
  await page.goto("#/prices/pub/178");                                  // Bree Street Beerhouse, on Pint Trader
  await expect(page.getByText("Buying isn't open in Cape Town yet")).toBeVisible();
  await expect(page.getByTestId("buy-drink")).toHaveCount(0);
  await context.close();
});

test("Bree Street Beerhouse (on Pint Trader): 'Buying isn't open in Cape Town yet', no Buy rows; Report a price asks the size", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  await page.goto("#/prices");
  await page.getByTestId("city-chip").first().getByRole("combobox", { name: "City" }).selectOption("cape-town");
  await page.goto("#/prices/pub/178");
  await expect(page.getByRole("heading", { level: 1, name: "Bree Street Beerhouse CPT (test)" })).toBeVisible();
  await expect(page.getByText("Buying isn't open in Cape Town yet")).toBeVisible();
  await expect(page.getByTestId("buy-drink")).toHaveCount(0);
  await expect(page.getByText("R50 · 330 ml")).toBeVisible();          // Heineken: its own size on the menu
  await expect(page.getByText("R55 · 500 ml")).toBeVisible();

  await page.getByRole("button", { name: /Report a price/ }).tap();
  const form = page.getByRole("region", { name: "Report a price" });
  const size = form.getByLabel("Size");
  await expect(size.locator("option")).toHaveText(["330 ml", "340 ml", "440 ml", "500 ml", "750 ml"]);
  await expect(size).toHaveValue("500");
  await size.selectOption("440");
  await expect(form.getByLabel(/Price for a 440 ml \(R\)/)).toBeVisible();
  await context.close();
});

test("Where to get Castle Lite in Cape Town: cheapest per 500 ml first, with the size and the per line", async ({ browser }) => {
  // The pretend Cape Town prices are dated 12 Dec in the seed, and a price loses a point of confidence a day after a week
  // (under 70 it's off the list): checked today here, so the test doesn't age out (29 Dec)
  testValue("update drinks d set price_checked_at = now() from pubs p where p.id = d.pub_id and p.name like '% CPT (test)' and d.name = 'Castle Lite'");
  const { context, page } = await personOnIPhone(browser, "A");
  await page.goto("#/prices");
  await page.getByTestId("city-chip").first().getByRole("combobox", { name: "City" }).selectOption("cape-town");
  await page.goto(`#/market/where/${encodeURIComponent("Castle Lite")}`);
  const rows = page.getByTestId("where-row");
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText("Sea Point Taproom CPT (test)");
  await expect(rows.nth(0)).toContainText("R38 · 440 ml");
  await expect(rows.nth(0)).toContainText("R43.18 per 500 ml");
  await expect(rows.nth(1)).toContainText("Kloof Tavern CPT (test)");
  await expect(rows.nth(1)).toContainText("R50 per 500 ml");
  await expect(rows.nth(2)).toContainText("Obs Tap CPT (test)");
  await expect(rows.nth(2)).toContainText("R52");
  await expect(rows.nth(2)).not.toContainText("per 500 ml");          // already 500 ml: no per line (11 Dec)
  await context.close();
});

test("Buy at a pub in Cape Town: Castle Lager at R prices, and buying isn't open there", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  await page.goto("#/prices");
  await page.getByTestId("city-chip").first().getByRole("combobox", { name: "City" }).selectOption("cape-town");
  await page.goto("#/market/pubs");
  await expect(page.getByTestId("buying-not-open-city").first()).toHaveText("Buying isn't open in Cape Town yet");
  await page.getByTestId("buy-drink-row").filter({ hasText: "Castle Lager" }).first().tap();
  await expect(page.getByText("LAGER · CAPE TOWN")).toBeVisible();
  await expect(page.getByTestId("drink-price")).toHaveText("R48.48");
  await expect(page.locator(".k-stat").filter({ hasText: "Lowest now" })).toContainText("R45");
  await expect(page.locator(".k-stat").filter({ hasText: "Highest now" })).toContainText("R55");
  await context.close();
});

// 42b: the practice market per city: a separate Cape Town account (1000 PC start), its own drinks, its own leaderboard
test("practice in Cape Town: its own account starting at 1000 PC, in rand; London's stays separate", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  await page.goto("#/market");
  await page.getByTestId("city-chip").first().getByRole("combobox", { name: "City" }).selectOption("cape-town");
  const start = page.getByRole("button", { name: "Start with 1000 Pint Credits (PC)" });
  await expect(start.or(page.getByTestId("pc-currency"))).toBeVisible();   // once the account has loaded
  if (await start.isVisible()) await start.tap();
  await expect(page.getByTestId("pc-currency")).toHaveText(/^≈ R\d+(\.\d\d)? practice value, not real money$/);
  await expect(page.getByTestId("practice-money-note")).toContainText("Practice money, worth nothing in real R");
  await expect(page.getByText("Castle Lager").first()).toBeVisible();            // Cape Town's market
  await expect(page.getByText("£")).toHaveCount(0);

  // London: the London account and market, not Cape Town's
  await page.getByTestId("city-chip").first().getByRole("combobox", { name: "City" }).selectOption("london");
  await expect(page.getByText("Castle Lager")).toHaveCount(0);
  await context.close();
});

test("a Cape Town pub shows its own city's money even with London on the chip (the app's Pub.city)", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  await page.goto("#/prices/pub/178");
  await expect(page.getByRole("heading", { level: 1, name: "Bree Street Beerhouse CPT (test)" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("city") ?? "london")).toBe("london");   // London is chosen
  await expect(page.getByText("R50 · 330 ml")).toBeVisible();
  await expect(page.getByText("Buying isn't open in Cape Town yet")).toBeVisible();
  await context.close();
});

// 43a: Your month's practice figures are per city; everything else is the same everywhere. London's call is unchanged.
test("Your month: the practice part follows the city (p_city only outside London)", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  const sent: string[] = [];
  page.on("request", (r) => { if (r.url().includes("/rpc/my_month")) sent.push(r.postData() ?? ""); });
  await page.goto("#/account/month");
  await expect(page.getByRole("heading", { name: "Practice market", exact: true })).toBeVisible();
  expect(sent.length).toBeGreaterThan(0);
  expect(sent.every((b) => !b.includes("p_city"))).toBe(true);
  await page.goto("#/market");
  await page.getByTestId("city-chip").first().getByRole("combobox", { name: "City" }).selectOption("cape-town");
  sent.length = 0;
  await page.goto("#/account/month");
  await expect(page.getByRole("heading", { name: "Practice market · Cape Town" })).toBeVisible();
  expect(sent.some((b) => b.includes('"p_city":"cape-town"'))).toBe(true);
  await context.close();
});

// PARITY gap 10 (12 Dec, Michael: so Cape Town testers know where to report): on the map an unpriced pub outside London
// (no price checked in 30 days) has a small amber "×2" on its mug, and a screen reader hears "bounty: double Price Scout
// points". London's map has no ×2, like the app's.
const AT_LONG_STREET_BAR = { latitude: -33.9235, longitude: 18.416 };   // unpriced in the seed (seed-cape-town.sql)
test("map: ×2 on unpriced Cape Town pubs, none on priced ones", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A", { geolocation: AT_LONG_STREET_BAR, permissions: ["geolocation"] });
  await page.goto("#/prices");
  await page.getByTestId("city-chip").first().getByRole("combobox", { name: "City" }).selectOption("cape-town");
  await page.goto("#/map");
  const map = page.getByRole("region", { name: "Map of Cape Town pubs" });
  await expect(map.locator(".map-bubble, .map-pint").first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Find me" }).tap();               // street level at Long Street Bar
  const bar = map.locator('.map-pint[aria-label^="Long Street Bar CPT (test)"]');
  await expect(bar).toBeVisible({ timeout: 15_000 });
  await expect(bar).toHaveAttribute("aria-label", /, bounty: double Price Scout points$/);
  await expect(bar.locator(".map-pint-bounty")).toHaveText("×2");
  await expect(bar.locator(".map-pint-bounty")).toHaveAttribute("aria-hidden", "true");
  // the ×2 sits at the mug's bottom-left
  const [mug, pill] = [(await bar.locator("svg").boundingBox())!, (await bar.locator(".map-pint-bounty").boundingBox())!];
  expect(pill.x).toBeLessThan(mug.x + mug.width / 2);
  expect(pill.y + pill.height).toBeGreaterThan(mug.y + mug.height / 2);
  const bree = map.locator('.map-pint[aria-label^="Bree Street Beerhouse CPT (test)"]');   // priced in the seed
  await expect(bree).toBeVisible();
  await expect(bree.locator(".map-pint-bounty")).toHaveCount(0);

  await context.close();
});

test("map: no ×2 in London, even at street level", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 51.508, longitude: -0.1265 });   // The Lamplighter (test)
  await page.goto("#/map");
  const london = page.getByRole("region", { name: "Map of London pubs" });
  await expect(london.locator(".map-bubble, .map-pint").first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Find me" }).click();
  await expect(london.locator('.map-pint[aria-label*="The Lamplighter (test)"]')).toBeVisible({ timeout: 15_000 });
  await expect(london.locator(".map-pint").nth(1)).toBeVisible();          // single pubs at street level
  await expect(page.locator(".map-pint-bounty")).toHaveCount(0);
  await expect(page.locator('.map-pint[aria-label*="bounty"]')).toHaveCount(0);
});

// 13 Dec (Michael): your location is remembered across cities. After Find me in Cape Town, switching to London sent the
// London map to the edge of its box with no pubs. Now a location outside the city is ignored, and Find me says so.
test("map: after Find me in Cape Town, London's map still opens on London; Find me there says you're not in London", async ({ browser }) => {
  const context = await browser.newContext({ ...devices["iPhone 15"], geolocation: AT_LONG_STREET_BAR, permissions: ["geolocation"] });
  const page = await context.newPage();
  const chooseCity = async (id: string) => {
    await page.goto("#/prices");
    await page.getByTestId("city-chip").first().getByRole("combobox", { name: "City" }).selectOption(id);
  };
  await chooseCity("cape-town");
  await page.goto("#/map");
  const cape = page.getByRole("region", { name: "Map of Cape Town pubs" });
  await expect(cape.locator(".map-bubble, .map-pint").first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Find me" }).tap();
  await expect(cape.locator('.map-pint[aria-label^="Long Street Bar CPT (test)"]')).toBeVisible({ timeout: 15_000 });

  await chooseCity("london");
  await page.goto("#/map");
  const london = page.getByRole("region", { name: "Map of London pubs" });
  await expect(london.locator(".map-bubble, .map-pint").first()).toBeVisible({ timeout: 20_000 });
  await mapIdle(page);
  await expect(london.locator(".map-bubble, .map-pint").first()).toBeVisible();   // still pubs after it settles
  await expect(london.locator(".map-me")).toHaveCount(0);
  await expect(page.getByTestId("map-outside-city")).toHaveCount(0);            // opening the map stays quiet

  await page.getByRole("button", { name: "Find me" }).tap();
  await expect(page.getByTestId("map-outside-city")).toHaveText("You're not in London, so the map stays here.");
  await mapIdle(page);
  await expect(london.locator(".map-bubble, .map-pint").first()).toBeVisible();
  await context.close();
});
