import { test, expect, type Page } from "@playwright/test";
import { personOnIPhone } from "./helpers";

// News between two people: A cheers and comments, B sees both (but can't delete A's comment), a link is refused,
// and A deletes their own comment.
const HEADLINE = "Web test: a quiet week for stout";
test.describe.configure({ mode: "serial" });

async function openStory(page: Page) {
  await page.goto("#/market/news");
  const story = page.locator("article, section, li", { has: page.getByRole("heading", { name: HEADLINE }) }).last();
  await expect(story).toBeVisible();
  return story;
}

test("A cheers, B sees the cheer; A takes it back", async ({ browser }) => {
  const a = await personOnIPhone(browser, "A");
  const b = await personOnIPhone(browser, "B");

  const storyA = await openStory(a.page);
  const cheerA = storyA.getByRole("button", { name: /👏/ });
  await expect(cheerA).toHaveText("👏 0");
  // the count moves on A's screen at once; wait until the server has saved it before B looks (10 Dec race)
  const saved = a.page.waitForResponse((r) => r.url().includes("/rpc/set_news_cheer") && r.ok());
  await cheerA.click();
  await saved;
  await expect(cheerA).toHaveText("👏 1");
  await expect(cheerA).toHaveAttribute("aria-pressed", "true");

  const storyB = await openStory(b.page);
  await expect(storyB.getByRole("button", { name: /👏/ })).toHaveText("👏 1");
  await expect(storyB.getByRole("button", { name: /👏/ })).toHaveAttribute("aria-pressed", "false");

  await cheerA.click();
  await expect(cheerA).toHaveText("👏 0");
  await a.context.close();
  await b.context.close();
});

test("comments: A posts, a link is refused, B sees it and can only report it, A deletes it", async ({ browser }) => {
  const a = await personOnIPhone(browser, "A");
  const b = await personOnIPhone(browser, "B");
  const text = `Testing the web ${Date.now() % 100000}`;

  await (await openStory(a.page)).getByRole("link", { name: /comment/ }).click();
  const box = a.page.getByLabel("Add a comment");
  await box.fill("Cheap pints at example.com");
  await a.page.getByRole("button", { name: "Post" }).click();
  await expect(a.page.getByRole("status")).toContainText(/link/i);

  await box.fill(text);
  await a.page.getByRole("button", { name: "Post" }).click();
  const mineA = a.page.locator(".comments li", { hasText: text });
  await expect(mineA).toBeVisible();
  await expect(mineA.getByRole("button", { name: "Delete my comment" })).toBeVisible();

  await (await openStory(b.page)).getByRole("link", { name: /1 comment/ }).click();
  const seenByB = b.page.locator(".comments li", { hasText: text });
  await expect(seenByB).toBeVisible();
  await expect(seenByB.getByRole("button", { name: "Delete my comment" })).toHaveCount(0);
  await expect(seenByB.getByRole("button", { name: "Report" })).toBeVisible();

  await mineA.getByRole("button", { name: "Delete my comment" }).click();
  await expect(a.page.getByText("Delete your comment? It's gone for everyone. This can't be undone.")).toBeVisible();
  await mineA.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(a.page.getByText("Your comment is deleted.")).toBeVisible();
  await expect(a.page.locator(".comments li", { hasText: text })).toHaveCount(0);

  await b.page.reload();
  await expect(b.page.locator(".comments li", { hasText: text })).toHaveCount(0);
  await a.context.close();
  await b.context.close();
});
