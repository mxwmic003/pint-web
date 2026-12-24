import { test, expect, devices } from "@playwright/test";
import { accounts, ensureDeleteAccount } from "./env";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";

// Forgot password: the form gives the same reply whatever the email; a reset link (made here like the email's, with
// the TEST project's secret key) opens "Set a new password", and the new password works. As the DELETE test account,
// whose password is put back afterwards.
test.use({ ...devices["iPhone 15"] });

function secret() {
  const env = readFileSync(process.env.PINT_SCRAPER_ENV ?? join(homedir(), "Projects/pint-scraper/.env"), "utf8");
  return env.match(/^TEST_SUPABASE_SECRET_KEY=(.*)$/m)![1].replace(/^["']|["']$/g, "");
}
async function resetLink(baseURL: string): Promise<string> {
  const { testUrl } = await import("./env");
  const key = secret();
  const r = await fetch(`${testUrl}/auth/v1/admin/generate_link`, {
    method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ type: "recovery", email: accounts.DELETE.email, redirect_to: baseURL }),
  });
  const j = await r.json();
  return j.action_link ?? j.properties.action_link;
}

test("Forgot password? gives the same reply for any email", async ({ page }) => {
  await page.goto("#/account");
  await page.getByRole("button", { name: "Forgot password?" }).click();
  const form = page.getByRole("region", { name: "Reset your password" });
  await form.getByLabel("Email").fill("nobody-here@example.com");
  await form.getByRole("button", { name: "Email me a link" }).click();
  await expect(form.getByRole("status")).toContainText("If there's an account for nobody-here@example.com, we've emailed a link");
});

test("the reset link sets a new password that then signs in", async ({ page, baseURL }) => {
  const fresh = `Web-${Date.now()}`;
  try {
    await page.goto(await resetLink(baseURL!));
    await expect(page.getByRole("heading", { name: "Set a new password" })).toBeVisible();
    expect(page.url()).toMatch(/#\/reset-password$/); // the sign-in from the link is off the address
    await page.getByLabel("New password (at least 6 characters)").fill(fresh);
    await page.getByLabel("New password again").fill(fresh);
    await expect(page.getByRole("button", { name: "Show password" })).toHaveCount(2); // the eye on both new-password boxes
    await page.getByRole("button", { name: "Show password" }).first().click();
    await expect(page.getByLabel("New password (at least 6 characters)")).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Save new password" }).click();
    await expect(page.getByText("Password changed. You can sign in on the app or here.")).toBeVisible();

    // sign out, then in with the new password
    await page.evaluate(() => localStorage.clear());
    await page.goto("#/account");
    await page.reload();
    await page.getByLabel("Email").fill(accounts.DELETE.email);
    await page.getByLabel(/^Password/).fill(fresh);
    await page.getByRole("button", { name: "Sign in", exact: true }).tap();
    await expect(page).toHaveURL(/#\/map$/);   // signing in lands on Home (9 Dec), the map since the new navigation (23 Dec)
  } finally {
    await ensureDeleteAccount(); // its usual password again
  }
});

test("an expired link says so", async ({ page, baseURL }) => {
  await page.goto(`${baseURL}#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired`);
  await expect(page.getByRole("heading", { name: "This link doesn't work" })).toBeVisible();
  await expect(page.getByText("That reset link has expired or was already used.")).toBeVisible();
});

test("every password box has a show/hide eye: sign in, create account", async ({ page }) => {
  await page.goto("#/account");
  const box = page.getByLabel(/^Password/);
  await box.fill("secret-123");
  await expect(box).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "Show password" }).click();
  await expect(box).toHaveAttribute("type", "text");
  await expect(box).toHaveValue("secret-123");
  await page.getByRole("button", { name: "Hide password" }).click();
  await expect(box).toHaveAttribute("type", "password");
  await page.getByRole("tab", { name: "Create account" }).click();
  await expect(page.getByRole("button", { name: "Show password" })).toBeVisible();
  await page.screenshot({ path: "e2e/results/password-eye.png" });
});
