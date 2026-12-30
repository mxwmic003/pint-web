import { test, expect, devices, type Browser } from "@playwright/test";
import { mkdirSync } from "node:fs";

// Michael's pre-show check (20 Dec): what someone new sees on a phone, first visit, as a guest: the welcome, then Home,
// with today's navigation and the new one (it goes live with this release), light and dark. Full-page screenshots to
// read through, and nothing test-only on screen.
const SHOTS = "design/k-screenshots/preshow-20dec";

async function newcomer(browser: Browser, scheme: "light" | "dark", newNav: boolean) {
  const context = await browser.newContext({ ...devices["iPhone 15"], colorScheme: scheme });
  if (newNav) await context.addInitScript(() => localStorage.setItem("newNav", "1"));
  return { context, page: await context.newPage() };
}

test("first visit on a phone: the welcome, Explore pubs near me, then the map (both navigations, light and dark)", async ({ browser }) => {
  mkdirSync(SHOTS, { recursive: true });
  for (const scheme of ["light", "dark"] as const) {
    for (const newNav of [false, true]) {
      const tag = `${newNav ? "newnav" : "nav"}-${scheme}`;
      const { context, page } = await newcomer(browser, scheme, newNav);
      await page.goto("./");
      await expect(page).toHaveURL(/#\/welcome$/);
      await page.waitForTimeout(2500);   // let the name finish its flip-in before the picture
      await page.screenshot({ path: `${SHOTS}/welcome-${tag}.png`, fullPage: true });
      await page.getByRole("button", { name: "Explore pubs near me" }).click();   // 30 Dec: replaces Continue as guest
      await expect(page).toHaveURL(/#\/(home|start|map)/);
      await page.waitForLoadState("networkidle");
      await page.screenshot({ path: `${SHOTS}/home-${tag}.png`, fullPage: true });
      if (newNav) {
        await page.getByTestId("nav-foryou-toggle").click();
        await expect(page.getByTestId("nav-foryou")).toBeVisible();
        await page.waitForTimeout(600);
        await page.screenshot({ path: `${SHOTS}/foryou-${tag}.png`, fullPage: true });
      }
      // Nothing test-only on screen (the test build's card line in Buy a pint is the only test text, and not here)
      const words = page.getByText(/\b(test mode|debug|lorem ipsum)\b/i);   // whole words: "Explore"+"Market" holds "lorem" (20 Dec)
      const hidden = await words.allTextContents();
      if (hidden.length) test.info().annotations.push({ type: "hidden text matched", description: hidden.join(" | ").slice(0, 300) });
      await expect(words.filter({ visible: true })).toHaveCount(0);
      await context.close();
    }
  }
});
