import { test, expect } from "@playwright/test";

// 13 Dec (Michael): Chat 2's Cape Town owner invite as a page on the website. The contact details come from repository
// variables at publish time (scripts/fill-invite.mjs), never from git, so the test build shows the placeholder.
test("the owner invite page: wording, the sign-up button, and no contact details in the code", async ({ page }) => {
  await page.goto("list-your-prices.html");
  await expect(page).toHaveTitle("List your prices on Pint Trader. It's free.");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("List your prices on Pint Trader. It's free.");
  for (const h of ["What it is", "What you can do", "What it costs", "How long it takes", "How to start"])
    await expect(page.getByRole("heading", { name: h })).toBeVisible();
  await expect(page.getByText("we can't promise listing will bring you more customers")).toBeVisible();
  await expect(page.getByTestId("invite-contact")).toHaveText("Questions? Contact details coming soon.");
  await page.getByTestId("invite-sign-up").click();
  await expect(page).toHaveURL(/#\/account\?create=1$/);
});
