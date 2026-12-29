import { test, expect } from "@playwright/test";
import { personOnIPhone } from "./helpers";

// Leaderboard name: A opens a practice account, shows a name, sees it on the Market leaderboard; B sees it and reports it.
const NAME = "Web Tester A";

test("A shows a leaderboard name; B sees it and can report it", async ({ browser }) => {
  const a = await personOnIPhone(browser, "A");
  await a.page.goto("#/account");
  const start = a.page.getByRole("button", { name: "Start practice trading" });
  const toggle = a.page.getByLabel("Show my name on the leaderboard");
  await expect(a.page.getByText("Show my name on the leaderboard")).toBeVisible();
  await expect(a.page.getByText("Loading…")).toHaveCount(0);
  if (await start.isVisible()) await start.click();
  await expect(toggle).toBeEnabled();
  if (!(await toggle.isChecked())) await a.page.locator("label.toggle", { hasText: "Show my name on the leaderboard" }).click();
  await a.page.getByLabel("Leaderboard name").fill(NAME);
  await a.page.getByRole("button", { name: "Save" }).click();
  await expect(a.page.getByTestId("toast").filter({ hasText: `Saved: you show as "${NAME}".` })).toBeVisible();

  await a.page.goto("#/market");
  const boardA = a.page.locator("section", { has: a.page.getByRole("heading", { name: "Leaderboard", exact: true }) });
  await expect(boardA.locator("li.me")).toContainText(`${NAME} (you)`);

  const b = await personOnIPhone(browser, "B");
  await b.page.goto("#/market");
  const boardB = b.page.locator("section", { has: b.page.getByRole("heading", { name: "Leaderboard", exact: true }) });
  const row = boardB.locator("li", { hasText: NAME });
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: `Report the name ${NAME}` }).click();
  await row.getByRole("button", { name: "Report name" }).click();
  await expect(boardB.getByText("Thanks, we'll take a look. 3 reports take a name off the leaderboard.")).toBeVisible();

  await a.context.close();
  await b.context.close();
});
