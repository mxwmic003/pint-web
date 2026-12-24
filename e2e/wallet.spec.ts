import { test, expect } from "@playwright/test";
import { accounts, personOnIPhone, testValue } from "./helpers";
import { testKey, testUrl } from "./env";
import { totp } from "../src/lib/totp";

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
  // seed-web.sql's 2 pints; the app's reset may add a pretend pint of its own for its rotating-QR test (29a branch)
  await expect(page.getByTestId("wallet-summary")).toHaveText(/^\d+ pints held · worth £\d+\.\d\d · saved £\d+\.\d\d$/);
  expect(Number((await page.getByTestId("wallet-summary").innerText()).split(" ")[0])).toBeGreaterThanOrEqual(2);
  const ticket = page.getByRole("link", { name: "2 Guinness at The Lamplighter (test): use at the bar" });
  await expect(ticket).toContainText("2 PINTS · GUINNESS");
  await expect(ticket).toContainText("£11.00");
  await expect(ticket).toContainText(/Redeem by \d{1,2} [A-Z][a-z]{2} 20\d\d/);
  await expect(ticket).toContainText("Use at the bar");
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
  await page.getByRole("link", { name: "2 Guinness at The Lamplighter (test): use at the bar" }).click();
  await expect(page.getByRole("heading", { name: "Your pint" })).toBeVisible();
  await expect(page.getByRole("img", { name: "QR code for this pint" })).toBeVisible();
  await expect(page.getByTestId("voucher-code")).toHaveText(new RegExp(`^${code} · \\d{6}$`)); // the live code (24c)
  await expect(page.getByTestId("live-code")).toHaveText(/Live code: changes in \d{1,2}s/);
  await expect(page.getByText("Show this at the bar. Staff scan it to pour.")).toBeVisible();
  await expect(page.getByText("You saved")).toBeVisible();
  await context.close();
});

test("the live code: the app's digits from the pint's secret, new ones every 30 seconds", async ({ browser }) => {
  const id = idOf("Guinness"), code = codeOf("Guinness");
  const { context, page } = await personOnIPhone(browser, "A");
  const start = Math.floor(Date.now() / 1000 / 30) * 30 + 2; // just after a step starts
  await page.clock.install({ time: start * 1000 });
  await page.goto(`#/wallet/${id}`);
  const shown = page.getByTestId("voucher-code");
  await expect(shown).toHaveText(new RegExp(`^${code} · \\d{6}$`));
  // the same digits as the TOTP worked out here from the secret A's browser fetched (in memory only)
  const secret = await page.evaluate(async ([url, key, vid]) => {
    const raw = Object.keys(localStorage).find((k) => k.includes("auth-token"));
    const token = JSON.parse(localStorage.getItem(raw!)!).access_token;
    const r = await fetch(`${url}/rest/v1/rpc/my_voucher_qr_secret`, { method: "POST", headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ p_voucher_id: vid }) });
    return r.json();
  }, [testUrl, testKey, id]);
  const key = Uint8Array.from(Buffer.from(secret as string, "base64"));
  expect(await shown.textContent()).toBe(`${code} · ${await totp(key, start)}`);
  // (the page's clock keeps running, so on a busy computer a few seconds may have gone)
  await expect(page.getByTestId("live-code")).toHaveText(/^🔄 Live code: changes in ([1-9]|1\d|2[0-8])s$/);
  await page.clock.fastForward("00:30");
  await expect(shown).toHaveText(`${code} · ${await totp(key, start + 30)}`);
  // B never gets A's secret
  const b = await personOnIPhone(browser, "B");
  await b.page.goto("#/wallet");
  const forB = await b.page.evaluate(async ([url, key, vid]) => {
    const raw = Object.keys(localStorage).find((k) => k.includes("auth-token"));
    const token = JSON.parse(localStorage.getItem(raw!)!).access_token;
    const r = await fetch(`${url}/rest/v1/rpc/my_voucher_qr_secret`, { method: "POST", headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify({ p_voucher_id: vid }) });
    return r.json();
  }, [testUrl, testKey, id]);
  expect(forB).toBeNull();
  await b.context.close();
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

test("B's Wallet opens (empty, or a pint the app's rounds test sent B)", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "B");
  await page.goto("#/wallet");
  await expect(page.getByRole("heading", { name: "No pints yet" }).or(page.getByTestId("wallet-summary"))).toBeVisible();
  await context.close();
});

test("signed out, the Wallet asks you to sign in", async ({ page }) => {
  await page.goto("#/wallet");
  await expect(page.getByRole("heading", { name: "Sign in to see your Wallet" })).toBeVisible();
});

test("using a pint: You have N pints here on the pub page, and tapping the code copies it", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A", { permissions: ["clipboard-read", "clipboard-write"] }).catch(() => personOnIPhone(browser, "A"));
  await page.goto("#/prices");
  await page.getByRole("searchbox", { name: "Search pubs by name" }).fill("Lamplighter");
  await page.getByRole("link", { name: /^The Lamplighter \(test\)/ }).click();
  const here = page.getByTestId("pints-here");
  await expect(here).toContainText(/You have \d+ pints? here/);
  await here.click();
  await expect(page).toHaveURL(/#\/wallet/);
  await page.goto("#/wallet");
  await page.getByRole("link", { name: /Guinness at The Lamplighter \(test\): use at the bar/ }).click();
  await page.getByTestId("voucher-code").click();
  await expect(page.getByTestId("toast").filter({ hasText: /^Copied/ })).toBeVisible();
  await context.close();
});
