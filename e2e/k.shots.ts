import { test } from "@playwright/test";
import { signIn } from "./helpers";

// Design K screenshots (K_SHOTS=1 npx playwright test --project=shots): Welcome, Home, Market and Wallet at 390 px,
// light and dark, reduced motion on and off. Not part of the normal suite. Saved to e2e/results/k-shots/.
const MAIN = [["welcome", "#/welcome"], ["home", "#/home"], ["market", "#/market"], ["wallet", "#/wallet"]] as const;
// K_EXTRA=1 also shoots other screens (light, motion only) to check the reskin didn't break them
const EXTRA = [["me", "#/account"], ["explore", "#/explore"], ["portfolio", "#/market/portfolio"], ["plan", "#/crawl/plan"],
               ["pub", "#/prices/pub/165"], ["friends", "#/friends"], ["drink", "#/market/drink/Guinness"], ["map", "#/map"], ["mugs", "#/map"], ["bounty", "#/map"], ["newcity", "#/home"], ["picker", "#/prices/report"], ["noprice", "#/prices"], ["about", "#/account/about"], ["invite", "list-your-prices.html"], ["claim", "#/prices"], ["outside", "#/map"], ["passport", "#/account/passport"], ["month", "#/account/month"]] as const;
const SCREENS: readonly (readonly [string, string])[] = process.env.K_EXTRA ? EXTRA : MAIN;
const only = process.env.K_ONLY?.split(",");

for (const scheme of ["light", "dark"] as const) {
  for (const motion of ["motion", "reduced"] as const) {
    test.describe(`${scheme} ${motion}`, () => {
      test.use({ viewport: { width: 390, height: 844 }, colorScheme: scheme, reducedMotion: motion === "reduced" ? "reduce" : "no-preference" });
      for (const [name, url] of SCREENS) {
        if (only && !only.includes(name)) continue;
        test(name, async ({ page }) => {
          if (name !== "welcome") await page.addInitScript(() => { try { localStorage.setItem("welcomeDone", "true"); localStorage.setItem("installHintDismissed", "1"); } catch { /* */ } });
          if (name !== "welcome") await signIn(page, "A");   // each shot signs in itself: a shared saved session gets used up mid-run
          // Bounty ×2 (13 Dec, PARITY gap 10): Cape Town at street level by Long Street Bar (unpriced in the seed)
          if (name === "outside") {   // 13 Dec: Find me in London from Cape Town says so, and the map stays on London
            await page.context().grantPermissions(["geolocation"]);
            await page.context().setGeolocation({ latitude: -33.9235, longitude: 18.416 });
          }
          if (name === "bounty") {
            await page.context().grantPermissions(["geolocation"]);
            await page.context().setGeolocation({ latitude: -33.9235, longitude: 18.416 });
          }
          if (["bounty", "newcity", "picker", "noprice"].includes(name)) {   // Cape Town (13 Dec: gaps 10–12)
            await page.goto("#/prices");
            await page.getByTestId("city-chip").first().getByRole("combobox", { name: "City" }).selectOption("cape-town");
          }
          if (name === "outside") {   // London on the chip (A's city is saved per person, so set it every time)
            await page.goto("#/prices");
            await page.getByTestId("city-chip").first().getByRole("combobox", { name: "City" }).selectOption("london");
          }
          await page.goto(url);
          await page.waitForLoadState("networkidle");
          if (name === "noprice") {   // Long Street Bar (unpriced in the seed): the pub page's empty state
            await page.getByLabel("Search pubs by name").fill("Long Street");
            await page.getByRole("link", { name: /^Long Street Bar/ }).click();
            await page.getByTestId("no-price-yet").scrollIntoViewIfNeeded();
          }
          if (name === "claim") {   // Claim your bar (44c): Long Street Bar, not on Pint Trader
            await page.getByTestId("city-chip").first().getByRole("combobox", { name: "City" }).selectOption("cape-town");
            await page.getByLabel("Search pubs by name").fill("Long Street");
            await page.getByRole("link", { name: /^Long Street Bar/ }).click();
            await page.getByTestId("claim-bar-link").click();
            await page.getByTestId("claim-role").scrollIntoViewIfNeeded();   // the fields, side by side (14 Dec)
          }
          if (name === "outside") { await page.getByRole("button", { name: "Find me" }).click(); await page.getByTestId("map-outside-city").waitFor(); }
          if (name === "bounty") { await page.getByRole("button", { name: "Find me" }).click(); await page.locator(".map-pint-bounty").first().waitFor(); }
          // the map's beer mugs (11 Dec): tap clusters until single pubs show
          if (name === "mugs") for (let i = 0; i < 4 && (await page.locator(".map-pint").count()) === 0; i++) {
            await page.locator(".map-mug-cluster").first().click();
            await page.waitForTimeout(1800);
          }
          await page.waitForTimeout(2500);
          await page.screenshot({ path: `${process.env.K_OUT ?? "e2e/results/k-shots"}/${name}-${scheme}-${motion}.png`, fullPage: false });
        });
      }
    });
  }
}

// The departures-board name mid-flip (light, motion): Home a moment after it opens, before the tiles have landed
test.describe("flapping", () => {
  test.use({ viewport: { width: 390, height: 844 }, colorScheme: "light", reducedMotion: "no-preference" });
  test("home mid-flip", async ({ page }) => {
    test.skip(!!process.env.K_EXTRA || (!!only && !only.includes("home")));
    await page.addInitScript(() => { try { localStorage.setItem("welcomeDone", "true"); localStorage.setItem("installHintDismissed", "1"); } catch { /* */ } });
    await signIn(page, "A");
    await page.goto("#/home");
    await page.getByTestId("flap-text").first().waitFor();
    await page.waitForTimeout(450);
    await page.screenshot({ path: `${process.env.K_OUT ?? "e2e/results/k-shots"}/home-mid-flip.png`, clip: { x: 0, y: 0, width: 390, height: 120 } });
  });
});
