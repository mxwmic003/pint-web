import { test, expect, type Page } from "@playwright/test";
import { personOnIPhone } from "./helpers";

// Session 9: a pub's page as a visitor, then as test account A (report a price, answer a quick question)
async function openPub(page: Page, name: string) {
  await page.goto("#/prices");
  await page.getByLabel("Search pubs by name").fill(name);
  await page.getByRole("link", { name: new RegExp(`^${name.replace(/[()]/g, "\\$&")}`) }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

test("a visitor sees the menu, deals, trust badges and What's here", async ({ page }) => {
  await openPub(page, "The Lamplighter (test)");
  await expect(page.getByText("1 Lamp Lane, London WC2N 5AA")).toBeVisible();
  await expect(page.getByText("Open now")).toBeVisible();              // open all day in the test seed
  // On Pint Trader, and buying is open on TEST: no notice, the menu says "tap a drink to buy" (the app's PubDetailView)
  await expect(page.getByText(/On Pint Trader\./)).toHaveCount(0);
  await expect(page.getByText("tap a drink to buy")).toBeVisible();
  await expect(page.getByText("🏷️ Happy hour: 20% off")).toBeVisible();
  await expect(page.getByText("Every day · 00:00–23:59")).toBeVisible();
  const menu = page.getByRole("region", { name: "Prices at the bar" });   // KPub (9 Dec): one list, the featured pint first
  await expect(menu.locator("li")).toHaveCount(5);
  await expect(menu).toContainText("Lucky Saint");
  await expect(menu.getByText(/^(Unconfirmed|Needs a check)$/).first()).toBeVisible();   // sample prices score low, like the app (Needs a check once the seed is 30+ days old)
  // KPub: a drink that trades on the practice market shows its market price and today's move, and opens it there
  const guinness = menu.getByRole("link", { name: /Guinness/ });
  await expect(guinness).toContainText(/MARKET \d+\.\d\d PC/);
  await expect(guinness.locator(".k-move")).toHaveText(/^[▲▼] \d+\.\d%$/);
  await expect(page.getByRole("button", { name: "I'm here", exact: true })).toHaveCount(0);   // signed out: no I'm here
  const here = page.locator("section", { has: page.getByRole("heading", { name: "What's here" }) });
  await expect(here).toContainText("Beer garden");
  await expect(here).toContainText("Dog-friendly");
  await expect(page.getByText(/Sign in.*to report a price/)).toBeVisible();
  await expect(page.getByRole("button", { name: /Report a price/ })).toHaveCount(0);
});

test("A reports a price and answers a quick question", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  await openPub(page, "The Copper Kettle (test)");
  await expect(page.getByRole("button", { name: "I'm here", exact: true })).toBeVisible();   // KPub: next to the name
  await expect(page.getByRole("region", { name: "Seen a price here?" })).toBeVisible();
  await page.getByRole("button", { name: /Report a price/ }).click();
  const form = page.getByRole("region", { name: "Report a price" });
  await form.getByLabel("Drink").fill("Guinness");
  await form.getByLabel(/Price for a pint/).fill("25");
  await expect(form.getByText("Prices between £1.00 and £20.00.")).toBeVisible();
  await expect(form.getByRole("button", { name: "Send price" })).toBeDisabled();
  await form.getByLabel(/Price for a pint/).fill("6.50");
  await form.getByRole("button", { name: "Send price" }).click();
  await expect(form.getByRole("status")).toHaveText(/^Thanks! (🍺 )?Your price is in\./); // with Price Scout points where 21a is run

  const help = page.locator("section", { has: page.getByRole("heading", { name: "Help other drinkers" }) });
  await expect(help).toBeVisible();
  const question = await help.locator("p.strong").innerText();
  await help.getByRole("button", { name: "Yes", exact: true }).click();
  await expect(page.getByRole("status").last()).toHaveText("Thanks! That helps other drinkers.");
  await expect(help.locator("p.strong")).not.toHaveText(question); // the next question, never the same one twice
  await context.close();
});
