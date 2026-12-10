import { test, expect, devices } from "@playwright/test";
import { accounts, signIn, testValue } from "./helpers";
import { ensureDeleteAccount, testKey, testUrl } from "./env";

// Delete my account (20a), as the DELETE test account: blocked while it holds a paid pint, then confirmed twice,
// signed out with a notice, and gone from the database. The account is made again afterwards (and before every run).
test.use({ ...devices["iPhone 15"] });

const userCount = () => testValue("select count(*) from auth.users where email = :'email'", { email: accounts.DELETE.email });

test("Delete my account: blocked by a paid pint, then confirmed twice and gone", async ({ page }) => {
  try {
    await signIn(page, "DELETE");
    // A paid pint in the Wallet blocks deleting
    const pint = testValue(
      `insert into vouchers (user_id, pub_id, drink_name, quantity, unit_price, normal_price, status, payment_status)
       select u.id, p.id, 'Web test lager', 1, 5, 5, 'active', 'captured' from auth.users u, pubs p
        where u.email = :'email' and p.name = 'The Lamplighter (test)' returning id`, { email: accounts.DELETE.email },
    ).split("\n")[0];

    await page.goto("#/account");                                // signing in lands on Home (9 Dec); Settings is on Me
    await page.getByTestId("me-settings").tap();                 // Me > Settings (the gear; the Add to Home Screen card mentions Settings too)
    await page.getByRole("link", { name: "Delete my account" }).click();
    await expect(page.getByRole("heading", { name: "What's deleted" })).toBeVisible();
    await expect(page.getByText("What's kept, anonymously")).toBeVisible();
    await expect(page.getByTestId("delete-holding")).toContainText("Use, sell or ask for a refund first");
    await expect(page.getByTestId("delete-holding")).toContainText("You still have 1 paid pint.");
    await expect(page.getByRole("link", { name: "Ask for a refund: enzulaltd@gmail.com" })).toHaveAttribute("href", /^mailto:enzulaltd@gmail\.com/);
    await expect(page.getByRole("link", { name: "Open your Wallet" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Delete my account" })).toBeDisabled();

    // The server refuses too, whatever the page shows (its own words, with the support address)
    const login = await fetch(`${testUrl}/auth/v1/token?grant_type=password`, {
      method: "POST", headers: { apikey: testKey, "Content-Type": "application/json" },
      body: JSON.stringify({ email: accounts.DELETE.email, password: accounts.DELETE.password }),
    });
    const token = (await login.json()).access_token as string;
    const refusal = await fetch(`${testUrl}/rest/v1/rpc/delete_my_account`, {
      method: "POST", headers: { apikey: testKey, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ p_confirm: "DELETE" }),
    });
    expect(refusal.ok).toBe(false);
    expect((await refusal.json()).message).toMatch(/You still have 1 paid pint.*enzulaltd@gmail\.com/);
    expect(userCount()).toBe("1");
    // Used it: now it can go
    testValue("update vouchers set status = 'redeemed', redeemed_at = now() where id = :'id'", { id: pint });
    await page.reload();
    const start = page.getByRole("button", { name: "Delete my account" });
    await expect(start).toBeEnabled();

    // First question: cancel keeps everything
    await start.click();
    await expect(page.getByRole("alertdialog", { name: "Delete your account?" })).toBeVisible();
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    expect(userCount()).toBe("1");

    // Both questions: deleted, signed out, told once
    await start.click();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByRole("alertdialog", { name: "Are you sure?" })).toContainText("This can't be undone.");
    await page.getByRole("button", { name: "Delete for good" }).click();
    await expect(page.getByText("Your account has been deleted.")).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible(); // the sign-in form: signed out
    expect(userCount()).toBe("0");
    // The real purchase stays, without the account
    expect(testValue("select count(*) || ',' || count(user_id) from vouchers where id = :'id'", { id: pint })).toBe("1,0");
    await page.getByRole("button", { name: "OK" }).click();
    await expect(page.getByText("Your account has been deleted.")).toHaveCount(0);
    testValue("delete from vouchers where id = :'id'", { id: pint });
  } finally {
    await ensureDeleteAccount();
  }
});

test("the pub's owner is asked to hand the pub over first", async ({ page }) => {
  await signIn(page, "OWNER");
  await page.goto("#/account/delete");
  await expect(page.getByTestId("delete-runs-pub")).toContainText("This account runs a pub on Pint Trader");
  await expect(page.getByRole("button", { name: "Delete my account" })).toBeDisabled();
});
