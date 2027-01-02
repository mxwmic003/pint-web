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
  expect(sent.filter((u) => /rpc\/(sim_(trade|join|place|cancel|order)|place_order|cancel_order)(\?|$)/.test(u))).toEqual([]);
});

test("the assistant for guests: an are-you-human check, an answer, the count, then Sign up for more", async ({ page }) => {
  await page.goto("#/home/ask");
  const box = page.getByTestId("assistant-guest");
  await expect(box).toContainText("Try it without an account: 3 questions a day.");
  await expect(box.getByRole("button", { name: "Find a pub" })).toBeVisible();
  await expect(box.getByRole("button", { name: "Plan my night" })).toHaveCount(0);   // guests: the two jobs the server takes
  await box.getByTestId("assistant-field").fill("somewhere with a beer garden");
  await expect(box.getByTestId("assistant-ask")).toBeEnabled({ timeout: 20_000 });  // Turnstile's test key passes
  // Chat 2's answer as written in the contract (inbox 30 Dec 17:00): the function lives on Chat 2's guest-demo branch and
  // isn't always running on TEST, so the browser side is checked against the contract (the real call: see HANDOVER)
  await page.route(/functions\/v1\/assistant-guest/, (route) => route.fulfill({ status: 200, json: {
    text: "The Brass Compass (test) has a beer garden.", pubs: [{ id: 1, name: "The Brass Compass (test)", area: "Test" }],
    prices: [], source: "fallback", job: "find_pub", left: 2 } }));
  const sent = page.waitForRequest(/functions\/v1\/assistant-guest/);
  await box.getByTestId("assistant-ask").click();
  const body = (await sent).postDataJSON();
  expect(Object.keys(body).sort()).toEqual(expect.arrayContaining(["browser", "city", "job", "text", "turnstile"]));
  expect(body.browser).toMatch(/^[A-Za-z0-9-]{16,64}$/);
  await expect(box.getByTestId("assistant-answer")).not.toBeEmpty({ timeout: 30_000 });
  await expect(box.getByTestId("assistant-left")).toHaveText(/^[12] questions? left today\.$/);

  // the daily limit (the server's own words), stood in so the test doesn't use up this address's questions
  await page.unroute(/functions\/v1\/assistant-guest/);
  await page.route(/functions\/v1\/assistant-guest/, (route) => route.fulfill({ status: 429,
    json: { error: "You've used today's 3 free questions. Sign up to ask more.", reason: "browser" } }));
  await expect(box.getByTestId("assistant-ask")).toBeEnabled({ timeout: 20_000 });
  await box.getByTestId("assistant-ask").click();
  await expect(box.getByTestId("assistant-problem")).toHaveText("You've used today's 3 free questions. Sign up to ask more.");
  await expect(box.getByTestId("assistant-sign-up")).toHaveAttribute("href", "#/account?create=1");
  await expect(box.getByTestId("assistant-field")).toHaveCount(0);
});

test("the real guest assistant on TEST (the plain answer: TEST has no Claude key by design)", async ({ page }) => {
  await page.goto("#/home/ask");
  const box = page.getByTestId("assistant-guest");
  await box.getByTestId("assistant-field").fill("somewhere with a beer garden");
  await expect(box.getByTestId("assistant-ask")).toBeEnabled({ timeout: 20_000 });
  const res = page.waitForResponse(/functions\/v1\/assistant-guest/);
  await box.getByTestId("assistant-ask").click();
  const r = await res;
  if (r.status() === 429) {   // this address used its 20 questions today on TEST: the server's own words, then Sign up for more
    await expect(box.getByTestId("assistant-problem")).not.toBeEmpty();
    return;
  }
  expect(r.status()).toBe(200);
  await expect(box.getByTestId("assistant-answer")).not.toBeEmpty({ timeout: 30_000 });
  await expect(box.getByTestId("assistant-left")).toHaveText(/^[012] questions? left today\.$/);
});
