import { test, expect } from "@playwright/test";
import { personOnIPhone } from "./helpers";

// Pub crawls (31a, on the test project): A plans one from The Lamplighter (test), B opens the invite link and joins,
// B votes to swap a stop, A cancels it. Never an account id or email; the pace note on every crawl screen.
test("plan a crawl, a friend joins by its link and votes to swap a stop, then cancel it", async ({ browser }) => {
  const a = await personOnIPhone(browser, "A");
  const b = await personOnIPhone(browser, "B");
  const PACE = "Pace yourself: water and soft drinks count at every stop.";

  // Planning is on Explore; "Plan" is never greyed out (it says what's missing)
  await a.page.goto("#/prices");
  await a.page.getByRole("link", { name: "🍻 Plan a crawl" }).click();
  const form = a.page.getByRole("region", { name: "Plan a crawl" });
  await form.getByRole("button", { name: "Plan", exact: true }).click();
  await expect(form.getByRole("alert")).toHaveText("Choose where to start: type a pub's name and tap it.");
  await form.getByLabel("Name").fill("Web test crawl");
  await form.getByLabel("Search pubs").fill("Lamplighter");
  await form.getByRole("button", { name: /The Lamplighter \(test\)/ }).click();
  await form.getByLabel("Stops").selectOption("3");
  await form.getByRole("button", { name: "Stout" }).click();
  await expect(form).toContainText(PACE);
  await form.getByRole("button", { name: "Plan", exact: true }).click();
  // every stop can be swapped, moved or removed before saving
  const stops = a.page.getByRole("region", { name: "Your stops" });
  await expect(stops.getByTestId("plan-stop").first()).toContainText("The Lamplighter (test)");
  const count = await stops.getByTestId("plan-stop").count();
  expect(count).toBeGreaterThanOrEqual(2);
  if (count > 2) await stops.getByRole("button", { name: `Remove stop ${count}` }).click();
  await stops.getByRole("button", { name: "Save the crawl" }).click();
  await expect(a.page).toHaveURL(/#\/crawl\/[A-Z0-9]{8}$/);
  const code = a.page.url().split("/").pop()!;
  await expect(a.page.getByRole("heading", { level: 1, name: "Web test crawl" })).toBeVisible();
  await expect(a.page.getByTestId("crawl-stop-1")).toContainText("The Lamplighter (test)");
  await expect(a.page.getByTestId("crawl-stop-2")).toBeVisible();
  await expect(a.page.getByTestId("crawl-map")).toBeVisible();
  await expect(a.page.getByRole("button", { name: `Invite friends (code ${code})` })).toBeVisible();
  await expect(a.page.getByText(PACE).last()).toBeVisible();

  // B opens the link from the invite
  await b.page.goto(`#/crawl/${code}`);
  await b.page.getByRole("button", { name: "Join the crawl" }).click();
  await expect(b.page.getByTestId("crawl-members")).toContainText(",");
  await expect(b.page.getByRole("button", { name: "Leave the crawl" })).toBeVisible();
  await b.page.getByTestId("crawl-swap-2").click();
  const swap = b.page.getByRole("region", { name: "Swap stop 2" });
  await swap.getByTestId("crawl-choice").first().click();
  await expect(swap.getByRole("status")).toHaveText("Vote counted. It swaps when more than half the group agrees.");
  expect(await b.page.locator("main").innerText()).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-|@/);

  // A cancels it for everyone
  a.page.once("dialog", (d) => d.accept());
  await a.page.reload();
  await a.page.getByRole("button", { name: "Cancel the crawl" }).click();
  await expect(a.page).toHaveURL(/#\/account\/crawls$/);
  await expect(a.page.getByRole("heading", { level: 1, name: "My crawls" })).toBeVisible();
  await expect(a.page.getByRole("link", { name: /Web test crawl/ })).toHaveCount(0);
  await a.context.close();
  await b.context.close();
});

test("Plan it for me: the words become filters, the stops come back in walking order, ending near the place named", async ({ browser }) => {
  const a = await personOnIPhone(browser, "A");
  let sent: Record<string, unknown> = {};
  await a.page.route("**/functions/v1/parse-search", async (route) => {
    sent = route.request().postDataJSON();
    await route.fulfill({ json: { query: { drink: null, drink_type: null, max_price: null, features: [], area: null, open_now: false, sort: "none", summary: "pubs" } } });
  });
  await a.page.goto("#/crawl/plan");
  const form = a.page.getByRole("region", { name: "Plan a crawl" });
  await form.getByLabel("Search pubs").fill("Lamplighter");
  await form.getByRole("button", { name: /The Lamplighter \(test\)/ }).click();
  await form.getByLabel("Plan it for me (optional)").fill("3 pubs ending near Westminster");
  await form.getByRole("button", { name: "Plan", exact: true }).click();
  const stops = a.page.getByRole("region", { name: "Your stops" });
  await expect(stops).toContainText("Ending near");
  await expect(stops.getByTestId("plan-stop").first()).toContainText("The Lamplighter (test)");
  expect(sent).toEqual({ text: "3 pubs", city: "london" });   // the end and the number of stops are read here; no location
  await a.context.close();
});
