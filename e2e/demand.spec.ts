import { test, expect, devices } from "@playwright/test";
import { accounts, personOnIPhone, testValue } from "./helpers";

// "I'd buy here" on a pub not on Pint Trader (PARITY gap 4; the app's NotOnAppCard and DemandBidSection, 11j + 12a):
// ask them to join (a count, never who) and "I'd buy here at £X" (nothing charged). Account A's request and bid at the
// pub are removed before and after, so every run starts the same.
const PUB = "The Old Bell (test)";
const pubId = () => testValue("select id from pubs where name = :'n'", { n: PUB });
const clearA = () => testValue(
  `with a as (select id from auth.users where email = :'a'), p as (select id from pubs where name = :'n')
   , j as (delete from join_requests where user_id = (select id from a) and pub_id = (select id from p))
   delete from demand_bids where user_id = (select id from a) and pub_id = (select id from p)`, { a: accounts.A.email, n: PUB });

test.use({ ...devices["iPhone 15"] });

test("signed out: the card explains, asks you to sign in, and charges nothing", async ({ page }) => {
  await page.goto(`#/prices/pub/${pubId()}`);
  const card = page.getByTestId("not-on-pint-trader");
  await expect(card.getByRole("heading", { name: /Not on Pint Trader yet/ })).toBeVisible();
  await expect(card).toContainText("You can see prices here. Buying pints isn't open yet.");   // Michael, 23 Dec: same words on app and web
  await expect(card.getByRole("link", { name: "Sign in" })).toBeVisible();
  await expect(page.getByTestId("ask-to-join")).toHaveCount(0);
  await expect(page.getByTestId("demand-bid")).toHaveCount(0);
});

test("no card on a pub that is on Pint Trader", async ({ page }) => {
  await page.goto(`#/prices/pub/${testValue("select id from pubs where name = 'The Lamplighter (test)'")}`);
  await expect(page.getByRole("heading", { name: "The Lamplighter (test)" })).toBeVisible();
  await expect(page.getByTestId("not-on-pint-trader")).toHaveCount(0);
});

test("signed in: ask them to join (counted once), then bid what you'd pay", async ({ browser }) => {
  clearA();
  const { context, page } = await personOnIPhone(browser, "A");
  try {
    const before = Number(testValue("select count(*) from join_requests where pub_id = :'p'", { p: pubId() }));
    await page.goto(`#/prices/pub/${pubId()}`);
    const ask = page.getByTestId("ask-to-join");
    await expect(ask).toHaveText("✋ I'd buy here: ask them to join");
    await ask.click();
    await expect(ask).toHaveText(new RegExp(`^Asked ✓ ${before + 1} (person wants|people want) this pub$`));
    await expect(ask).toBeDisabled();
    await expect(page.getByRole("status").filter({ hasText: "Thanks! We'll take this to the pub." })).toBeVisible();
    // asking again (a reload, then the button) is still counted once
    await page.reload();
    await page.getByTestId("ask-to-join").click();
    await expect(page.getByTestId("ask-to-join")).toBeDisabled();
    expect(Number(testValue("select count(*) from join_requests where pub_id = :'p'", { p: pubId() }))).toBe(before + 1);

    // I'd buy here at…: the first drink, a price, sent; the summary counts it
    const bid = page.getByTestId("demand-bid");
    const drink = await bid.getByLabel("Drink").locator("option").first().textContent();
    await bid.getByLabel(/My price/).fill("4.20");
    await expect(page.getByTestId("demand-send")).toHaveText(`Bid £4.20 for a ${drink}`);
    const sent = page.waitForRequest(/\/rpc\/place_demand_bid/);
    await page.getByTestId("demand-send").click();
    expect((await sent).postDataJSON()).toEqual({ p_pub_id: Number(pubId()), p_drink_name: drink, p_price: 4.2 });
    await expect(page.getByTestId("demand-message")).toHaveText("Thanks! Your bid is counted for 30 days. Bid again to change it.");
    await expect(page.getByTestId("demand-summary")).toContainText("here this month");
    expect(testValue(
      "select price from demand_bids where pub_id = :'p' and user_id = (select id from auth.users where email = :'a')",
      { p: pubId(), a: accounts.A.email })).toBe("4.20");

    // The server's own message when a price is out of range
    await bid.getByLabel(/My price/).fill("25");
    await page.getByTestId("demand-send").click();
    await expect(page.getByTestId("demand-message")).toContainText("Pick a price between");
  } finally {
    clearA();
    await context.close();
  }
});
