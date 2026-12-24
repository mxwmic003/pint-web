import { test, expect, devices, type Browser, type Page } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { authFile, testValue, type Who, openForYou } from "./helpers";

// Progression (46a; Michael 19 Dec; the app's Unlocks.swift). Four parts appear when the app knows enough, never as a
// prize: Pints you'd like, Your taste, Your locals, Friends extras. One soft "Coming next" card (the server's words, no
// counts), and Me › Settings › Features to switch any of them on early, or off (kept in the browser). Your locals is
// counted in the browser only. Most tests fake my_unlocks so each state is certain; the first one uses the real server.
const SHOTS = "design/k-screenshots/progression-19dec";
type Ready = Partial<Record<"pints_you_like" | "your_taste" | "friends_extras", boolean>>;

async function person(browser: Browser, who: Who, ready?: Ready, scheme: "light" | "dark" = "light") {
  const context = await browser.newContext({ ...devices["iPhone 15"], storageState: authFile(who), colorScheme: scheme });
  const page = await context.newPage();
  if (ready) await fakeUnlocks(page, ready);
  return { context, page };
}

/** my_unlocks answers as if these parts were ready (Your locals is always null: the browser decides) */
async function fakeUnlocks(page: Page, ready: Ready) {
  // the same columns my_unlocks returns, from the server's own rules (no waiting on the real answer)
  const rows = rules().map(({ feature, label, kind, next_step, why, early_note }) => ({ feature, label, kind, next_step, why, early_note,
    unlocked: kind === "on_device" ? null : ready[feature as keyof Ready] ?? false }));
  await page.route(/\/rest\/v1\/rpc\/my_unlocks/, (route) => route.fulfill({ json: rows }));
}

const rules = () => JSON.parse(testValue("select json_agg(r order by sort) from unlock_rules r")) as
  { feature: string; label: string; kind: string; next_step: string; why: string; early_note: string }[];

test("the real server: my_unlocks gets only a yes/no, answers all 4 parts, and never a count", async ({ browser }) => {
  const { context, page } = await person(browser, "A");
  const call = page.waitForRequest(/\/rpc\/my_unlocks/);
  const answer = page.waitForResponse(/\/rpc\/my_unlocks/);
  await openForYou(page);
  expect(Object.keys((await call).postDataJSON())).toEqual(["p_has_prefs"]);
  const rows = (await (await answer).json()) as Record<string, unknown>[];
  expect(rows.map((r) => r.feature)).toEqual(["pints_you_like", "your_taste", "your_locals", "friends_extras"]);
  expect(rows.find((r) => r.feature === "your_locals")!.unlocked).toBeNull();
  for (const r of rows) expect(Object.keys(r).sort()).toEqual(["early_note", "feature", "kind", "label", "next_step", "unlocked", "why"]);
  await context.close();
});

test("nothing ready: one Coming next card with the server's line and a Why?, no picks, no counts", async ({ browser }) => {
  const r = rules();
  const { context, page } = await person(browser, "A", {});
  await openForYou(page);
  const card = page.getByTestId("coming-next");
  await expect(card).toHaveCount(1);
  await expect(card.getByRole("heading", { name: "Coming next" })).toBeVisible();
  await expect(page.getByTestId("coming-next-line")).toHaveText(r[0].next_step);
  await expect(card).not.toContainText(/\d/);
  await expect(page.getByTestId("coming-next-reason")).toHaveCount(0);
  await page.getByTestId("coming-next-why").click();
  await expect(page.getByTestId("coming-next-reason")).toHaveText(r[0].why);
  await expect(page.getByRole("region", { name: "Picks for you" })).toHaveCount(0);
  await context.close();
});

test("Pints you'd like ready: the picks show and Coming next moves on to Your taste", async ({ browser }) => {
  const r = rules();
  const { context, page } = await person(browser, "A", { pints_you_like: true });
  await openForYou(page);
  await expect(page.getByRole("region", { name: "Picks for you" })).toBeVisible();
  await expect(page.getByTestId("coming-next-line")).toHaveText(r.find((x) => x.feature === "your_taste")!.next_step);
  await context.close();
});

test("Settings › Features: switch Your taste on early (the early note on Me), and switch ready picks off", async ({ browser }) => {
  const r = rules();
  const { context, page } = await person(browser, "A", { pints_you_like: true });
  await page.goto("#/account/settings");
  await page.getByTestId("settings-features").click();
  await expect(page).toHaveURL(/#\/account\/settings\/features$/);
  for (const x of r) await expect(page.getByTestId(`feature-${x.feature}`)).toContainText(x.label);
  await expect(page.getByTestId("feature-pints_you_like")).toContainText("Ready");
  await expect(page.getByText("Turns on by itself when it's ready. Switch it on or off any time.")).toBeVisible();

  const taste = page.getByTestId("feature-your_taste").getByRole("switch");
  await expect(taste).not.toBeChecked();
  await taste.click({ force: true });
  await expect(taste).toBeChecked();
  await page.getByTestId("feature-pints_you_like").getByRole("switch").click({ force: true });
  expect(await page.evaluate(() => [localStorage.getItem("feature.your_taste"), localStorage.getItem("feature.pints_you_like")]))
    .toEqual(["on", "off"]);

  await page.goto("#/account");
  const mine = page.getByTestId("your-taste");
  await expect(mine.getByRole("heading", { name: "Your taste" })).toBeVisible();
  // A's own chips if A has rated with notes on TEST, otherwise the server's early note
  await expect(page.getByTestId("your-taste-line")).toHaveText(new RegExp(`^([a-z-]+( · [a-z-]+){0,2}|${r[1].early_note.replace(/[.:]/g, "\\$&")})$`));
  await openForYou(page);
  await expect(page.getByRole("region", { name: "Picks for you" })).toHaveCount(0);   // switched off by hand
  await expect(page.getByTestId("coming-next")).toHaveCount(1);                       // Your locals is next
  await context.close();
});

test("Your locals: one pub opened on 3 different days, counted in the browser only, shows on Home with its price", async ({ browser }) => {
  const lamp = Number(testValue("select id from pubs where name = 'The Lamplighter (test)'"));
  const { context, page } = await person(browser, "A", { pints_you_like: true, your_taste: true });
  const sent: string[] = [];
  page.on("request", (q) => { if (/localsDays/.test((q.postData() ?? "") + q.url())) sent.push(q.url()); });
  await page.goto(`#/prices/pub/${lamp}`);
  await expect(page.getByRole("heading", { name: "The Lamplighter (test)" }).first()).toBeVisible();
  const today = await page.evaluate(() => JSON.parse(localStorage.getItem("localsDays") ?? "{}"));
  expect(Object.keys(today)).toEqual([String(lamp)]);
  await openForYou(page);
  await expect(page.getByTestId("your-locals")).toHaveCount(0);                    // one day isn't a local
  await page.evaluate((id) => {                                                    // two earlier days in the last 60
    const d = (n: number) => { const t = new Date(Date.now() - n * 86_400_000); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`; };
    const all = JSON.parse(localStorage.getItem("localsDays")!);
    all[String(id)] = [d(9), d(3), ...all[String(id)]];
    localStorage.setItem("localsDays", JSON.stringify(all));
  }, lamp);
  await page.reload();
  await openForYou(page);
  const locals = page.getByTestId("your-locals");
  await expect(locals.getByRole("heading", { name: "Your locals" })).toBeVisible();
  await expect(locals.getByRole("link", { name: /^The Lamplighter \(test\)/ })).toBeVisible();
  await expect(locals).toContainText("Worked out in this browser, never sent.");
  expect(sent).toEqual([]);
  await context.close();
});

test("Friends extras: until there's a friend, no Here now, Save my seat or Pint IOUs, and one soft line", async ({ browser }) => {
  const r = rules();
  // friends is set up inside friends.spec and cleared by the reset, so here the answer is faked (as newnav.spec)
  const setUp = (pg: Page) => pg.route("**/rest/v1/rpc/friends_me", (route) => route.fulfill({ json: { set_up: true, username: "pretend_a" } }));
  const { context, page } = await person(browser, "A", {});
  await setUp(page);
  await page.goto("#/friends");
  await expect(page.getByTestId("friends-coming-next")).toHaveText(r.find((x) => x.feature === "friends_extras")!.next_step);
  await expect(page.getByRole("group", { name: "Show" }).getByRole("button", { name: "Here now" })).toHaveCount(0);
  await expect(page.getByTestId("friends-ious")).toHaveCount(0);
  await expect(page.getByTestId("friends-save-seat")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "＋ Add a friend" })).toBeVisible();
  await context.close();

  const ready = await person(browser, "A", { friends_extras: true });
  await setUp(ready.page);
  await ready.page.goto("#/friends");
  await expect(ready.page.getByRole("group", { name: "Show" }).getByRole("button", { name: "Here now" })).toBeVisible();
  await expect(ready.page.getByTestId("friends-ious")).toBeVisible();
  await expect(ready.page.getByTestId("friends-coming-next")).toHaveCount(0);
  await ready.context.close();
});

test("new navigation: Coming next sits in the For you panel over the map", async ({ browser }) => {
  const { context, page } = await person(browser, "A", {});
  await context.addInitScript(() => localStorage.setItem("newNav", "1"));
  await page.goto("#/map");
  await page.getByTestId("nav-foryou-toggle").click();
  await expect(page.getByTestId("nav-foryou").getByTestId("coming-next")).toBeVisible();
  await context.close();
});

test("screenshots: Coming next and Features, light and dark", async ({ browser }) => {
  mkdirSync(SHOTS, { recursive: true });
  for (const scheme of ["light", "dark"] as const) {
    const { context, page } = await person(browser, "A", { pints_you_like: true }, scheme);
    await openForYou(page);
    await page.getByTestId("coming-next-why").click();
    await page.getByTestId("coming-next").screenshot({ path: `${SHOTS}/coming-next-${scheme}.png` });
    await page.goto("#/account/settings/features");
    await expect(page.getByTestId("feature-your_locals")).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/features-${scheme}.png` });
    await context.close();
  }
});
