import { test, expect } from "@playwright/test";
import { accounts, personOnIPhone, testValue } from "./helpers";
// Taps, not clicks, like on an iPhone: WebKit's phone mode sometimes ignores a mouse click on a switch or link (9 Dec).

// Pint IOUs and Save my seat (32a, on the test project). A and B are made friends in the database first (the friends
// test ends with B leaving Friends), then: A says B owes them one, B accepts, the tally, A taps Got it; A checks in and
// saves seats, and B sees where A is sitting. Usernames only.
const tag = String(Date.now() % 100000);

function makeFriends(): { a: string; b: string } {
  const out = testValue(
    `with u as (select id, email from auth.users where email in (:'a', :'b'))
     insert into friend_profiles (user_id, username, adult_confirmed_at, friend_code, friend_code_expires_at)
     select id, case when email = :'a' then 'web_ra' else 'web_rb' end || :'tag', now(),
            upper(substr(md5(random()::text), 1, 10)), now() + interval '30 days' from u
     on conflict (user_id) do nothing;
     insert into friendships (user_id, friend_id)
     select x.id, y.id from auth.users x, auth.users y where x.email in (:'a', :'b') and y.email in (:'a', :'b') and x.id <> y.id
     on conflict do nothing;
     select string_agg(p.username, ',' order by u.email = :'b') from friend_profiles p join auth.users u on u.id = p.user_id where u.email in (:'a', :'b');`,
    { a: accounts.A.email, b: accounts.B.email, tag });
  const [a, b] = out.split("\n").pop()!.split(",");
  return { a, b };
}

test("Pint IOUs: A says B owes them one, B accepts, the tally, then Got it", async ({ browser }) => {
  const names = makeFriends();
  const a = await personOnIPhone(browser, "A");
  const b = await personOnIPhone(browser, "B");

  await a.page.goto("#/friends");
  await a.page.getByTestId("friends-ious").tap();
  await expect(a.page.getByText("Keep track of who owes who a drink, any drink. Nothing is paid here.")).toBeVisible();
  await a.page.getByRole("button", { name: "＋ New IOU" }).tap();
  const form = a.page.getByRole("region", { name: "New IOU" });
  await form.getByLabel("Friend").selectOption(names.b);
  await form.getByRole("button", { name: "They owe me one" }).tap();
  await form.getByLabel("Note").fill("for the taxi");
  await form.getByRole("button", { name: "Send" }).tap();
  await expect(a.page.getByTestId("iou").filter({ hasText: `${names.b} owes you one` })).toContainText("waiting for them · for the taxi");

  await b.page.goto("#/friends/ious");
  const waiting = b.page.getByTestId("iou-waiting").filter({ hasText: `${names.a} says you owe them one` });
  await waiting.getByRole("button", { name: "Accept" }).tap();
  await expect(b.page.getByTestId("iou-tally").filter({ hasText: names.a })).toContainText("you owe 1");

  await a.page.reload();
  await expect(a.page.getByTestId("iou-tally").filter({ hasText: names.b })).toContainText("owes you 1");
  await a.page.getByTestId("iou").filter({ hasText: `${names.b} owes you one` }).getByRole("button", { name: "Got it" }).tap();
  await expect(a.page.getByTestId("iou").filter({ hasText: `${names.b} owes you one` }).first()).toContainText("settled");
  expect(await a.page.locator("main").innerText()).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-|@/);
  await a.context.close();
  await b.context.close();
});

test("Save my seat: A checks in and saves 2 seats in the garden; B sees it under Here now", async ({ browser }) => {
  const names = makeFriends();
  const a = await personOnIPhone(browser, "A");
  const b = await personOnIPhone(browser, "B");

  await a.page.goto("#/prices");
  await a.page.getByRole("searchbox", { name: "Search pubs by name" }).fill("Scout");
  await a.page.getByRole("link", { name: /^The Scout's Rest \(test\)/ }).tap();
  await a.page.getByRole("link", { name: "📍 Check in here" }).tap();
  await a.page.getByRole("button", { name: "Check in", exact: true }).tap();
  await expect(a.page.getByRole("heading", { name: "My check-ins" })).toBeVisible();
  await a.page.goto("#/friends/seat");
  await a.page.getByLabel("Where are you?").selectOption("garden");
  await a.page.getByLabel("Seats saved").fill("2");
  await a.page.getByLabel("Note").fill("Under the big umbrella");
  await a.page.getByRole("button", { name: "Save", exact: true }).tap();
  await expect(a.page.getByTestId("toast").filter({ hasText: "Saved: your friends can see it on your check-in." })).toBeVisible();
  // A's own Friends page: the saved-seat card under the check-in (my_current_check_in, like the app)
  await a.page.goto("#/friends");
  await expect(a.page.getByTestId("my-seat")).toContainText("Seat saved at The Scout's Rest (test)");
  await expect(a.page.getByTestId("my-seat")).toContainText("In the garden · saving 2 seats · Under the big umbrella");

  await b.page.goto("#/friends");
  await expect(b.page.getByRole("listitem", { name: `${names.a} at The Scout's Rest (test)` }).getByTestId("friend-spot"))
    .toHaveText("🪑 In the garden · saving 2 seats · Under the big umbrella");
  await a.context.close();
  await b.context.close();
});
