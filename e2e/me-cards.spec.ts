import { test, expect } from "@playwright/test";
import { authFile } from "./helpers";

// 9 Dec feedback (Michael): on Me, every panel that opens something is ONE tappable card: no underlined words (not
// even after a tap, when a phone's "hover" sticks), the chevron on the right, and a press when tapped. Reads only.
test.use({ storageState: authFile("A") });

test("Me: each panel is one card link with a chevron on the right and no underlined words", async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("welcomeDone", "true"); localStorage.setItem("installHintDismissed", "1"); } catch { /* */ } });
  await page.goto("#/account");
  const cards = page.locator("a.me-card");
  await expect(cards.first()).toBeVisible();
  const count = await cards.count();
  expect(count).toBeGreaterThanOrEqual(4);
  for (let i = 0; i < count; i++) {
    const card = cards.nth(i);
    await card.hover();                                                // a phone keeps this "hover" after a tap
    const look = await card.evaluate((a) => {
      const underlined = [a, ...a.querySelectorAll("*")].some((e) => getComputedStyle(e).textDecorationLine.includes("underline"));
      const chev = a.querySelector(".chev")!.getBoundingClientRect(), box = a.getBoundingClientRect();
      return { underlined, chevOnRight: box.right - chev.right < 40 };
    });
    expect(look.underlined, `card ${i} has underlined text`).toBe(false);
    expect(look.chevOnRight, `card ${i}'s chevron is on the right`).toBe(true);
  }
  // the whole card is the link: tapping its description (not its title) opens the page
  await page.locator("a.me-card", { hasText: "Pint passport" }).getByText("A stamp for every pub").tap();
  await expect(page).toHaveURL(/#\/account\/passport$/);
});
