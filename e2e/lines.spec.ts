import { test, expect, devices } from "@playwright/test";
import { personOnIPhone } from "./helpers";

// Pubs along a transport line (51a, TEST only until Michael OKs it for live): the Filters' "Near a station" picker (one
// line at a time, the chip says which, the line's credit shows) and Plan a crawl › Along a line (the server picks a pub
// per station; every stop can be changed, moved or removed; the credit shows). Fireplace / log fire (50a) has its chip.
test.describe("visitor", () => {
  test.use({ ...devices["iPhone 15"] });
  test("Near a station: pick the Victoria line, the chip and the credit, then Any line", async ({ page }) => {
    await page.goto("#/prices");
    await page.getByRole("button", { name: "Filters" }).click();
    const sheet = page.getByRole("dialog", { name: "Filters" });
    const pick = sheet.getByTestId("filter-line");
    await expect(pick.locator("option", { hasText: "Victoria line" })).toHaveCount(1);
    await pick.selectOption({ label: "Victoria line" });
    await expect(sheet).toContainText("Pubs about a 5-minute walk (400 m) from a station on the line.");
    await expect(sheet).toContainText("Powered by TfL Open Data");
    await expect(sheet.getByRole("button", { name: "Log or open fire" })).toBeVisible();     // 50a
    await sheet.getByRole("button", { name: /^Show|Done/ }).click();
    await expect(page.getByRole("button", { name: "Remove Near the Victoria line filter" })).toBeVisible();
    await page.getByRole("button", { name: "Filters" }).click();
    await sheet.getByTestId("filter-line").selectOption("");
    await sheet.getByRole("button", { name: "Done" }).click();
    await expect(page.getByRole("button", { name: "Remove Near the Victoria line filter" })).toHaveCount(0);
  });
});

test("Plan a crawl › Along a line: line, from, towards, stops; change, move, remove; the credit", async ({ browser }) => {
  const a = await personOnIPhone(browser, "A");
  await a.page.goto("#/crawl/plan");
  await a.page.getByRole("button", { name: "Along a line" }).click();
  const form = a.page.getByRole("region", { name: "Along a line" });
  await form.getByTestId("line-pick").selectOption({ label: "Victoria line" });
  await expect(form.getByTestId("line-credit")).toContainText("Powered by TfL Open Data");
  await expect(form.getByTestId("line-to").locator("option").first()).toHaveText("End of the line");
  await expect(form.getByTestId("line-from").locator("option")).not.toHaveCount(1);        // the stations arrived
  await form.getByTestId("line-from").selectOption({ index: 1 });
  await form.getByLabel("Stops").selectOption("3");
  await form.getByRole("button", { name: "Plan", exact: true }).click();
  // TEST's pretend pubs may not sit near this line's stations: then the server's way of saying so, never an error page
  const stops = a.page.getByRole("region", { name: "Your stops" });
  await expect(stops.or(form.getByRole("alert"))).toBeVisible({ timeout: 20_000 });
  if (await stops.isVisible()) {
    await expect(stops.getByRole("heading", { name: "Victoria line crawl" })).toBeVisible();
    await expect(stops.getByTestId("line-stop").first()).toContainText(/\d+ m from /);
    await expect(stops).toContainText("Powered by TfL Open Data");
    if ((await stops.getByTestId("line-stop").count()) > 2) {
      await stops.getByRole("button", { name: "Remove stop 3" }).click();
      await expect(stops.getByTestId("line-stop")).toHaveCount(2);
    }
    await expect(stops.getByRole("button", { name: "Move stop 1 up" })).toBeDisabled();
  } else {
    await expect(form.getByRole("alert")).toContainText(/Not enough pubs|aren't on the same line/);
  }
  await a.context.close();
});
