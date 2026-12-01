import { test, expect } from "@playwright/test";
import { accounts, personOnIPhone, testValue } from "./helpers";

const codeOf = (drink: string) => testValue(
  "select v.code from vouchers v join auth.users u on u.id = v.user_id where u.email = :'email' and v.drink_name = :'drink'",
  { email: accounts.A.email, drink },
);
const idOf = (drink: string) => testValue(
  "select v.id from vouchers v join auth.users u on u.id = v.user_id where u.email = :'email' and v.drink_name = :'drink'",
  { email: accounts.A.email, drink },
);

// The Wallet list never downloads a code; tapping a pint shows its QR code to scan at the bar, like the app.
test("A's Wallet: pints held, pub, drink, expiry, value, and no code in the list", async ({ browser }) => {
  const codes = [codeOf("Guinness"), codeOf("London Pride")];
  expect(codes.every(Boolean)).toBe(true); // the two pints from seed-web.sql

  const { context, page } = await personOnIPhone(browser, "A");
  const downloaded: string[] = [];
  page.on("response", async (r) => {
    if (r.url().includes("/rest/v1/")) downloaded.push(await r.text().catch(() => ""));
  });

  await page.goto("#/wallet");
  await expect(page.getByTestId("wallet-summary")).toHaveText("2 pints held · worth £11.00 · saved £1.00");
  const ticket = page.getByRole("link", { name: "2 Guinness at The Lamplighter (test): show QR" });
  await expect(ticket).toContainText("2 PINTS · GUINNESS");
  await expect(ticket).toContainText("£11.00");
  await expect(ticket).toContainText(/Redeem by \d{1,2} [A-Z][a-z]{2} 20\d\d/);
  await expect(ticket).toContainText("Show QR");
  await expect(page.getByText("1 × London Pride")).toBeVisible();
  await expect(page.getByText("The Lamplighter (test) · Redeemed")).toBeVisible();

  const html = await page.content();
  for (const code of codes) {
    expect(html).not.toContain(code);
    for (const body of downloaded) expect(body).not.toContain(code);
  }
  expect(downloaded.some((b) => b.includes('"drink_name"'))).toBe(true); // the Wallet really was downloaded
  for (const body of downloaded) expect(body).not.toContain('"code"');
  await context.close();
});

test("A taps a pint: its QR code and code to show at the bar", async ({ browser }) => {
  const code = codeOf("Guinness");
  const { context, page } = await personOnIPhone(browser, "A");
  await page.goto("#/wallet");
  await page.getByRole("link", { name: "2 Guinness at The Lamplighter (test): show QR" }).click();
  await expect(page.getByRole("heading", { name: "Your pint" })).toBeVisible();
  await expect(page.getByRole("img", { name: "QR code for this pint" })).toBeVisible();
  await expect(page.getByTestId("voucher-code")).toHaveText(code);
  await expect(page.getByText("Show this at the bar. Staff scan it to pour.")).toBeVisible();
  await expect(page.getByText("You saved")).toBeVisible();
  await context.close();
});

test("a used pint shows no code, even at its own address", async ({ browser }) => {
  const used = idOf("London Pride");
  const { context, page } = await personOnIPhone(browser, "A");
  await page.goto(`#/wallet/${used}`);
  await expect(page.getByText("Redeemed. Enjoy your pint!")).toBeVisible(); // like the app: a used pint shows the tick, not a code
  await expect(page.getByRole("img", { name: "QR code for this pint" })).toHaveCount(0);
  await expect(page.getByTestId("voucher-code")).toHaveCount(0);
  expect(await page.content()).not.toContain(codeOf("London Pride"));
  await context.close();
});

test("B can't see A's pint or its code, even with its address", async ({ browser }) => {
  const id = idOf("Guinness");
  const code = codeOf("Guinness");
  const { context, page } = await personOnIPhone(browser, "B");
  const downloaded: string[] = [];
  page.on("response", async (r) => { if (r.url().includes("/rest/v1/")) downloaded.push(await r.text().catch(() => "")); });
  await page.goto(`#/wallet/${id}`);
  await expect(page.getByRole("heading", { name: "This pint isn't in your Wallet" })).toBeVisible();
  for (const body of downloaded) expect(body).not.toContain(code);
  await context.close();
});

test("when the pub scans it, the page turns to Redeemed", async ({ browser }) => {
  // A pint just for this test, so the others keep theirs
  const id = testValue(
    `insert into vouchers (user_id, pub_id, drink_name, quantity, unit_price, normal_price, status)
     select u.id, p.id, 'Web test stout', 1, 5, 5, 'active' from auth.users u, pubs p
      where u.email = :'email' and p.name = 'The Lamplighter (test)' returning id`, { email: accounts.A.email },
  ).split("\n")[0];
  try {
    const { context, page } = await personOnIPhone(browser, "A");
    await page.goto(`#/wallet/${id}`);
    await expect(page.getByRole("img", { name: "QR code for this pint" })).toBeVisible();
    testValue("update vouchers set status = 'redeemed', redeemed_at = now() where id = :'id'", { id });
    await expect(page.getByText("Redeemed. Enjoy your pint!")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("voucher-code")).toHaveCount(0);
    await context.close();
  } finally {
    testValue("delete from vouchers where id = :'id'", { id });
  }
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
