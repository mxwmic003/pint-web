import { test, expect } from "@playwright/test";
import { accounts, personOnIPhone, testValue } from "./helpers";

// The Wallet on the web is read-only and must never show (or even download) the code the bar scans.
test("A's Wallet: pints held, pub, drink, expiry, value, and no redeemable code anywhere", async ({ browser }) => {
  const codes = testValue(
    "select string_agg(v.code, ',') from vouchers v join auth.users u on u.id = v.user_id where u.email = :'email'",
    { email: accounts.A.email },
  ).split(",").filter(Boolean);
  expect(codes.length).toBe(2); // the two pints from seed-web.sql

  const { context, page } = await personOnIPhone(browser, "A");
  const downloaded: string[] = [];
  page.on("response", async (r) => {
    if (r.url().includes("/rest/v1/")) downloaded.push(await r.text().catch(() => ""));
  });

  await page.goto("#/wallet");
  await expect(page.getByTestId("wallet-summary")).toHaveText("2 pints held · worth £11.00 · saved £1.00");
  const ticket = page.getByRole("region", { name: "2 Guinness at The Lamplighter (test)" });
  await expect(ticket).toContainText("2 PINTS · GUINNESS");
  await expect(ticket).toContainText("£11.00");
  await expect(ticket).toContainText(/Redeem by \d{1,2} [A-Z][a-z]{2} 20\d\d/);
  await expect(ticket).toContainText("Open the iPhone app to redeem");
  await expect(page.getByText("1 × London Pride")).toBeVisible();
  await expect(page.getByText("The Lamplighter (test) · Redeemed")).toBeVisible();

  const html = await page.content();
  for (const code of codes) {
    expect(html).not.toContain(code);
    for (const body of downloaded) expect(body).not.toContain(code);
  }
  expect(downloaded.some((b) => b.includes('"drink_name"'))).toBe(true); // the Wallet really was downloaded
  for (const body of downloaded) expect(body).not.toContain('"code"');
  await expect(page.locator("canvas, img[alt*='QR' i]")).toHaveCount(0);
  await context.close();
});

test("B has no pints yet", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "B");
  await page.goto("#/wallet");
  await expect(page.getByRole("heading", { name: "No pints yet" })).toBeVisible();
  await context.close();
});

test("signed out, the Wallet asks you to sign in", async ({ page }) => {
  await page.goto("#/wallet");
  await expect(page.getByRole("heading", { name: "Sign in to see your Wallet" })).toBeVisible();
});
