import { test, expect, devices } from "@playwright/test";

// The privacy policy (#/privacy, Michael 30 Dec): reachable from the footer, sign-up and Settings; every section a person
// needs; the processors Michael listed; the contact address. The draft status is in the repo only, never on the page.
test.use({ ...devices["iPhone 15"] });

test("privacy policy: linked from the footer, sign-up and Settings, with every section", async ({ page }) => {
  await page.goto("#/prices");
  await page.getByRole("contentinfo").getByRole("link", { name: "Privacy policy" }).click();
  await expect(page).toHaveURL(/#\/privacy$/);
  const p = page.getByTestId("privacy-page");
  await expect(p.getByRole("heading", { level: 1, name: "Privacy policy" })).toBeVisible();
  for (const h of ["The short version", "Who we are", "What we collect, and why", "Stored in your browser", "Who processes it for us", "How long we keep it", "Your rights", "Age", "Changes"])
    await expect(p.getByRole("heading", { name: h })).toBeVisible();
  for (const who of ["Our own server", "Stripe", "Anthropic (Claude)", "Google (Gmail)", "Sentry"])
    await expect(p.getByTestId("privacy-processors")).toContainText(who);
  for (const what of ["Your account", "Ratings", "Price reports", "Check-ins", "Taste profile"]) await expect(p.locator("dt", { hasText: what })).toBeVisible();
  for (const right of ["See", "Correct", "Delete", "Object"]) await expect(p.locator("li strong", { hasText: right }).first()).toBeVisible();
  await expect(p.getByRole("link", { name: "enzulaltd@gmail.com" }).first()).toHaveAttribute("href", "mailto:enzulaltd@gmail.com");
  await expect(p).not.toContainText(/draft|legal review/i);

  await page.goto("#/account");
  await page.getByRole("tab", { name: "Create account" }).click();
  await expect(page.getByTestId("signup-privacy").getByRole("link", { name: "Privacy policy" })).toHaveAttribute("href", "#/privacy");
  await page.goto("#/account/settings");
  await page.getByTestId("settings-privacy").click();
  await expect(page).toHaveURL(/#\/privacy$/);
});
