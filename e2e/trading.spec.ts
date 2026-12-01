import { test, expect } from "@playwright/test";
import { authFile } from "./helpers";

// Practice trading as test account A on the TEST project: open an account, buy and sell at the best price, a waiting
// order at my price that's then cancelled, the portfolio page, and "You bought" in live trades.
test.use({ storageState: authFile("A") });
test.describe.configure({ mode: "serial" });

test("open a practice account, buy and sell Guinness at the best price", async ({ page }) => {
  await page.goto("#/market");
  const join = page.getByRole("button", { name: "Start with £100 of Pint Credits" });
  await expect(join.or(page.getByText(/Cash £/))).toBeVisible();
  if (await join.isVisible()) await join.click();
  await expect(page.getByText("YOUR PRACTICE ACCOUNT")).toBeVisible();

  await page.getByRole("link", { name: /Guinness/ }).first().click();
  await expect(page.getByRole("heading", { name: "Guinness" })).toBeVisible();
  const holds = page.locator(".row-between", { hasText: "You hold" });

  await page.getByRole("button", { name: "One more" }).click();
  await page.getByRole("button", { name: "Buy 2 at best price" }).click();
  await expect(page.getByRole("status")).toHaveText("Bought Guinness at the best price ✓");
  await expect(holds).toContainText(/2 at avg £\d+\.\d\d/);

  await page.getByRole("group", { name: "Buy or sell" }).getByRole("button", { name: "Sell", exact: true }).click();
  await page.getByRole("button", { name: "One fewer" }).click();
  await expect(page.getByText(/Seller's fee/)).toBeVisible();
  await page.getByRole("button", { name: "Sell 1 at best price" }).click();
  await expect(page.getByRole("status")).toHaveText("Sold Guinness at the best price ✓");
  await expect(holds).toContainText(/^You hold1 at avg/);
});

test("a waiting order at my price, then cancel it", async ({ page }) => {
  await page.goto("#/market/drink/Guinness");
  await page.getByRole("group", { name: "Buy or sell" }).getByRole("button", { name: "Sell", exact: true }).click();
  await page.getByRole("group", { name: "Price" }).getByRole("button", { name: "My price" }).click();
  await page.getByLabel("Sell at least (£)").fill("19.00");
  await page.getByRole("button", { name: "Place order: sell 1 at £19.00" }).click();
  await expect(page.getByRole("status")).toHaveText("Your order is waiting in the book at £19.00.");

  const waiting = page.locator("section", { has: page.getByRole("heading", { name: "Your waiting orders" }) });
  await expect(waiting).toContainText("£19.00");
  await waiting.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("heading", { name: "Your waiting orders" })).toHaveCount(0);
});

test("portfolio: total value, allocation ring and trades", async ({ page }) => {
  await page.goto("#/market/portfolio");
  await expect(page.getByText("TOTAL VALUE")).toBeVisible();
  await expect(page.getByRole("img", { name: /^Allocation: .*Guinness \d+%/ })).toBeVisible();
  await expect(page.getByRole("img", { name: /Cash \d+%/ })).toBeVisible();
  const trades = page.locator("section", { has: page.getByRole("heading", { name: "Your trades" }) });
  await expect(trades).toContainText("Bought 2 Guinness");
  await expect(trades).toContainText("Sold 1 Guinness");
});

test("live trades show your own trade as You", async ({ page }) => {
  await page.goto("#/market");
  const feed = page.locator("section", { has: page.getByRole("heading", { name: "Live trades" }) });
  await expect(feed).toContainText(/You bought 2 Guinness/);
});
