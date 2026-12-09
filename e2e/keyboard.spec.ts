import { test, expect } from "@playwright/test";

// On a phone, typing in a field hides the floating tab bar (it would ride up with the keyboard and cover the form),
// and it comes back when you leave the field (9 Dec, the same as the app). Visitor only.
test("the tab bar steps aside while you type, and comes back after", async ({ page }) => {
  await page.goto("#/account");
  const bar = page.getByRole("navigation", { name: "Main" });
  await expect(bar).toBeVisible();
  await page.getByLabel("Email").focus();
  await expect(bar).toBeHidden();
  await page.getByLabel("Email").blur();
  await expect(bar).toBeVisible();
});
