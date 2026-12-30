import { test, expect, devices } from "@playwright/test";

// "Pint Trader is taking a short break" (Michael, 30 Dec): when the server can't be reached the visitor sees a friendly
// page, never a broken one; one failed check isn't enough; it comes back by itself once the server answers.
test.use({ ...devices["iPhone 15"] });

test("server down: the short-break page, then back when it answers", async ({ page }) => {
  let down = true;
  await page.route(/\/auth\/v1\/health/, (route) => down ? route.abort("connectionrefused") : route.continue());
  await page.goto("#/prices");
  const breakPage = page.getByTestId("break-page");
  await expect(breakPage).toBeVisible({ timeout: 20_000 });
  await expect(breakPage.getByRole("heading", { level: 1 })).toHaveText("Pint Trader is taking a short break");
  await expect(breakPage).toContainText("We'll be back soon.");
  down = false;
  await breakPage.getByRole("button", { name: "Try again" }).click();
  await expect(breakPage).toHaveCount(0);
  await expect(page.locator("ul.rows li").first()).toBeVisible();
});

test("one failed check is a blip: no break page", async ({ page }) => {
  let fails = 1;
  await page.route(/\/auth\/v1\/health/, (route) => fails-- > 0 ? route.abort("connectionrefused") : route.continue());
  await page.goto("#/prices");
  await expect(page.locator("ul.rows li").first()).toBeVisible();
  await page.waitForTimeout(4_000);
  await expect(page.getByTestId("break-page")).toHaveCount(0);
});
