import { test, expect, type Page } from "@playwright/test";
import { personOnIPhone } from "./helpers";
import { testKey, testUrl } from "./env";

// Rewards parts 2 and 3 (27a, on the test project): menu and receipt photos for points, the bounty map, and the Price
// Scout leaderboards. The photo tests answer for read-menu here (page.route), so no photo goes to the AI (no cost).

async function openPub(page: Page, search: string, name: string) {
  await page.goto("#/prices");
  await page.getByRole("searchbox", { name: "Search pubs by name" }).fill(search);
  await page.getByRole("link", { name: new RegExp(`^${name.replace(/[()]/g, "\\$&")}`) }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

// A tiny real PNG (1×1), as a photo from the camera
const PHOTO = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");

test("a menu photo: shrunk to a JPEG, sent to read-menu with the pub, and the points shown", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  let sent: { image?: string; pub_id?: number; kind?: string } = {};
  await page.route("**/functions/v1/read-menu", async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { drinks: [{ name: "Guinness", price: 6.2 }, { name: "Camden Hells", price: 6.5 }], saved: { saved: 2, points: 15, status: "pending", reason: null } } });
  });
  await openPub(page, "Night Owl", "The Night Owl (test)");
  const card = page.getByRole("region", { name: "Seen a price here?" });   // KPub (9 Dec): the photo buttons live here
  await card.getByLabel("Photo of the menu", { exact: true }).setInputFiles({ name: "menu.png", mimeType: "image/png", buffer: PHOTO });
  await expect(card.getByTestId("photo-result")).toHaveText("2 prices saved. +15 points, pending until one of them is confirmed.");
  await expect(card).toContainText("Camden Hells");
  expect(sent.kind).toBe("menu");
  expect(typeof sent.pub_id).toBe("number");
  expect(Buffer.from(sent.image ?? "", "base64").subarray(0, 2).toString("hex")).toBe("ffd8"); // a JPEG
  expect(Object.keys(sent).sort()).toEqual(["image", "kind", "pub_id"]); // nothing else (no location)

  // A receipt that the server refuses: its words are shown
  await page.unroute("**/functions/v1/read-menu");
  await page.route("**/functions/v1/read-menu", (route) => route.fulfill({ json: { drinks: [], refused: "We can only use receipts from the last 14 days, with the date showing." } }));
  await card.getByRole("button", { name: "Receipt" }).click();
  await card.getByLabel("Choose a photo of the receipt").setInputFiles({ name: "receipt.png", mimeType: "image/png", buffer: PHOTO });
  await expect(card.getByTestId("photo-result")).toHaveText("We can only use receipts from the last 14 days, with the date showing.");
  await context.close();
});

test("photos on a pub that IS on Pint Trader too (as the app's Scan a menu), with the app's words for each kind", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  await page.route("**/functions/v1/read-menu", (route) => route.fulfill({ json: { drinks: [{ name: "Guinness", price: 6.2 }], saved: { saved: 1, points: 15, status: "pending", reason: null } } }));
  await openPub(page, "Lamplighter", "The Lamplighter (test)");
  const card = page.getByRole("region", { name: "Seen a price here?" });
  await expect(card.getByTestId("photo-kind-note")).toHaveText("Photograph the pub's own drinks menu or board, not a screen. One photo can price the whole pub.");
  await card.getByRole("button", { name: "Receipt" }).click();
  await expect(card.getByTestId("photo-kind-note")).toHaveText("Only if you have one: a receipt from the last 14 days, with the date. It earns the same as a menu photo.");
  await card.getByLabel("Choose a photo of the receipt").setInputFiles({ name: "receipt.png", mimeType: "image/png", buffer: PHOTO });
  await expect(card.getByTestId("photo-result")).toHaveText("1 price saved. +15 points, pending until one of them is confirmed.");
  await expect(card).toContainText("Prices from photos are checked against what other visitors see. A wrong one is corrected by the next report.");
  // The ratings card no longer sends anyone to the iPhone app for this
  await expect(page.getByText(/in the iPhone app/)).toHaveCount(0);
  await context.close();
});

test("read-menu answers pint-web's pages (CORS), and refuses a bad request before any AI", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  await page.goto("#/home");
  const reply = await page.evaluate(async ([url, key]) => {
    const raw = Object.keys(localStorage).find((k) => k.includes("auth-token"));
    const token = JSON.parse(localStorage.getItem(raw!)!).access_token;
    const r = await fetch(`${url}/functions/v1/read-menu`, { method: "POST", headers: { apikey: key, Authorization: `Bearer ${token}`, "content-type": "application/json" }, body: "{}" });
    return { status: r.status, body: await r.json() };
  }, [testUrl, testKey]);
  expect(reply.status).toBe(400);
  expect(reply.body.error).toBe("Please send one photo under 5 MB");
  await context.close();
});

test("a pub with no price checked in 30 days is a bounty: the banner on its page", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "B");
  // Make The Night Owl's prices look 40 days old, in this browser only (nothing changes in the database)
  const old = new Date(Date.now() - 40 * 86_400_000).toISOString();
  await page.route(/\/rest\/v1\/pubs\?/, async (route) => {
    const response = await route.fetch();
    const rows = await response.json();
    const age = (p: { name: string; drinks?: { price_checked_at: string | null }[] }) =>
      p.name === "The Night Owl (test)" ? { ...p, drinks: (p.drinks ?? []).map((d) => ({ ...d, price_checked_at: old })) } : p;
    await route.fulfill({ response, json: Array.isArray(rows) ? rows.map(age) : age(rows) });
  });
  await openPub(page, "Night Owl", "The Night Owl (test)");
  await expect(page.getByTestId("bounty")).toHaveText("🎯 Bounty: no price checked here for 30 days. Report a price or photograph the menu for double Price Scout points.");
  await openPub(page, "Old Bell", "The Old Bell (test)");
  await expect(page.getByTestId("bounty")).toHaveCount(0);
  await page.unrouteAll({ behavior: "ignoreErrors" }); // a request still in flight mustn't fail the next test (13 Dec)
  await context.close();
});

test("Price Scout: Price Scout week (44e), the old Scout of the week if it fails, and the top scouts by area", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  // if Price Scout week can't load, the rolling Scout of the week (27a) shows instead
  await page.route("**/rest/v1/rpc/price_scout_week*", (r) => r.fulfill({ status: 404, contentType: "application/json", body: '{"code":"PGRST202","message":"not found"}' }));
  await page.goto("#/account/price-scout");
  const old = page.getByRole("region", { name: "Scout of the week" });
  await expect(old.getByTestId("scout-week-me")).toHaveText(/^Your week: \d+ points, \d+ prices confirmed at \d+ pubs?$/, { timeout: 15_000 });
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.reload();
  const week = page.getByRole("region", { name: "Price Scout week" });
  await expect(week.getByRole("heading", { name: "Price Scout week · London" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("region", { name: "Scout of the week" })).toHaveCount(0);
  const top = page.getByRole("region", { name: "Top scouts" });
  await expect(top.getByRole("heading", { name: "Top scouts in London" })).toBeVisible();
  await top.getByLabel("Area or postcode").fill("Nowhere-on-earth");
  await expect(top.getByText("No verified prices in Nowhere-on-earth in the last 30 days yet.")).toBeVisible();
  // Never an account id or email in what the leaderboards send back
  const ids = await page.evaluate(() => document.body.innerText);
  expect(ids).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|@/);
  await context.close();
});
