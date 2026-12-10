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
  await page.locator("a.me-card", { hasText: "Pint passport" }).locator(".muted").tap();
  await expect(page).toHaveURL(/#\/account\/passport$/);
});

// KMe (k-reference-2): initials, your name, three tiles, and each card says what's in it
test("Me: initials, name and the pubs / prices / points tiles; cards carry a live summary", async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem("welcomeDone", "true"); } catch { /* */ } });
  await page.goto("#/account");
  await expect(page.locator(".k-avatar")).toHaveText(/^[A-Z?]{1,2}$/);
  await expect(page.locator(".k-tile-stat")).toHaveCount(3);
  await expect(page.locator(".k-tile-stat").nth(2)).toContainText("Points");
  await expect(page.locator(".k-tile-stat .k-ts-value").nth(2)).toHaveText(/^(\d+(\.\d)?k?|–)$/);
  await expect(page.getByTestId("account-passport")).toContainText(/\d+ stamps? · \d+ areas?/);
  await expect(page.getByRole("link", { name: /Add to Home Screen/ })).toHaveAttribute("href", "#/account/settings");
});
