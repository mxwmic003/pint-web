import { test, expect, devices } from "@playwright/test";

// The first 30 seconds for a stranger on a phone (Michael, 30 Dec): a short hook over the map, one tap to "Explore pubs
// near me" with no sign-up (the map finds you; the location never leaves the browser), and "Try the market" for guests
// with practice credits kept in this browser only (nothing saved on the server).
test.use({ ...devices["iPhone 15"] });
const NEAR = { latitude: 51.5131, longitude: -0.1246 };   // Covent Garden

test("first visit: the hook, one tap to Explore pubs near me, the map finds you, nothing sent", async ({ browser }) => {
  const context = await browser.newContext({ ...devices["iPhone 15"], geolocation: NEAR, permissions: ["geolocation"] });
  const page = await context.newPage();
  const sent: string[] = [];
  page.on("request", (r) => sent.push(r.url() + " " + (r.postData() ?? "")));
  await page.goto("./");
  await expect(page).toHaveURL(/#\/welcome$/);
  await expect(page.getByTestId("welcome-hook").locator("li")).toHaveText(["Find the cheapest pint near you", "Rate a pint by pouring", "Trade pints for fun"]);
  await expect(page.getByRole("button", { name: "Explore pubs near me" })).toBeVisible();
  await expect(page.getByText("No sign-up needed. Your location stays on your phone.")).toBeVisible();
  // nothing empty on the first screen: Popular near you shows real rows, or isn't there at all
  const popular = page.getByTestId("popular-near-you");
  if (await popular.count()) await expect(popular.getByTestId("popular-row").first()).toBeVisible();
  await page.getByRole("button", { name: "Explore pubs near me" }).click();
  await expect(page).toHaveURL(/#\/map$/);
  await expect(page.locator(".maplibregl-canvas")).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => page.evaluate(() => localStorage.getItem("welcomeDone"))).toBe("true");
  for (const s of sent) expect(s, "the location never leaves the browser").not.toMatch(/51\.513|-0\.124/);
  await context.close();
});

test("Try the market as a guest: real practice prices, credits in this browser only", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (r) => sent.push(r.url()));
  await page.goto("#/market");
  await page.getByTestId("try-market-link").click();
  await expect(page).toHaveURL(/#\/market\/try$/);
  await expect(page.getByTestId("try-cash")).toHaveText("PC 100.00");
  const row = page.getByTestId("try-row").filter({ hasText: "Guinness" }).first();
  await expect(row).toBeVisible();
  const price = Number((await row.locator(".mono").first().innerText()).replace("PC ", ""));
  await row.getByRole("button", { name: /^Buy 1 Guinness/ }).click();
  await expect(page.getByTestId("try-toast").first()).toContainText("Bought 1 Guinness");
  await expect(page.getByTestId("try-cash")).toHaveText(`PC ${(100 - price).toFixed(2)}`);
  await expect(page.getByTestId("try-holdings")).toContainText("Guinness");
  await page.reload();                                        // kept in this browser
  await expect(page.getByTestId("try-holdings")).toContainText("Guinness");
  await page.getByTestId("try-row").filter({ hasText: "Guinness" }).first().getByRole("button", { name: /^Sell 1 Guinness/ }).click();
  await expect(page.getByTestId("try-holdings")).toHaveCount(0);
  await expect(page.getByTestId("try-sign-up")).toHaveAttribute("href", "#/account?create=1");
  // nothing traded on the server: only the market's prices were read
  expect(sent.filter((u) => /rpc\/sim_(?!market\b)/.test(u))).toEqual([]);
});
