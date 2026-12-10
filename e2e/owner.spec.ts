import { test, expect } from "@playwright/test";
import { authFile, flip } from "./helpers";

// Session 9: owner tools as test account OWNER (owns The Lamplighter (test)). Every test puts back what it changed
// (the shared pretend pubs aren't re-seeded between runs).
test.use({ storageState: authFile("OWNER") });
test.describe.configure({ mode: "serial" });

async function openManage(page: import("@playwright/test").Page) {
  await page.goto("#/account");
  await page.getByTestId("account-manage-pubs").tap();   // Me > Manage my pubs (39a–c), then the pub
  await page.getByRole("link", { name: /The Lamplighter \(test\)/ }).tap();
  await expect(page.getByRole("heading", { level: 1, name: "The Lamplighter (test)" })).toBeVisible();
}

test("closed tonight and out of stock show on the pub page", async ({ page }) => {
  await openManage(page);
  await flip(page, "🌙 Closed tonight");
  await expect(page.getByRole("status")).toHaveText("Marked closed tonight.");
  await flip(page, "Lucky Saint in stock");
  await expect(page.getByRole("switch", { name: "Lucky Saint in stock" })).not.toBeChecked();

  await page.goto("#/prices");
  await page.getByLabel("Search pubs by name").fill("Lamplighter");
  await page.getByRole("link", { name: /^The Lamplighter \(test\)/ }).click();
  await expect(page.getByText(/Closed tonight\./)).toBeVisible();
  await expect(page.getByText("Closed now")).toBeVisible();
  await expect(page.locator("li", { hasText: "Lucky Saint" }).getByText("✕ Out of stock")).toBeVisible();

  // put both back
  await page.getByRole("link", { name: "Manage this pub" }).click();
  await flip(page, "🌙 Closed tonight");
  await expect(page.getByRole("status")).toHaveText("Open again.");
  await flip(page, "Lucky Saint in stock");
  await expect(page.getByRole("switch", { name: "Lucky Saint in stock" })).toBeChecked();
});

test("prices: limits, then save", async ({ page }) => {
  await openManage(page);
  const guinness = page.getByLabel("Guinness price");
  await expect(guinness).toHaveValue(/^\d+(\.\d+)?$/); // loaded (reading it too early gave "")
  const before = await guinness.inputValue();
  await guinness.fill("25");
  await page.getByRole("button", { name: "Save prices" }).tap();   // a tap: WebKit's phone mode sometimes drops a mouse click
  await expect(page.getByRole("status")).toHaveText("Guinness: prices are between £1.00 and £20.00.");
  const changed = (Number(before) + 0.1).toFixed(2);
  await guinness.fill(changed);
  await page.getByRole("button", { name: "Save prices" }).tap();   // a tap: WebKit's phone mode sometimes drops a mouse click
  await expect(page.getByRole("status")).toHaveText("Saved ✓");
  await page.reload();
  await expect(page.getByLabel("Guinness price")).toHaveValue(changed);
  // put it back
  await page.getByLabel("Guinness price").fill(before);
  await page.getByRole("button", { name: "Save prices" }).tap();   // a tap: WebKit's phone mode sometimes drops a mouse click
  await expect(page.getByRole("status")).toHaveText("Saved ✓");
});

test("deals: add one for right now, switch it off, delete it", async ({ page }) => {
  await openManage(page);
  await page.getByRole("button", { name: "＋ Add a deal" }).click();
  await page.getByLabel("Name").fill("Web test deal");
  await page.getByRole("button", { name: "Save deal" }).click();
  await expect(page.getByRole("status")).toHaveText("Deal added.");
  const deal = page.locator(".deal-row", { hasText: "Web test deal: 15% off" });
  await expect(deal).toContainText("One-off");
  await flip(deal, "Web test deal");
  await expect(deal.getByRole("switch")).not.toBeChecked();
  await deal.getByRole("button", { name: "Delete" }).click();
  await deal.getByRole("button", { name: "Delete" }).last().click();
  await expect(page.getByRole("status")).toHaveText("Deal deleted.");
  await expect(page.locator(".deal-row", { hasText: "Web test deal" })).toHaveCount(0);
});

test("features: the owner's Yes shows as confirmed on the pub page", async ({ page }) => {
  await openManage(page);
  await page.getByText("Games & entertainment").click();
  await page.getByRole("group", { name: "Quiz night" }).getByRole("button", { name: "Yes" }).click();
  await expect(page.getByRole("group", { name: "Quiz night" }).getByRole("button", { name: "Yes" })).toHaveAttribute("aria-pressed", "true");

  await page.goto("#/prices");
  await page.getByLabel("Search pubs by name").fill("Lamplighter");
  await page.getByRole("link", { name: /^The Lamplighter \(test\)/ }).click();
  const quiz = page.locator("section", { has: page.getByRole("heading", { name: "What's here" }) }).locator(".fchip", { hasText: "Quiz night" });
  await expect(quiz).toBeVisible();
  await expect(quiz).not.toHaveClass(/dashed/); // set by the pub = confirmed

  // put it back
  await page.getByRole("link", { name: "Manage this pub" }).click();
  await page.getByText("Games & entertainment").click();
  await page.getByRole("group", { name: "Quiz night" }).getByRole("button", { name: "Not set" }).click();
  await expect(page.getByRole("group", { name: "Quiz night" }).getByRole("button", { name: "Not set" })).toHaveAttribute("aria-pressed", "true");
});

test("someone who isn't the owner can't open the owner page", async ({ browser }) => {
  const context = await browser.newContext({ storageState: authFile("A") });
  const page = await context.newPage();
  await page.goto("#/account/pubs");
  await expect(page.getByTestId("no-pubs")).toHaveText("This account doesn't manage any pubs.");
  await page.goto("#/account/pubs/165");
  await expect(page.getByText("This account doesn't manage that pub.")).toBeVisible();
  await context.close();
});
