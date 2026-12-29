import { test, expect } from "@playwright/test";
import { accounts, authFile, testValue, openForYou } from "./helpers";

// Michael's 9 Dec decisions on the TEST project (38a): the MARKET column reads "5.12 PC", balances "≈ £… practice value,
// not real money", the bar price line opens "Where to get <drink>" (each row opens the pub page), and Buy a pint opens
// "Buy a practice pint" (practice credits only: nothing in the Wallet). No location is sent for any of it.
test.use({ storageState: authFile("A") });

test("the Market column, the bar price line and Where to get", async ({ page }) => {
  // the seed dates the pretend London prices 1 Dec, and a price loses a point of confidence a day after a week (under 70
  // it's off the bar line): the pubs' own Guinness prices are checked today here, so the test doesn't age out (29 Dec)
  testValue("update drinks d set price_checked_at = now() from pubs p where p.id = d.pub_id and p.city_id = 'london' and p.name like '% (test)' and d.name = 'Guinness' and d.source = 'pub'");
  const sent: string[] = [];
  page.on("request", (r) => sent.push(r.url() + " " + (r.postData() ?? "")));
  await page.goto("#/market");
  const guinness = page.getByTestId("market-row").filter({ hasText: "Guinness" }).first();
  await expect(guinness).toHaveAccessibleName(/^Guinness, \d+\.\d\d PC, (up|down) /);
  const bar = page.locator("li", { has: guinness }).getByTestId("bar-line");
  await expect(bar).toHaveText(/^At the bar from £\d+\.\d\d · .+ ›$/);
  await expect(bar).not.toContainText(/tonight/i);
  await bar.click();
  await expect(page.getByRole("heading", { level: 1, name: "Where to get Guinness" })).toBeVisible();
  const rows = page.getByTestId("where-row");
  await expect(rows.first()).toContainText("Reliable");
  await expect(rows.first()).toContainText(/£\d+\.\d\d/);
  await expect(rows.first()).toContainText(/confirmed /);
  await rows.first().click();
  await expect(page).toHaveURL(/#\/prices\/pub\/\d+/);
  // the cheapest-prices call takes the drink and the city, never a location
  const calls = sent.filter((s) => s.includes("cheapest_pubs_for_drink"));
  expect(calls.length).toBeGreaterThan(0);
  for (const c of calls) expect(c).not.toMatch(/lat|lng|latitude|longitude/);
});

test("Buy a pint: a practice pint with Pint Credits, through the drink's practice page", async ({ page }) => {
  await page.goto("#/market");
  await page.getByTestId("market-buy-pint").click();
  await expect(page.getByRole("heading", { level: 1, name: "Buy a practice pint" })).toBeVisible();
  await expect(page.getByTestId("practice-tag")).toBeVisible();
  await expect(page.getByText("Pick a drink. You buy it with Pint Credits on the practice market: no real money, nothing to collect at a bar.")).toBeVisible();
  await page.getByTestId("market-row").filter({ hasText: "Guinness" }).first().click();
  await expect(page.getByRole("heading", { name: "Guinness" })).toBeVisible();
  await expect(page.getByTestId("practice-tag")).toBeVisible();
});

test("Home's practice portfolio card: PC and practice value, the move in green or red, opens the Market", async ({ page }) => {
  // A needs a practice account (test project only; other tests usually open it first, but not when this runs alone)
  testValue(`insert into sim_accounts (user_id, cash) select id, 100 from auth.users where email = :'a'
             on conflict (user_id, city_id) do nothing`, { a: accounts.A.email });
  await page.addInitScript(() => { try { localStorage.setItem("welcomeDone", "true"); } catch { /* */ } });
  await openForYou(page);
  const card = page.getByTestId("home-portfolio");
  await expect(card).toContainText("Practice portfolio");
  await expect(card).toContainText(/PC \d+\.\d\d/);
  await expect(card).toContainText(/≈ £\d+\.\d\d practice value, not real money/);
  await expect(card.locator(".k-hp-move")).toHaveText(/^[▲▼] \d+\.\d%$/);
  await card.click();
  await expect(page).toHaveURL(/#\/market$/);
});
