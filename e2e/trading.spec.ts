import { test, expect } from "@playwright/test";
import { authFile } from "./helpers";

// Practice trading as test account A on the TEST project: open an account, buy and sell at the best price, a waiting
// order at my price that's then cancelled, the portfolio page, and "You bought" in live trades.
test.use({ storageState: authFile("A") });
test.describe.configure({ mode: "serial" });

test("open a practice account, buy and sell Guinness at the best price", async ({ page }) => {
  await page.goto("#/market");
  const join = page.getByRole("button", { name: "Start with 100 Pint Credits (PC)" });
  await expect(join.or(page.getByText(/Cash PC /))).toBeVisible();
  if (await join.isVisible()) await join.click();
  await expect(page.getByText("YOUR PRACTICE ACCOUNT")).toBeVisible();

  await page.getByRole("link", { name: /Guinness/ }).first().click();
  await expect(page.getByRole("heading", { name: "Guinness" })).toBeVisible();
  const holds = page.locator(".row-between", { hasText: "You hold" });
  // A may already hold some Guinness from earlier tests (e.g. an auction that hasn't settled): count from there
  await expect(holds).toBeVisible();
  await page.waitForLoadState("networkidle");   // the holding has arrived (it shows 0 until then)
  const before = Number((await holds.innerText()).match(/You hold\s*(\d+)/)?.[1] ?? 0);

  await page.getByRole("button", { name: "One more" }).click();
  await page.getByRole("button", { name: "Buy 2 at best price" }).click();
  await expect(page.getByRole("status")).toHaveText("Bought Guinness at the best price ✓");
  await expect(holds).toContainText(new RegExp(`^You hold\\s*${before + 2} at avg PC \\d+\\.\\d\\d`));

  await page.getByRole("group", { name: "Buy or sell" }).getByRole("button", { name: "Sell", exact: true }).click();
  await page.getByRole("button", { name: "One fewer" }).click();
  await expect(page.getByText(/Seller's fee/)).toBeVisible();
  await page.getByRole("button", { name: "Sell 1 at best price" }).click();
  await expect(page.getByRole("status")).toHaveText("Sold Guinness at the best price ✓");
  await expect(holds).toContainText(new RegExp(`^You hold\\s*${before + 1} at avg`));
});

test("a waiting order at my price, then cancel it", async ({ page }) => {
  await page.goto("#/market/drink/Guinness");
  await page.getByRole("group", { name: "Buy or sell" }).getByRole("button", { name: "Sell", exact: true }).click();
  await page.getByRole("group", { name: "Price" }).getByRole("button", { name: "My price" }).click();
  await page.getByLabel("Sell at least (PC)").fill("19.00");
  await page.getByRole("button", { name: "Place order: sell 1 at PC 19.00" }).click();
  await expect(page.getByRole("status")).toHaveText("Your order is waiting in the book at PC 19.00.");

  const waiting = page.locator("section", { has: page.getByRole("heading", { name: "Your waiting orders" }) });
  await expect(waiting).toContainText("PC 19.00");
  await waiting.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("heading", { name: "Your waiting orders" })).toHaveCount(0);
});

test("portfolio: total value, allocation ring and trades", async ({ page }) => {
  await page.goto("#/market/portfolio");
  await expect(page.getByText("TOTAL VALUE")).toBeVisible();
  await expect(page.getByRole("img", { name: /^Allocation: .*Stout \d+%/ })).toBeVisible(); // types first, like the app
  await expect(page.getByRole("img", { name: /Cash \d+%/ })).toBeVisible();
  const trades = page.locator("section", { has: page.getByRole("heading", { name: "Your trades" }) });
  await expect(trades).toContainText("Bought 2 Guinness");
  await expect(trades).toContainText("Sold 1 Guinness");
});

test("portfolio analysis drill-down: types first, then the drinks inside, and back (like the app)", async ({ page }) => {
  // A second type to hold: one Camden Hells (lager)
  await page.goto("#/market/drink/Camden%20Hells");
  await page.getByRole("button", { name: "Buy 1 at best price" }).click();
  await expect(page.getByRole("status")).toHaveText("Bought Camden Hells at the best price ✓");

  await page.goto("#/market/portfolio");
  const allocation = page.getByRole("region", { name: "Allocation" });
  await expect(allocation.getByRole("img", { name: /^Allocation: .*Stout \d+%.*Lager \d+%|^Allocation: .*Lager \d+%.*Stout \d+%/ })).toBeVisible();
  await expect(allocation.getByRole("img", { name: /Cash \d+%/ })).toBeVisible();
  await expect(allocation.getByText("types", { exact: true })).toBeVisible();
  await expect(allocation.getByText("Tap a type to see the drinks inside it.")).toBeVisible();

  // Tap the Stout slice's row: the ring redraws with the drinks inside, each with value and profit or loss
  await allocation.getByRole("button", { name: /^Stout \d+%: show its drinks$/ }).click();
  await expect(allocation.getByRole("heading", { name: "Allocation: Stout" })).toBeVisible();
  await expect(allocation.getByRole("img", { name: "Allocation: Guinness 100%" })).toBeVisible();
  const guinness = allocation.getByRole("listitem", { name: "Guinness" });
  await expect(guinness.getByTestId("allocation-drink")).toContainText(/PC \d+\.\d\d.*[+−]PC \d+\.\d\d/);
  await expect(allocation.getByText("Shares are of your stout holdings.")).toBeVisible();
  await allocation.getByRole("button", { name: "‹ All types" }).click();
  await expect(allocation.getByRole("heading", { name: "Allocation", exact: true })).toBeVisible();

  // Tapping a slice of the ring itself opens it too
  await allocation.locator(".ring-slice-open").first().click();
  await expect(allocation.getByRole("heading", { name: /^Allocation: (Stout|Lager)$/ })).toBeVisible();
  await allocation.getByRole("button", { name: "‹ All types" }).click();

  // What made you money: types, then the drinks inside with what they're worth now
  const profit = page.getByRole("region", { name: "What made you money" });
  await expect(profit.getByRole("heading", { name: "What made (or lost) you money" })).toBeVisible();
  await profit.getByRole("button", { name: /^Stout [+−]PC \d+\.\d\d: show its drinks$/ }).click();
  await expect(profit.getByRole("heading", { name: "What made you money: Stout" })).toBeVisible();
  await expect(profit.getByLabel("Guinness")).toContainText(/Worth PC \d+\.\d\d now/);
  await profit.getByRole("button", { name: "‹ All types" }).click();
  await expect(profit.getByRole("button", { name: /^Lager [+−]PC \d+\.\d\d: show its drinks$/ })).toBeVisible();
});

test("live trades show your own trade as You", async ({ page }) => {
  await page.goto("#/market");
  const feed = page.locator("section", { has: page.getByRole("heading", { name: "Live trades" }) });
  await expect(feed).toContainText(/You bought 2 Guinness/);
});

test("Where your PC went: start, buys, sales and fees add up to today's cash; PC shows the city's currency", async ({ page }) => {
  await page.goto("#/market");
  await expect(page.getByTestId("pc-currency")).toHaveText(/^≈ £\d+\.\d\d practice value, not real money$/);   // 9 Dec, 38a pc_rate 1.00
  await page.goto("#/market/portfolio");
  const card = page.getByRole("region", { name: "Where your PC went" });
  await expect(card.getByTestId("pc-ledger")).toContainText("You started with");
  await expect(card.getByRole("alert")).toHaveCount(0);   // no gap: it adds up
  // and the numbers really add up, as shown
  const nums = await card.getByTestId("pc-ledger").locator(".row-between").evaluateAll((rows) =>
    Object.fromEntries(rows.map((r) => [r.firstElementChild!.textContent!, Number(r.lastElementChild!.textContent!.replace(/[^0-9.−+]/g, "").replace("−", "-").replace(/^\+/, ""))])));
  const sum = nums["You started with"] + (nums["Bought drinks"] ?? 0) + (nums["Sold drinks"] ?? 0) + (nums["Sellers' fees"] ?? 0)
    + (nums["Auctions you won"] ?? 0) + (nums["Your pints sold at auction"] ?? 0);
  expect(Math.abs(sum - nums["Cash now"])).toBeLessThan(0.006);
});
