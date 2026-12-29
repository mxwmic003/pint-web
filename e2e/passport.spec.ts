import { test, expect } from "@playwright/test";
import { personOnIPhone } from "./helpers";

// Pint passport (28a, on the test project): Me > Pint passport, private to you. All the rules are the server's.
test("Me > Pint passport: counts, badges with progress, and stamps by area", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  const sent: string[] = [];
  page.on("request", (r) => sent.push(`${r.method()} ${r.url()}`));
  await page.goto("#/account");
  await page.getByTestId("account-passport").click();
  await expect(page.getByRole("heading", { level: 1, name: "Pint passport" })).toBeVisible();
  await expect(page.getByTestId("passport-counts")).toContainText(/\d+\s*pubs?\s*\d+\s*areas?\s*\d+\s*badges/);
  // the city line counts every stamped area plus the busy ones still to get (a stamp in a small area counts too)
  await expect(page.getByTestId("passport-city")).toHaveAttribute("aria-label", /: \d+ of \d+ areas$/);
  // read once the city's areas have arrived (on the fast local TEST the count was read while they were still loading)
  const city = async () => (await page.getByTestId("passport-city").getAttribute("aria-label"))!.match(/(\d+) of (\d+)/)!.slice(1).map(Number);
  await expect.poll(async () => { const [g, t] = await city(); return t >= g + await page.locator(".k-area.todo").count(); }).toBe(true);   // the "?" tiles show the busiest few
  const [got] = await city();
  expect(await page.locator(".k-area.stamped").count()).toBe(got);
  await expect(page.getByText("only 3 new pubs a day count, so a crawl earns no more than a quiet evening")).toBeVisible();
  const badges = page.getByRole("region", { name: "Badges" });
  await expect(badges.locator("[data-testid^=passport-badge-]").first()).toBeVisible();
  await expect(page.getByTestId("passport-empty").or(page.getByTestId("passport-stamp").first())).toBeVisible();
  await expect(page.locator(".error")).toHaveCount(0);
  // Both are collected with POST (they can add new stamps), and nothing on the page is an account id
  expect(sent.filter((s) => /rpc\/my_passport/.test(s)).every((s) => s.startsWith("POST"))).toBe(true);
  expect(await page.locator("main").innerText()).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/);
  await context.close();
});

test("signed out, the passport asks you to sign up", async ({ page }) => {
  await page.goto("#/account/passport");
  await expect(page.getByRole("heading", { name: "Sign up to start your passport" })).toBeVisible();
});
