import { test, expect } from "@playwright/test";
import { findMe, openForYou, personOnIPhone } from "./helpers";

// Progression (46a): the picks appear once the app knows your taste a little; these tests switch them on early in
// Settings › Features (kept in the browser), as the app's UI tests do
const PICKS_ON = () => localStorage.setItem("feature.pints_you_like", "on");

// For you and Ask (the app's item 11): picks worked out in the browser from preferences kept there; asking sends only
// the words typed (signed in), never the location or the taste. parse-search is answered here (no AI cost).
const AT_SCOUTS_REST = { latitude: 51.50735, longitude: -0.1279 };
const LIKES_ALE = () => localStorage.setItem("preferences", JSON.stringify({ uses: [], drinks: ["Ale"], vibes: [], homeArea: "" }));

test("For you: a pick with Why this?, and Not for me hides it", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "B", { geolocation: AT_SCOUTS_REST, permissions: ["geolocation"] });
  await context.addInitScript(PICKS_ON);
  await context.addInitScript(LIKES_ALE);
  await openForYou(page);
  await findMe(page);
  const card = page.getByRole("region", { name: "Picks for you" });
  const pick = card.getByTestId("for-you-pick").first();
  await expect(pick).toBeVisible();
  await pick.getByRole("button", { name: "Why this?" }).click();
  await expect(pick.getByTestId("why-this")).toHaveText(/^You like Ale( · .+)? · \d+ min walk$/);
  await expect(card).toContainText("Nothing about your taste is sent anywhere.");
  const name = await pick.locator("strong").innerText();
  await pick.getByRole("button", { name: "Not for me" }).click();
  await expect(card.getByText(name, { exact: true })).toHaveCount(0);
  await context.close();
});

test("Ask, signed in: only the words go to parse-search, and the results say who understood them", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A", { geolocation: AT_SCOUTS_REST, permissions: ["geolocation"] });
  await context.addInitScript(PICKS_ON);
  let body: unknown = null;
  await page.route("**/functions/v1/parse-search", async (route) => {
    body = route.request().postDataJSON();
    await route.fulfill({ json: { query: { drink: "London Pride", drink_type: "Ale", max_price: 10, features: [], area: null, open_now: false, sort: "cheapest", summary: "London Pride under £10" } } });
  });
  await page.goto("#/home/ask");
  await expect(page.getByText("Only the words you type go to Pint Trader's AI (signed in, never your location).")).toBeVisible();
  await page.getByRole("button", { name: "📍 Search near me" }).click();
  await page.getByLabel("Ask in plain English").fill("cheap london pride");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  const results = page.getByRole("region", { name: "Results" });
  await expect(results).toContainText("London Pride under £10");
  await expect(results.getByRole("link", { name: /The Scout's Rest \(test\)/ })).toBeVisible();
  await expect(results.getByTestId("understood-by")).toHaveText("Understood by Pint Trader's AI (Claude).");
  expect(body).toEqual({ text: "cheap london pride", city: "london" });

  // The same words again in this visit: answered in the browser, not sent again
  const calls: string[] = [];
  page.on("request", (r) => { if (r.url().includes("parse-search")) calls.push(r.url()); });
  await page.getByLabel("Ask in plain English").fill("Cheap  London Pride");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(results).toContainText("London Pride under £10");
  expect(calls).toEqual([]);

  // Today's searches used up (20 a day): the server's words, and it still searches without AI
  await page.unroute("**/functions/v1/parse-search");
  await page.route("**/functions/v1/parse-search", (route) => route.fulfill({ status: 429, json: { error: "That's today's AI searches used up. The filters still work." } }));
  await page.getByLabel("Ask in plain English").fill("ale");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("That's today's AI searches used up. The filters still work.");
  await expect(results.getByTestId("understood-by")).toHaveText("Understood in this browser.");
  await context.close();
});

test("Ask as a guest: understood in the browser, nothing sent", async ({ page }) => {
  let called = false;
  await page.route("**/functions/v1/parse-search", (route) => { called = true; return route.abort(); });
  await page.goto("#/home/ask");
  await expect(page.getByText("Understood in this browser: nothing you type is sent anywhere.")).toBeVisible();
  await page.getByLabel("Ask in plain English").fill("ale under £10");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByTestId("understood-by")).toHaveText("Understood in this browser.");
  expect(called).toBe(false);
});

test("the Ask bubble: bottom right on the Explore list, opens Ask in a sheet, never covers the page's last content", async ({ page }) => {
  await page.goto("#/prices");                                      // the list (Home is the map now, which has its own buttons)
  const bubble = page.getByRole("button", { name: "Ask Pint Trader" });
  await expect(bubble).toBeVisible();
  // scrolled to the bottom, the last thing on the page ends above the bubble
  // (the page loads on demand and its list arrives after the bubble, so scroll and measure until the bottom settles)
  await expect.poll(async () => {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const last = await page.locator("main > div > *").last().boundingBox();
    const b = await bubble.boundingBox();
    return last && b ? last.y + last.height - b.y : 1;
  }).toBeLessThanOrEqual(0);
  await bubble.click();
  const sheet = page.getByRole("dialog", { name: "Ask" });
  await expect(sheet.getByLabel("Ask in plain English")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await page.goto("#/map");
  await expect(page.getByRole("button", { name: "Ask Pint Trader" })).toHaveCount(0);
});

test("Ask: nothing matches everything, so it leaves one filter out and says which; the city goes with the words", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A", { geolocation: AT_SCOUTS_REST, permissions: ["geolocation"] });
  await context.addInitScript(PICKS_ON);
  let body: Record<string, unknown> = {};
  await page.route("**/functions/v1/parse-search", async (route) => {
    body = route.request().postDataJSON();
    await route.fulfill({ json: { query: { drink: "London Pride", drink_type: "Ale", max_price: null, features: ["karaoke"], area: null, open_now: false, sort: "none", summary: "London Pride · karaoke" } } });
  });
  await page.goto("#/home/ask");
  await page.getByRole("button", { name: "📍 Search near me" }).click();
  await page.getByLabel("Ask in plain English").fill("london pride with karaoke");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByTestId("relaxed")).toHaveText(/^Nothing matched everything, so I left out: karaoke\.$/);
  await expect(page.getByRole("region", { name: "Results" }).getByRole("link", { name: /The Scout's Rest \(test\)/ })).toBeVisible();
  expect(body).toEqual({ text: "london pride with karaoke", city: "london" });
  await context.close();
});
