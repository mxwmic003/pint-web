import { test, expect, devices } from "@playwright/test";
import { accounts, signIn, testValue } from "./helpers";
import { ensureDeleteAccount } from "./env";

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

    await page.getByRole("link", { name: "Delete my account" }).click();
    await expect(page.getByRole("heading", { name: "What's deleted" })).toBeVisible();
    await expect(page.getByText("What's kept, anonymously")).toBeVisible();
    await expect(page.getByTestId("delete-holding")).toContainText("You still have 1 unused pint in your Wallet");
    await expect(page.getByTestId("delete-holding")).toContainText("enzulaltd@gmail.com");
    await expect(page.getByRole("button", { name: "Delete my account" })).toBeDisabled();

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
