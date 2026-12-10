import { test, expect } from "@playwright/test";
import { personOnIPhone } from "./helpers";

// Your month (33a, on the test project): private, no share button, units always with the NHS guide.
test("Me > Your month: exploring, money, practice and units with the NHS guide; nothing to share", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  await page.goto("#/account");
  await page.getByTestId("account-month").click();
  await expect(page.getByRole("heading", { level: 1, name: "Your month" })).toBeVisible();
  await expect(page.getByTestId("month-pubs")).toHaveText(/^\d+$/);
  await expect(page.getByTestId("month-units")).toHaveText(/^\d+$/);                       // KYourMonth tiles: drinks, units, spent
  await expect(page.getByTestId("month-spent")).toHaveText(/^(£\d+(\.\d\d)?|–)$/);
  await expect(page.getByRole("region", { name: "Drinks by day" })).toBeVisible();
  await expect(page.getByText(/^An estimate from pints redeemed through Pint Trader only\. .*NHS/)).toBeVisible();
  await expect(page.getByTestId("practice-tag")).toBeVisible();
  await expect(page.getByRole("button", { name: /share/i })).toHaveCount(0);
  await page.getByLabel("Month").selectOption({ index: 1 });
  await expect(page.getByTestId("month-pubs")).toHaveText(/^\d+$/);
  await context.close();
});
