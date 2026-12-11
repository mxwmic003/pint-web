import { test, expect, type Page } from "@playwright/test";
import { accounts, personOnIPhone, testValue } from "./helpers";

// The web checkout (WEB_CHECKOUT_PLAN.md): Market > Buy at a pub > a drink > a pub > tap a drink > Buy a pint > Stripe's
// card form > In your Wallet. The TEST project can't take a Stripe test payment yet (no Stripe test keys, no
// confirm-purchase, no pub payments account: Michael's set-up, 10 Dec), so these tests stand in for the two money
// functions and for Stripe's own script. Each stand-in checks exactly what the page sends. Nothing here can move money.
// Once TEST has Stripe test keys, checkout-stripe.spec.ts (to come) pays with Stripe's real test cards.

const GUINNESS = 443;   // at The Lamplighter (test), id 165, on Pint Trader, £4.95 on a deal (seed)
const heldGuinness = () => testValue(
  "select v.id from vouchers v join auth.users u on u.id = v.user_id where u.email = :'email' and v.drink_name = 'Guinness' limit 1",
  { email: accounts.A.email });

/** Stripe's script, played by a stand-in: a card form, and a payment that succeeds unless window.decline is set */
const FAKE_STRIPE = `window.Stripe = (key) => ({
  elements: () => ({ create: () => ({ mount(el) { el.innerHTML = '<p data-testid="fake-card">Card number (Stripe)</p>'; }, destroy() {}, on() {} }),
                     submit: async () => ({}) }),
  confirmPayment: async (o) => { window.confirmed = o.confirmParams.return_url;
    return window.decline ? { error: { message: "Your card was declined." } } : { paymentIntent: { id: "pi_test123", status: "succeeded" } }; },
});`;

interface Stubs { credit?: number; adult?: boolean; paidWithCredit?: boolean }
/** The money functions and the account checks, as stand-ins that record what the page sent */
async function stub(page: Page, { credit = 0, adult = true, paidWithCredit = false }: Stubs = {}) {
  const sent: Record<string, unknown[]> = { create: [], confirm: [], adult: [] };
  const voucher = heldGuinness();
  await page.route("https://js.stripe.com/v3/", (r) => r.fulfill({ contentType: "text/javascript", body: FAKE_STRIPE }));
  await page.route("**/rest/v1/rpc/my_credit_balance", (r) => r.fulfill({ json: credit }));
  await page.route("**/rest/v1/rpc/my_purchase_checks", (r) => r.fulfill({ json: { adult_confirmed_at: adult ? "2026-12-01T00:00:00Z" : null } }));
  await page.route("**/rest/v1/rpc/confirm_adult_for_purchase", (r) => { sent.adult.push(1); return r.fulfill({ json: { adult_confirmed_at: "now" } }); });
  await page.route("**/functions/v1/create-payment", async (r) => {
    const body = r.request().postDataJSON();
    sent.create.push(body);
    const total = Math.round((4.95 * body.quantity + 0.25) * 100) / 100;
    return r.fulfill({ json: paidWithCredit
      ? { paidWithCredit: true, voucherID: voucher, creditUsed: total, total, cardAmount: 0, unitPrice: 4.95, bookingFee: 0.25 }
      : { paidWithCredit: false, clientSecret: "pi_test123_secret_x", paymentIntentID: "pi_test123", publishableKey: "pk_test_stand1n",
          unitPrice: 4.95, bookingFee: 0.25, creditUsed: 0, cardAmount: total, total } });
  });
  await page.route("**/functions/v1/confirm-purchase", (r) => { sent.confirm.push(r.request().postDataJSON()); return r.fulfill({ json: { voucher_id: voucher } }); });
  return sent;
}

test("Market > Buy at a pub > Guinness > The Lamplighter > tap Guinness: the Buy a pint screen, word for word as the app", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  await stub(page);
  await page.goto("#/market");
  await page.getByTestId("market-buy-at-pub").tap();
  await expect(page.getByRole("heading", { name: "Buy at a pub" })).toBeVisible();
  await expect(page.getByText("Buying a pint to drink at a pub")).toBeVisible();
  await page.getByTestId("buy-drink-row").filter({ hasText: "Guinness" }).first().tap();
  await expect(page.getByRole("heading", { name: "Buy on Pint Trader" })).toBeVisible();
  // the price chart, as the app's DrinkMarketView: 1H 1D 1W 1M (1D first), the move in pence and percent
  await expect(page.getByRole("img", { name: "Price chart" })).toBeAttached();
  const range = page.getByRole("group", { name: "Chart range" });
  await expect(range.getByRole("button")).toHaveText(["1H", "1D", "1W", "1M"]);
  await expect(range.getByRole("button", { name: "1D" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("drink-change")).toHaveText(/^(No change|[▲▼] \d+p \([▲▼]? ?\d+\.\d%\))$/);
  await range.getByRole("button", { name: "1M" }).tap();
  await expect(range.getByRole("button", { name: "1M" })).toHaveAttribute("aria-pressed", "true");
  await page.getByTestId("buy-here").getByRole("link", { name: /The Lamplighter \(test\)/ }).tap();
  await expect(page.getByText("tap a drink to buy")).toBeVisible();
  await page.getByRole("link", { name: "Buy Guinness, £4.95" }).tap();

  await expect(page).toHaveURL(new RegExp(`#/buy/165/${GUINNESS}$`));
  await expect(page.getByText("▼ DEAL ON NOW")).toBeVisible();
  await expect(page.getByTestId("buy-unit-price")).toHaveText("£4.95");
  await expect(page.getByText("Sold by The Lamplighter (test). Pint Trader takes the booking for the pub.")).toBeVisible();
  await expect(page.getByText(/Buying is like buying a ticket: you're charged now and redeem at the bar within 30 days\./)).toBeVisible();
  await expect(page.getByTestId("buy-card-total")).toHaveText("£5.20");
  await page.getByRole("button", { name: "One more pint" }).tap();
  await expect(page.getByTestId("buy-quantity")).toHaveText("2 pints");
  await expect(page.getByTestId("buy-button")).toHaveText("Buy 2 pints · £10.15");
  // Stripe's script isn't loaded until someone starts paying
  expect(await page.evaluate(() => [...document.scripts].some((s) => s.src.includes("js.stripe.com")))).toBe(false);
  await context.close();
});

test("paying by card: the order goes to create-payment, Stripe's form takes the card, confirm-purchase makes the pint", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  const sent = await stub(page);
  await page.goto(`#/buy/165/${GUINNESS}`);
  await page.getByRole("button", { name: "One more pint" }).tap();
  await page.getByTestId("buy-button").tap();
  await expect(page.getByTestId("fake-card")).toBeVisible();          // Stripe's own form, in Stripe's frame on the real site
  expect(sent.create).toEqual([{ drink_id: GUINNESS, quantity: 2, use_credit: true }]);   // no price: the server decides
  await expect(page.getByTestId("pay-button")).toHaveText("Pay £10.15");
  await page.getByTestId("pay-button").tap();
  await expect(page.getByTestId("bought")).toBeVisible();
  expect(sent.confirm).toEqual([{ payment_intent_id: "pi_test123" }]);
  await expect(page.getByRole("heading", { name: "In your Wallet" })).toBeVisible();
  await expect(page.getByText(/^\d+ × Guinness at The Lamplighter \(test\) for £\d+\.\d\d\.$/)).toBeVisible();
  // a bank that wants its own page comes back to this Buy screen with ?checkout=, never a broken #/ route
  expect(await page.evaluate(() => (window as unknown as { confirmed: string }).confirmed)).toMatch(/\?checkout=pi_test123#\/buy\/165\/443$/);
  await context.close();
});

test("a declined card: the bank's message, and nothing is bought", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  const sent = await stub(page);
  await page.goto(`#/buy/165/${GUINNESS}`);
  await page.getByTestId("buy-button").tap();
  await expect(page.getByTestId("fake-card")).toBeVisible();
  await page.evaluate(() => { (window as unknown as { decline: boolean }).decline = true; });
  await page.getByTestId("pay-button").tap();
  await expect(page.getByRole("alert")).toHaveText("Your card was declined.");
  expect(sent.confirm).toEqual([]);
  await expect(page.getByTestId("bought")).toHaveCount(0);
  await context.close();
});

test("credit covers it all: 'Buy with credit', no card form", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  const sent = await stub(page, { credit: 20, paidWithCredit: true });
  await page.goto(`#/buy/165/${GUINNESS}`);
  await expect(page.getByText("You have £20.00")).toBeVisible();
  await expect(page.getByTestId("buy-button")).toHaveText("Buy with credit · £5.20");
  await page.getByTestId("buy-button").tap();
  await expect(page.getByTestId("bought")).toBeVisible();
  await expect(page.getByTestId("fake-card")).toHaveCount(0);
  expect(sent.confirm).toEqual([]);
  expect(await page.evaluate(() => [...document.scripts].some((s) => s.src.includes("js.stripe.com")))).toBe(false);
  // switching credit off pays by card instead
  await page.goto(`#/buy/165/${GUINNESS}`);
  await page.getByTestId("use-credit").uncheck();
  await expect(page.getByTestId("buy-button")).toHaveText("Buy pint · £5.20");
  await context.close();
});

test("18+: asked once before the first purchase; No stops it, Yes is saved and carries on", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  const sent = await stub(page, { adult: false });
  await page.goto(`#/buy/165/${GUINNESS}`);
  await page.getByTestId("buy-button").tap();
  const ask = page.getByRole("alertdialog", { name: "Are you 18 or over?" });
  await expect(ask).toContainText("You must be 18 or over to buy alcohol on Pint Trader. The pub may ask for ID at the bar (Challenge 25).");
  await ask.getByRole("button", { name: "No" }).tap();
  await expect(page.getByRole("alert")).toHaveText("Sorry, you need to be 18 or over to buy pints.");
  expect(sent.create).toEqual([]);
  await page.getByTestId("buy-button").tap();
  await ask.getByRole("button", { name: "Yes, I'm 18 or over" }).tap();
  await expect(page.getByTestId("fake-card")).toBeVisible();
  expect(sent.adult).toHaveLength(1);
  expect(sent.create).toHaveLength(1);
  await context.close();
});

test("signed out: the Buy screen asks you to sign in, and no money call is made", async ({ page }) => {
  const sent = await stub(page);
  await page.goto(`#/buy/165/${GUINNESS}`);
  await expect(page.getByText("Sign in on Me to buy pints.")).toBeVisible();
  await expect(page.getByTestId("buy-button")).toHaveCount(0);
  expect(sent.create).toEqual([]);
});

test("a limited offer: the card on the pub page, Lock it in, at most the per-person limit", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  await stub(page);
  const soon = new Date(Date.now() + 3 * 3600_000).toISOString();
  await page.route("**/rest/v1/offers?*", (r) => r.fulfill({ json: [{ id: 9, pub_id: 165, drink_id: GUINNESS, offer_price: 4, total_pints: 20,
    sold_pints: 6, max_per_person: 2, starts_at: "2026-01-01T00:00:00Z", ends_at: soon, active: true }] }));
  await page.goto("#/prices/pub/165");
  const card = page.getByTestId("offer-card");
  await expect(card).toContainText("14 of 20 left");
  await expect(card).toContainText("Max 2 per person");
  await card.getByRole("link", { name: "Lock it in · £4.00" }).tap();
  await expect(page.getByText("LIMITED OFFER · 14 LEFT")).toBeVisible();
  await page.getByRole("button", { name: "One more pint" }).tap();
  await expect(page.getByRole("button", { name: "One more pint" })).toBeDisabled();   // 2 per person
  await expect(page.getByTestId("buy-button")).toHaveText("Buy 2 pints · £8.25");
  await context.close();
});
