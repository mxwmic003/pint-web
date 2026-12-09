import { test } from "@playwright/test";
import { signIn } from "./helpers";

// Design K screenshots (K_SHOTS=1 npx playwright test --project=shots): Welcome, Home, Market and Wallet at 390 px,
// light and dark, reduced motion on and off. Not part of the normal suite. Saved to e2e/results/k-shots/.
const MAIN = [["welcome", "#/welcome"], ["home", "#/home"], ["market", "#/market"], ["wallet", "#/wallet"]] as const;
// K_EXTRA=1 also shoots other screens (light, motion only) to check the reskin didn't break them
const EXTRA = [["me", "#/account"], ["explore", "#/explore"], ["portfolio", "#/market/portfolio"], ["plan", "#/crawl/plan"],
               ["pub", "#/prices/pub/1"], ["friends", "#/friends"], ["drink", "#/market/drink/Guinness"]] as const;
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
          await page.goto(url);
          await page.waitForLoadState("networkidle");
          await page.waitForTimeout(2500);
          await page.screenshot({ path: `${process.env.K_OUT ?? "e2e/results/k-shots"}/${name}-${scheme}-${motion}.png`, fullPage: false });
        });
      }
    });
  }
}
