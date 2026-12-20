import { test, expect, devices } from "@playwright/test";
import { accounts, testValue } from "./helpers";
import { ensureDeleteAccount, testKey, testUrl } from "./env";

// Sign-up from start to finish (Michael's pre-show check, 20 Dec): a new person on a phone creates an account, confirms
// it if the project asks for that, and lands on Home signed in, with their name kept. It borrows the DELETE test
// account's address: that account is removed first with the server's own "Delete my account", and made again after.
test.use({ ...devices["iPhone 15"] });

const { email, password } = accounts.DELETE;
const users = () => Number(testValue("select count(*) from auth.users where email = :'email'", { email }));

/** Remove the account the way a person would (delete_my_account), if it's there */
async function removeAccount() {
  const login = await fetch(`${testUrl}/auth/v1/token?grant_type=password`, {
    method: "POST", headers: { apikey: testKey, "Content-Type": "application/json" }, body: JSON.stringify({ email, password }),
  });
  if (!login.ok) return;
  const token = (await login.json()).access_token as string;
  const r = await fetch(`${testUrl}/rest/v1/rpc/delete_my_account`, {
    method: "POST", headers: { apikey: testKey, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_confirm: "DELETE" }),
  });
  if (!r.ok) throw new Error(`Couldn't clear the DELETE test account first (HTTP ${r.status})`);
}

test("a new person signs up on a phone and lands on Home, signed in, with their name", async ({ page }) => {
  try {
    await removeAccount();
    expect(users()).toBe(0);

    await page.goto("#/account");
    await page.getByRole("tab", { name: "Create account" }).click();
    await page.getByLabel("Your name").fill("Sam Web");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel(/^Password/).fill(password);
    const create = page.getByRole("button", { name: "Create account", exact: true });
    await expect(create).toBeEnabled();
    await create.tap();

    // Either straight in, or "Check your email" (the project's setting); then confirm as the email link would
    const home = page.getByTestId("home-portfolio");
    const checkEmail = page.getByRole("heading", { name: "Check your email" });
    await expect(home.or(checkEmail)).toBeVisible({ timeout: 20_000 });
    if (await checkEmail.isVisible()) {
      testValue("update auth.users set email_confirmed_at = now() where email = :'email'", { email });
      await page.getByRole("button", { name: "Back to sign in" }).click();
      await page.getByLabel("Email").fill(email);
      await page.getByLabel(/^Password/).fill(password);
      await page.getByRole("button", { name: "Sign in", exact: true }).tap();
    }
    await expect(page).toHaveURL(/#\/home$/);
    await expect(home).toBeVisible();

    expect(users()).toBe(1);
    expect(testValue("select raw_user_meta_data->>'display_name' from auth.users where email = :'email'", { email })).toBe("Sam Web");
    await page.goto("#/account");
    await expect(page.getByTestId("me-settings")).toBeVisible();   // Me, signed in
  } finally {
    await removeAccount();
    await ensureDeleteAccount();
  }
});
