import { test, expect, devices, type Browser } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { authFile, mapIdle, testValue } from "./helpers";
import { testKey, testUrl } from "./env";

// 46b (Michael, 20 Dec; the app's CrownAndPopular.swift). The pub crown (recognition only), its opt-out in Me › Settings,
// and guests' Popular near you. The pretend pubs have no verified prices and few raters, so the crown and the popular
// list are faked where a test needs one; the opt-out and "no crown, no row" use the real server.
const SHOTS = "design/k-screenshots/crown-20dec";
const pubId = (name: string) => Number(testValue(`select id from pubs where name = '${name}'`));

async function guest(browser: Browser, scheme: "light" | "dark" = "light") {
  const context = await browser.newContext({ ...devices["iPhone 15"], colorScheme: scheme });
  return { context, page: await context.newPage() };
}
async function signedIn(browser: Browser, scheme: "light" | "dark" = "light") {
  const context = await browser.newContext({ ...devices["iPhone 15"], storageState: authFile("A"), colorScheme: scheme });
  return { context, page: await context.newPage() };
}

test("guests: Popular near you lists the server's pubs, most people first, and sends only the city", async ({ browser }) => {
  const lamp = pubId("The Lamplighter (test)");
  const { context, page } = await guest(browser);
  const call = page.waitForRequest(/\/rpc\/popular_pubs/);
  await page.route(/\/rest\/v1\/rpc\/popular_pubs/, (route) => route.fulfill({ json: [{ pub_id: lamp, people: 4 }] }));
  await page.goto("#/home");
  expect((await call).postDataJSON() ?? {}).toEqual({});   // London: no arguments, and never a location
  const card = page.getByTestId("popular-near-you");
  await expect(card.getByRole("heading", { name: "Popular near you" })).toBeVisible();
  await expect(card.getByTestId("popular-row")).toHaveCount(1);
  await expect(card.getByTestId("popular-row")).toContainText("The Lamplighter (test)");
  await expect(card.getByTestId("popular-row")).toContainText("Rated by 4 people this month");
  await card.getByTestId("popular-row").click();
  await expect(page).toHaveURL(new RegExp(`/prices/pub/${lamp}`));
  await context.close();
});

test("guests: nothing popular yet means no card; signed in, never a card", async ({ browser }) => {
  const g = await guest(browser);
  await g.page.route(/\/rest\/v1\/rpc\/popular_pubs/, (route) => route.fulfill({ json: [] }));
  const asked = g.page.waitForRequest(/\/rpc\/popular_pubs/);
  await g.page.goto("#/home");
  await asked;
  await expect(g.page.getByTestId("coming-next")).toBeVisible();   // the page has drawn
  await expect(g.page.getByTestId("popular-near-you")).toHaveCount(0);
  await g.context.close();

  const s = await signedIn(browser);
  let calls = 0;
  await s.page.route(/\/rest\/v1\/rpc\/popular_pubs/, (route) => { calls++; return route.fulfill({ json: [{ pub_id: 1, people: 9 }] }); });
  await s.page.goto("#/home");
  await expect(s.page.getByTestId("coming-next")).toBeVisible();
  await expect(s.page.getByTestId("popular-near-you")).toHaveCount(0);
  expect(calls).toBe(0);
  await s.context.close();
});

test("the pub page: nobody holds the crown, so no row (real server); a holder shows by name, or as you", async ({ browser }) => {
  const lamp = pubId("The Lamplighter (test)");
  const { context, page } = await guest(browser);
  const answer = page.waitForResponse(/\/rpc\/pub_crown/);
  await page.goto(`#/prices/pub/${lamp}`);
  expect(await (await answer).json()).toEqual([]);
  await expect(page.getByRole("heading", { name: "The Lamplighter (test)" })).toBeVisible();
  await expect(page.getByTestId("pub-crown")).toHaveCount(0);

  await page.route(/\/rest\/v1\/rpc\/pub_crown/, (route) => route.fulfill({ json: [{ name: "Sam", is_me: false }] }));
  await page.reload();
  await expect(page.getByTestId("pub-crown")).toContainText("Price Scout crown: Sam");
  await expect(page.getByTestId("pub-crown")).toContainText("Recognition only.");
  await page.route(/\/rest\/v1\/rpc\/pub_crown/, (route) => route.fulfill({ json: [{ name: "Sam", is_me: true }] }));
  await page.reload();
  await expect(page.getByTestId("pub-crown")).toContainText("Price Scout crown: you");
  await context.close();
});

test("Me › Settings: Show me with a pub crown starts on, switches off and back on (saved on the server)", async ({ browser }) => {
  const { context, page } = await signedIn(browser);
  await page.goto("#/account/settings");
  const box = page.getByTestId("settings-crown");
  const toggle = box.getByRole("switch", { name: "Show me with a pub crown" });
  await expect(toggle).toBeChecked();
  const off = page.waitForResponse(/\/rpc\/set_crown_shown/);
  await toggle.click({ force: true });
  expect((await off).request().postDataJSON()).toEqual({ p_shown: false });
  await expect(toggle).not.toBeChecked();
  await page.reload();
  await expect(page.getByTestId("settings-crown").getByRole("switch")).not.toBeChecked();
  const on = page.waitForResponse(/\/rpc\/set_crown_shown/);
  await page.getByTestId("settings-crown").getByRole("switch").click({ force: true });   // back on, so the next run starts the same
  expect((await on).request().postDataJSON()).toEqual({ p_shown: true });
  await page.reload();
  await expect(page.getByTestId("settings-crown").getByRole("switch")).toBeChecked();
  await context.close();
});

test("signed out: no crown switch in Settings", async ({ browser }) => {
  const { context, page } = await guest(browser);
  await page.goto("#/account/settings");
  await expect(page.getByTestId("settings-about")).toBeVisible();
  await expect(page.getByTestId("settings-crown")).toHaveCount(0);
  await context.close();
});

test("the map: a crowned pub's pin has a small crown, filled when it's yours, and its spoken label says so", async ({ browser, request }) => {
  // The real server answers pub_crowns for guests (46b, 20 Dec), with no names
  const real = await request.post(`${testUrl}/rest/v1/rpc/pub_crowns`, { headers: { apikey: testKey, "Content-Type": "application/json" }, data: {} });
  expect(real.status()).toBe(200);
  for (const row of await real.json()) expect(Object.keys(row).sort()).toEqual(["is_me", "pub_id"]);

  const lamp = pubId("The Lamplighter (test)");
  for (const [who, mine] of [["guest", false], ["A", true]] as const) {
    const s = who === "guest" ? await guest(browser) : await signedIn(browser);
    await s.page.route(/\/rest\/v1\/rpc\/pub_crowns/, (route) => route.fulfill({ json: [{ pub_id: lamp, is_me: mine }] }));
    await s.page.goto("#/map");
    const map = s.page.getByRole("region", { name: "Map of London pubs" });
    await expect(map.locator(".map-bubble, .map-pint").first()).toBeVisible({ timeout: 20_000 });
    await s.page.getByRole("button", { name: "Filters" }).click();
    await s.page.getByRole("dialog", { name: "Filters" }).getByRole("button", { name: /Beer garden/ }).click();
    await s.page.getByRole("dialog", { name: "Filters" }).getByRole("button", { name: /^Show \d+ pubs?$/ }).click();
    const pin = map.locator(".map-pint");
    await expect(pin).toHaveCount(1, { timeout: 15_000 });
    await expect(pin).toHaveAttribute("aria-label", mine ? /The Lamplighter \(test\).*, your Price Scout crown$/ : /The Lamplighter \(test\).*, Price Scout crown$/);
    await expect(pin.locator(".map-crown")).toHaveCount(1);
    await expect(pin.locator(".map-crown.mine")).toHaveCount(mine ? 1 : 0);
    await mapIdle(s.page);
    mkdirSync(SHOTS, { recursive: true });
    const box = (await pin.boundingBox())!;
    await s.page.screenshot({ path: `${SHOTS}/map-pin-${mine ? "yours" : "someone-else"}.png`, clip: { x: box.x - 24, y: box.y - 24, width: box.width + 48, height: box.height + 48 } });
    await s.context.close();
  }
});

test("screenshots: Popular near you, the crown and its switch, light and dark", async ({ browser }) => {
  mkdirSync(SHOTS, { recursive: true });
  const lamp = pubId("The Lamplighter (test)");
  const all = JSON.parse(testValue("select json_agg(id order by id) from pubs where name like '%(test)%'")) as number[];
  for (const scheme of ["light", "dark"] as const) {
    const g = await guest(browser, scheme);
    await g.page.route(/\/rest\/v1\/rpc\/popular_pubs/, (route) => route.fulfill({ json: all.slice(0, 3).map((id, i) => ({ pub_id: id, people: 9 - i * 2 })) }));
    await g.page.route(/\/rest\/v1\/rpc\/pub_crown/, (route) => route.fulfill({ json: [{ name: "Sam", is_me: false }] }));
    await g.page.goto("#/home");
    await g.page.getByTestId("popular-near-you").screenshot({ path: `${SHOTS}/popular-${scheme}.png` });
    await g.page.goto(`#/prices/pub/${lamp}`);
    await g.page.getByTestId("pub-crown").screenshot({ path: `${SHOTS}/crown-${scheme}.png` });
    await g.context.close();

    const s = await signedIn(browser, scheme);
    await s.page.goto("#/account/settings");
    await s.page.getByTestId("settings-crown").screenshot({ path: `${SHOTS}/setting-${scheme}.png` });
    await s.context.close();
  }
});
