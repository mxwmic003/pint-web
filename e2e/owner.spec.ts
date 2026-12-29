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
  await expect(page.getByTestId("toast").filter({ hasText: "Marked closed tonight." })).toBeVisible();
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
  await expect(page.getByTestId("toast").filter({ hasText: "Open again." })).toBeVisible();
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
  await expect(page.getByTestId("toast").filter({ hasText: "Saved ✓" }).last()).toBeVisible();   // a toast (design batch 1, item 6)
  await page.reload();
  await expect(page.getByLabel("Guinness price")).toHaveValue(changed);
  // put it back
  await page.getByLabel("Guinness price").fill(before);
  await page.getByRole("button", { name: "Save prices" }).tap();   // a tap: WebKit's phone mode sometimes drops a mouse click
  await expect(page.getByTestId("toast").filter({ hasText: "Saved ✓" }).last()).toBeVisible();   // a toast (design batch 1, item 6)
});

test("deals: add one for right now, switch it off, delete it", async ({ page }) => {
  await openManage(page);
  await page.getByRole("button", { name: "＋ Add a deal" }).click();
  await page.getByLabel("Name").fill("Web test deal");
  await page.getByRole("button", { name: "Save deal" }).click();
  await expect(page.getByTestId("toast").filter({ hasText: "Deal added." })).toBeVisible();
  const deal = page.locator(".deal-row", { hasText: "Web test deal: 15% off" });
  await expect(deal).toContainText("One-off");
  await flip(deal, "Web test deal");
  await expect(deal.getByRole("switch")).not.toBeChecked();
  await deal.getByRole("button", { name: "Delete" }).click();
  await deal.getByRole("button", { name: "Delete" }).last().click();
  await expect(page.getByTestId("toast").filter({ hasText: "Deal deleted." })).toBeVisible();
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

test("table talker: the owner downloads an A6 PDF for their tables, with the QR to the bar's page", async ({ page }) => {
  await openManage(page);
  await expect(page.getByText("An A6 card for your tables: your prices are on Pint Trader, with a QR code to this bar's page so drinkers can check a price or report one. Print it at actual size (100%).")).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("owner-table-talker").tap()]);
  expect(download.suggestedFilename()).toBe("pint-trader-table-talker-the-lamplighter-test.pdf");
  const pdf = (await import("node:fs")).readFileSync((await download.path())!, "latin1");
  expect(pdf.startsWith("%PDF-1.4")).toBe(true);
  expect(pdf).toContain("/MediaBox [0 0 297.64 419.53]");                      // A6
  const hex = (s: string) => `<${Buffer.from(s, "latin1").toString("hex").toUpperCase()}>`;
  for (const s of ["The Lamplighter (test)", "Our prices are on", "Pint Trader", "Scan to check or report one"]) expect(pdf).toContain(hex(s));
  expect(pdf).toContain(hex("Pint Trader table talker: The Lamplighter (test)"));
  if (process.env.TALKER_SHOTS) {   // design/k-screenshots: the card on the owner's page, light and dark
    await page.getByTestId("owner-table-talker").scrollIntoViewIfNeeded();
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.waitForTimeout(600);
      await page.screenshot({ path: `${process.env.TALKER_SHOTS}/owner-page-${scheme}.png` });
    }
  }
});
