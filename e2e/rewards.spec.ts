import { test, expect } from "@playwright/test";
import { personOnIPhone } from "./helpers";

// Price Scout (21a): points for reporting a price, "Still £5.50?" on old prices, and Account > Price Scout.
test("A reports a price and sees the points on Price Scout", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  await page.goto("#/prices");
  await page.getByRole("searchbox", { name: "Search pubs by name" }).fill("Old Bell");
  await page.getByRole("link", { name: /^The Old Bell \(test\)/ }).click();
  await page.getByRole("button", { name: "＋ Report a price" }).click();
  const form = page.getByRole("region", { name: "Report a price" });
  await form.getByLabel("Drink").fill("Camden Hells");
  await form.getByLabel(/^Price for a pint/).fill("6.20");
  await form.getByRole("button", { name: "Send price" }).click();
  await expect(form.getByRole("status")).toHaveText(/^Thanks! Your price is in\. (\+10 points, pending until 3 other visitors \(or the pub\) confirm the same price\.|No points this time: .+)$/);

  await page.goto("#/account");
  await page.getByRole("link", { name: /Price Scout/ }).click();
  await expect(page.getByRole("heading", { name: "Price Scout" })).toBeVisible();
  await expect(page.getByTestId("scout-level")).not.toBeEmpty();
  await expect(page.getByTestId("scout-points")).toHaveText(/^\d+$/);
  await expect(page.getByText("Today you can still earn for")).toBeVisible();
  await expect(page.getByTestId("scout-row").first()).toContainText("Camden Hells £6.20");
  await expect(page.getByTestId("scout-row").first()).toContainText("The Old Bell (test)");
  await expect(page.getByText("They have no cash value.")).toBeVisible();
  await context.close();
});

test("Still £5.50? needs you at the pub first", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "B");
  await page.goto("#/prices");
  await page.getByRole("searchbox", { name: "Search pubs by name" }).fill("Scout");
  await page.getByRole("link", { name: /^The Scout's Rest \(test\)/ }).click();
  const ask = page.getByRole("group", { name: "Still £5.50 for London Pride?" });
  await expect(ask).toBeVisible();
  await ask.getByRole("button", { name: "Yes" }).click();
  await expect(ask.getByTestId("still-problem")).toBeVisible(); // the server says: at the pub first
  // "It's changed" opens the report form with that drink and price filled in
  await ask.getByRole("button", { name: "It's changed" }).click();
  const form = page.getByRole("region", { name: "Report a price" });
  await expect(form.getByLabel("Drink")).toHaveValue("London Pride");
  await expect(form.getByLabel(/^Price for a pint/)).toHaveValue("5.50");
  await context.close();
});
