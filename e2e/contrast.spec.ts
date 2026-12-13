import { test, expect, devices, type Page } from "@playwright/test";
import { authFile, testValue } from "./helpers";
import { contrastFails, describeFails } from "./contrast";

// Contrast on every screen (Michael, 13 Dec: "Sign in to rate" was white on white). WCAG AA: 4.5:1 for normal text,
// 3:1 for large text. Both looks (lager light, stout dark), signed out and signed in, London and Cape Town.
// axe-core checks every route; the screens below also get the pixel check (text over glass, under the tab bar).
// Any pair below AA fails the run. The colour tokens themselves are checked in src/lib/kContrast.test.ts (npm test).
const EVERY = ["#/welcome", "#/home", "#/home/ask", "#/explore", "#/prices", "#/prices/pub/165", "#/prices/pub/178",
  "#/prices/report", "#/prices/best", "#/map", "#/market", "#/market/drink/Guinness", "#/market/buy", "#/market/pubs",
  "#/market/pubs/Guinness", "#/market/where/Guinness", "#/market/portfolio", "#/market/news", "#/market/auctions",
  "#/market/stats", "#/wallet", "#/account", "#/account/settings", "#/account/preferences", "#/account/about",
  "#/account/ratings", "#/account/passport", "#/account/price-scout", "#/account/month", "#/account/crawls",
  "#/crawl/plan", "#/friends", "#/friends/add", "#/friends/code", "#/friends/privacy", "#/friends/check-ins",
  "#/friends/check-in", "#/nowhere"];
const CLAIM = "#/claim";   // Claim your bar (44c) at Long Street Bar CPT (test), which isn't on Pint Trader: looked up below
const SIGNED_OUT_ONLY = ["#/account?create=1", "#/reset-password", CLAIM];
const SIGNED_IN_ONLY = [CLAIM, "#/friends/ious", "#/friends/seat", "#/account/pubs", "#/account/work", "#/account/two-step"];
// the pixel check (slower): the screens people see most, and the tab bar floating over them
const PIXELS = new Set(["#/home", "#/explore", "#/prices", "#/prices/pub/165", "#/map", "#/account", "#/account/settings", "#/friends"]);

let claimRoute: string | null = null;
const real = (route: string) => route !== CLAIM ? route
  : (claimRoute ??= `#/prices/pub/${testValue("select id from pubs where name = 'Long Street Bar CPT (test)'")}/claim`);

async function sweep(page: Page, routes: string[]) {
  for (const route of routes) {
    await page.goto(real(route));
    // some screens keep asking the server (live prices), so don't wait for the network to go quiet for long
    await page.waitForLoadState("networkidle", { timeout: 3_000 }).catch(() => {});
    await page.waitForTimeout(500);
    const fails = await contrastFails(page, { pixels: PIXELS.has(route) });
    expect.soft(fails, `${route}\n${describeFails(fails)}`).toEqual([]);
  }
}

for (const scheme of ["light", "dark"] as const) {
  test.describe(`contrast, ${scheme === "light" ? "lager (light)" : "stout (dark)"}`, () => {
    test.describe.configure({ timeout: 480_000 });
    test.use({ colorScheme: scheme, reducedMotion: "reduce" });

    for (const city of ["london", "cape-town"] as const) {
      test(`signed out, ${city === "london" ? "London" : "Cape Town"}: every screen meets AA`, async ({ page }) => {
        await page.goto("#/prices");
        await page.getByTestId("city-chip").first().getByRole("combobox", { name: "City" }).selectOption(city);
        await sweep(page, [...EVERY, ...SIGNED_OUT_ONLY]);
      });
    }

    // Signed in as A in London only: a person's city is saved on the server, and other tests running alongside use A
    test("signed in (A), London: every screen meets AA", async ({ browser }) => {
      const context = await browser.newContext({ ...devices["iPhone 15"], colorScheme: scheme, reducedMotion: "reduce", storageState: authFile("A") });
      const page = await context.newPage();
      await sweep(page, [...EVERY, ...SIGNED_IN_ONLY]);
      await context.close();
    });

    test("the owner's screens (OWNER) meet AA", async ({ browser }) => {
      const context = await browser.newContext({ ...devices["iPhone 15"], colorScheme: scheme, reducedMotion: "reduce", storageState: authFile("OWNER") });
      const page = await context.newPage();
      await sweep(page, ["#/account/pubs", "#/account/pubs/165", "#/account/pubs/165/team", "#/account/pubs/165/report", "#/admin"]);
      await context.close();
    });
  });
}
