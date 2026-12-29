import { test, expect, type Page } from "@playwright/test";
import { testValue } from "./helpers";

// Match-day mode (30a, on the test project): a game on now at The Lamplighter (test), added here and removed after,
// shows in the list, under "Match on" in the filters, and as "Showing" on the pub page. A visitor sees it all.
const PUB = "The Lamplighter (test)"; // in the list around the centre

function addGame(): string {
  return testValue(
    `insert into pub_screenings (pub_id, title, sport, starts_at, ends_at, sound, note, deal_percent)
     select id, 'Web Test Derby', 'football', now() - interval '20 minutes', now() + interval '100 minutes', false, 'Garden screen', 20
       from pubs where name = :'pub' returning id`, { pub: PUB }).split("\n")[0];
}

async function search(page: Page, text: string) {
  await page.goto("#/prices");
  await page.getByRole("searchbox", { name: "Search pubs by name" }).fill(text);
}

test("a game on now: the list line, the Match on filter, and Showing on the pub page", async ({ page }) => {
  const id = addGame();
  try {
    await search(page, "Lamplighter");
    const row = page.getByRole("link", { name: new RegExp(`^${PUB.replace(/[()]/g, "\\$&")}`) });
    await expect(row.getByTestId("match-line")).toHaveText(/^\s*On now: Web Test Derby$/);
    await expect(row.getByTestId("match-line").locator("svg[data-icon='ball']")).toHaveCount(1);   // drawn, not ⚽

    await row.click();
    const showing = page.getByRole("region", { name: "Showing" });
    await expect(showing.getByTestId("screening").filter({ hasText: "Web Test Derby" })).toContainText("On now · sound off");
    await expect(showing).toContainText("Garden screen");
    await expect(showing).toContainText("The pub's deal during the game: 20% off");
    await expect(showing).toContainText("Games the pub says it's showing.");

    // The filter: only pubs with a game on now
    await page.goto("#/prices");
    await expect(page.locator("ul.rows li").first()).toBeVisible();
    await page.getByRole("button", { name: "Filters" }).click();
    const sheet = page.getByRole("dialog", { name: "Filters" });
    await sheet.getByRole("button", { name: /Match on/ }).click();
    await sheet.getByRole("button", { name: /^Show \d+ pubs?$/ }).click();
    await expect(page.getByRole("button", { name: "Remove Match on now filter" })).toBeVisible();
    await expect(page.locator("ul.rows li").filter({ hasText: PUB })).toBeVisible();
    for (const line of await page.getByTestId("match-line").allInnerTexts()) expect(line).toMatch(/On now: /);
    await expect(page.locator("ul.rows li")).toHaveCount(await page.getByTestId("match-line").count());
  } finally {
    testValue("delete from pub_screenings where id = :'id'", { id: String(id) });
  }
});
