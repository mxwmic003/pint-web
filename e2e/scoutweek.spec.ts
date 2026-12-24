import { test, expect, devices, type Page } from "@playwright/test";
import { accounts, personOnIPhone, testValue, openForYou } from "./helpers";

// Price Scout week (44e, 14 Dec; the app's ScoutWeek.swift): this week's board per city, last week's top 3, a badge on
// Me and a shout-out card, and the Home card outside London. Last week's top 3 in Cape Town are planted here (B 1st, A
// 2nd) and whatever was there is put back afterwards. Recognition only: nothing about money anywhere.
const CITY = "cape-town";
test.describe.configure({ mode: "serial" });
const lastWeek = () => testValue("select scout_week_start(:'c') - 7", { c: CITY });
/** SCOUT_SHOTS=<folder>: light and dark screenshots of what's on screen (design/k-screenshots) */
async function shots(page: Page, name: string) {
  if (!process.env.SCOUT_SHOTS) return;
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.waitForTimeout(700);
    await page.screenshot({ path: `${process.env.SCOUT_SHOTS}/${name}-${scheme}.png` });
  }
  await page.emulateMedia({ colorScheme: null });
}
const uid = (email: string) => `(select id from auth.users where email = '${email.replace(/'/g, "''")}')`;

let saved = "", savedDone = "", week = "";
test.beforeAll(() => {
  week = lastWeek();
  saved = testValue("select coalesce(json_agg(w), '[]') from scout_week_winners w where city_id = :'c' and week_start = :'w'", { c: CITY, w: week });
  savedDone = testValue("select count(*) from scout_weeks_done where city_id = :'c' and week_start = :'w'", { c: CITY, w: week });
  testValue(`delete from scout_week_winners where city_id = :'c' and week_start = :'w';
    insert into scout_week_winners (city_id, week_start, place, user_id, points, prices, pubs) values
      (:'c', :'w', 1, ${uid(accounts.B.email)}, 300, 42, 12), (:'c', :'w', 2, ${uid(accounts.A.email)}, 120, 11, 1);
    insert into scout_weeks_done (city_id, week_start) values (:'c', :'w') on conflict do nothing;`, { c: CITY, w: week });
});
test.afterAll(() => {
  testValue(`delete from scout_week_winners where city_id = :'c' and week_start = :'w';
    insert into scout_week_winners select * from json_populate_recordset(null::scout_week_winners, :'s'::json);`, { c: CITY, w: week, s: saved });
  if (savedDone === "0") testValue("delete from scout_weeks_done where city_id = :'c' and week_start = :'w'", { c: CITY, w: week });
});

/** Cape Town chosen in this browser (the city is kept in the browser, so nobody's saved data changes) */
const inCity = (page: Page, city: string) => page.addInitScript((c) => {
  try { localStorage.setItem("city", c); localStorage.setItem("cityPickedByHand", "1"); sessionStorage.setItem("seeded", "1");
    localStorage.setItem("welcomeDone", "true"); localStorage.setItem("installHintDismissed", "1"); } catch { /* */ }
}, city);

test("B was 1st in Cape Town last week: Well done and the shout-out, the board, the badge on Me, the Home card", async ({ browser }) => {
  const day = testValue("select to_char(:'w'::date, 'FMDD Mon')", { w: week });
  const { context, page } = await personOnIPhone(browser, "B");
  await inCity(page, CITY);

  await page.goto("#/account/price-scout");
  const board = page.getByRole("region", { name: "Price Scout week" });
  await expect(board.getByRole("heading", { name: "Price Scout week · Cape Town" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId("scout-week-ends")).toHaveText(/^(\d days left · ends Sunday at midnight|Ends tonight at midnight)$/);
  await expect(page.getByTestId("scout-week-me")).toHaveText(/^(You: \d+(st|nd|rd|th) with \d+ points \(\d+ prices confirmed\)|You haven't scored this week yet\. Report or confirm a price: it counts once other visitors back it up\.)$/);
  await expect(board).toContainText("Monday to Sunday, Cape Town time. Verified points only. The top 3 each week get a badge on their profile and a card to share: recognition only, no prizes. Names only for scouts who chose to show their leaderboard name.");
  await expect(page.getByRole("region", { name: "Scout of the week" })).toHaveCount(0);   // replaced

  const last = page.getByRole("region", { name: "Last week's top scouts" });
  await expect(last.getByRole("heading", { name: `Last week's top scouts (${day})` })).toBeVisible();
  await expect(last.getByTestId("scout-last-week-row")).toHaveCount(2);
  await expect(last.getByTestId("scout-last-week-row").first()).toContainText("🥇");
  await expect(last.getByTestId("scout-last-week-row").first()).toContainText("(you)");
  await expect(last.getByTestId("scout-last-week-row").first()).toContainText("300 pts");

  await expect(page.getByRole("region", { name: "Well done" })).toBeVisible();
  await expect(page.getByTestId("scout-week-you-won")).toHaveText("🥇 You were 1st in Cape Town last week: 42 prices confirmed at 12 bars. Your badge is on your profile.");
  await page.getByRole("region", { name: "Well done" }).scrollIntoViewIfNeeded();
  await shots(page, "price-scout-well-done");
  await board.scrollIntoViewIfNeeded();
  await shots(page, "price-scout-week-board");
  await page.getByTestId("scout-week-share").click();
  const sheet = page.getByRole("dialog", { name: "Share this stat" });
  await expect(sheet.getByRole("img")).toHaveAttribute("alt",
    `PRICE SCOUT WEEK: 🥇 1st in Cape Town. Top Price Scout for the week of ${day}: 42 prices confirmed at 12 bars, keeping pint prices right`);
  await expect(sheet.getByRole("link", { name: "Save image" })).toBeVisible();
  await shots(page, "shout-out-card");
  await sheet.getByRole("button", { name: "Done" }).click();

  await page.goto("#/account");                                                       // the badge, under your name
  await expect(page.getByTestId("scout-badge")).toHaveText(`🥇 1st in Cape Town · week of ${day}⤴︎`);
  await expect(page.getByRole("region", { name: "Price Scout week badges" })).toContainText("Price Scout week");
  await shots(page, "me-badge");

  await openForYou(page);                                                          // Home, outside London
  await expect(page.getByTestId("scout-week-home")).toContainText("🏅 Price Scout week in Cape Town");
  await expect(page.getByTestId("scout-week-home")).toContainText(/Top 3 this week get a badge and a shout-out card\. (\d days left · ends Sunday at midnight|Ends tonight at midnight)\.›$/);
  await page.getByTestId("scout-week-home").scrollIntoViewIfNeeded();
  await shots(page, "home-card");
  await page.getByTestId("scout-week-home").click();
  await expect(page.getByRole("heading", { name: "Price Scout week · Cape Town" })).toBeVisible();
  await context.close();
});

test("A was 2nd in Cape Town: no Well done on London's board, no Home card in London, the badge on Me", async ({ browser }) => {
  const { context, page } = await personOnIPhone(browser, "A");
  await inCity(page, "london");
  await page.goto("#/account/price-scout");
  await expect(page.getByRole("heading", { name: "Price Scout week · London" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("region", { name: "Well done" })).toHaveCount(0);         // A placed in Cape Town, not London
  await openForYou(page);
  await expect(page.getByRole("heading", { name: "For you" }).first()).toBeVisible();
  await expect(page.getByTestId("scout-week-home")).toHaveCount(0);
  await page.goto("#/account");                                                       // A's badge shows whatever the city
  await expect(page.getByTestId("scout-badge").first()).toContainText("2nd in Cape Town");
  await context.close();
});

test("a visitor in Cape Town sees the Home card without a place", async ({ browser }) => {
  const context = await browser.newContext({ ...devices["iPhone 15"] });
  const page = await context.newPage();
  await inCity(page, CITY);
  await openForYou(page);
  await expect(page.getByTestId("scout-week-home")).toContainText(/^🏅 Price Scout week in Cape TownTop 3 this week get a badge/);
  await context.close();
});
