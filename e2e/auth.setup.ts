import { test as setup, expect } from "@playwright/test";
import { authFile, signIn } from "./helpers";

// Signs in test accounts A, B and OWNER through the real sign-in form (Cloudflare's test key, which always passes) and keeps
// their sessions for the other tests. A wrong password must show a clear message.
setup("a wrong password shows a clear message", async ({ page }) => {
  await page.goto("#/account");
  await page.getByLabel("Email").fill("nobody@example.com");
  await page.getByLabel(/^Password/).fill("not-the-password");
  await page.getByRole("button", { name: "Sign in", exact: true }).tap();
  await expect(page.getByRole("alert")).toContainText("That email and password don't match an account.");
});

for (const who of ["A", "B", "OWNER"] as const) {
  setup(`sign in as test account ${who}`, async ({ page }) => {
    await signIn(page, who);
    await page.context().storageState({ path: authFile(who) });
  });
}
