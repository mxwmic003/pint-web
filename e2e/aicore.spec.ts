import { test, expect, devices, type Browser } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { accounts, authFile, openForYou, testValue, type Who } from "./helpers";
import { contrastFails, describeFails } from "./contrast";

// AI core, the web's part (pint-scraper AI_CORE_PLAN.md item 9; 47c–47e on TEST; the app's AICore.swift, word for word).
// The opt-in at the welcome (off until chosen), Me › What we think you like (Reset, Turn off), For you in the plan's order
// with today's order as the fallback, the plan's shortcuts, the assistant in Ask (and its plain fallback), Me › Alerts.
// Uses B (learning and alert switches are put back as they were at the end of each test).
const SHOTS = "design/screenshots/ai-core-24dec";
const welcomeDone = () => { try { localStorage.setItem("welcomeDone", "true"); localStorage.setItem("installHintDismissed", "1"); } catch { /* */ } };

async function person(browser: Browser, who: Who | null, scheme: "light" | "dark" = "light") {
  const context = await browser.newContext({ ...devices["iPhone 15"], colorScheme: scheme, ...(who ? { storageState: authFile(who) } : {}) });
  await context.addInitScript(welcomeDone);
  return { context, page: await context.newPage() };
}
const learningOf = (who: Who) => testValue(
  "select count(*) from taste_profiles t join auth.users u on u.id = t.user_id where u.email = :'e'", { e: accounts[who].email });
const alertsOn = (who: Who) => testValue(
  "select count(*) from alert_choices c join auth.users u on u.id = c.user_id where u.email = :'e'", { e: accounts[who].email });
/** Back as it was: B learns nothing and has no alert kinds on (TEST only) */
const turnOffEverything = () => testValue(`
  delete from taste_profiles where user_id = (select id from auth.users where email = :'e');
  delete from alert_choices where user_id = (select id from auth.users where email = :'e');
  select 1`, { e: accounts.B.email });

test("the welcome: Let Pint Trader learn what you like is off until chosen; a yes is sent at the next sign-in, with the answers", async ({ browser }) => {
  const g = await person(browser, null);
  await g.context.clearCookies();
  await g.page.addInitScript(() => localStorage.removeItem("welcomeDone"));
  await g.page.goto("#/welcome");
  await g.page.getByRole("button", { name: "Sign up" }).click();
  await g.page.getByRole("button", { name: "Next" }).click();
  await g.page.getByRole("button", { name: "Guinness" }).click();
  await g.page.getByRole("button", { name: "Next" }).click();
  await g.page.getByRole("button", { name: "Next" }).click();
  const learn = g.page.getByTestId("onboarding-learn");
  // Michael's approved wording (30 Dec), word for word, with the Privacy policy link
  await expect(learn.getByTestId("learn-text")).toHaveText("We use the pints you rate and the pubs you look at to suggest pints and pubs you'll probably like. This is saved on our server, linked to your account. Only you see it in the app; it's never shown to other people, sold or shared, and only Pint Trader staff can access it if needed to run the service. You can see it, reset it or turn it off any time in Me › What we think you like. If you turn learning off or delete your account, we delete it within 30 days. Privacy policy");
  await expect(learn.getByRole("link", { name: "Privacy policy" })).toHaveAttribute("href", "#/privacy");
  await expect(learn.getByRole("switch", { name: "Let Pint Trader learn what you like" })).not.toBeChecked();   // off by default
  await learn.locator("label.toggle").click();
  await expect(learn.getByRole("switch")).toBeChecked();
  mkdirSync(SHOTS, { recursive: true });
  await g.page.screenshot({ path: `${SHOTS}/welcome-learn-light.png` });
  await g.page.getByRole("button", { name: "Done" }).click();
  expect(await g.page.evaluate(() => [localStorage.getItem("tasteLearningChoice"), localStorage.getItem("tasteLearningPending")])).toEqual(["true", "true"]);
  await g.context.close();

  // signed in (B), with that yes still waiting in this browser: it's sent once, with the welcome's drinks as the start
  const b = await person(browser, "B");
  try {
    await b.page.addInitScript(() => {
      localStorage.setItem("tasteLearningChoice", "true"); localStorage.setItem("tasteLearningPending", "true");
      localStorage.setItem("preferences", JSON.stringify({ uses: [], drinks: ["Guinness"], vibes: [], homeArea: "" }));
    });
    const sent = b.page.waitForRequest(/\/rpc\/set_taste_learning/);
    await b.page.goto("#/map");
    expect((await sent).postDataJSON()).toEqual({ p_on: true, p_start: { types: { Stout: 1 }, features: {} } });
    await expect.poll(() => learningOf("B")).toBe("1");
    await expect.poll(() => b.page.evaluate(() => localStorage.getItem("tasteLearningPending"))).toBe("false");
  } finally {
    turnOffEverything();
    await b.context.close();
  }
});

test.beforeEach(() => { turnOffEverything(); });

test("Me › What we think you like: see it, reset it (confirmed), turn it off (confirmed: deleted)", async ({ browser }) => {
  const { context, page } = await person(browser, "B");
  try {
    await page.goto("#/account");
    const row = page.getByTestId("me-taste-profile");
    await expect(row).toContainText("Off. Switch on to let Pint Trader learn from your ratings.");
    await row.click();
    await expect(page.getByRole("heading", { level: 1, name: "What we think you like" })).toBeVisible();
    await expect(page.getByTestId("taste-off")).toHaveText("Learning is off, so nothing about your taste is kept on Pint Trader's server. Picks in For you are still worked out in your browser.");
    const learn = page.getByRole("switch", { name: "Let Pint Trader learn what you like" });
    await expect(learn).not.toBeChecked();
    await page.locator("label.toggle", { hasText: "Let Pint Trader learn what you like" }).click();
    await expect(learn).toBeChecked();
    await expect(page.getByTestId("taste-types")).toBeVisible();
    await expect(page.getByTestId("taste-not-for-me")).toHaveText('No pubs marked "Not for me"');
    expect(learningOf("B")).toBe("1");

    await page.getByTestId("taste-reset").click();
    const reset = page.getByRole("alertdialog", { name: "Reset what we've learned?" });
    await expect(reset).toContainText('Your welcome answers, what we learned from your ratings and "Not for me" are cleared.');
    const resetCall = page.waitForRequest(/\/rpc\/reset_taste_profile/);
    await reset.getByRole("button", { name: "Reset" }).click();
    await resetCall;
    await expect(learn).toBeChecked();                                        // learning stays on

    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${SHOTS}/taste-${scheme}.png`, fullPage: true });
      expect(describeFails(await contrastFails(page)), `contrast (${scheme})`).toBe("");
    }

    await page.locator("label.toggle", { hasText: "Let Pint Trader learn what you like" }).click();
    const off = page.getByRole("alertdialog", { name: "Turn off learning?" });
    await expect(off).toContainText("This deletes what we've learned.");
    await off.getByRole("button", { name: "Turn off and delete" }).click();
    await expect(page.getByTestId("taste-off")).toBeVisible();
    await expect.poll(() => learningOf("B")).toBe("0");                       // deleted on the server
  } finally {
    turnOffEverything();
    await context.close();
  }
});

test("For you follows the experience plan: its order, its shortcuts and compact spacing; an odd plan means today's order", async ({ browser }) => {
  const { context, page } = await person(browser, "B");
  const plan = { version: 1, card_order: ["best_rated", "pint_stats"], bring_forward: ["price_scout", "best_rated", "passport"], tone: "plain", theme: "system", density: "compact", alert_kinds: [] };
  await page.route("**/rest/v1/rpc/my_experience", (route) => route.fulfill({ json: { plan, source: "ai" } }));
  const panel = await openForYou(page);
  const best = panel.locator('a.link-row[href="#/prices/best"]');   // the card (the shortcut chip has the same words)
  const cheapest = panel.getByTestId("home-cheapest");
  await expect(best).toBeVisible();
  await expect(cheapest).toBeVisible();
  expect((await best.boundingBox())!.y).toBeLessThan((await cheapest.boundingBox())!.y);   // moved up
  await expect(panel.locator(".home-cards")).toHaveAttribute("data-density", "compact");
  const chips = panel.getByTestId("home-forward");
  await expect(chips.getByRole("link")).toHaveText(["Price Scout", "Best rated", "Pint passport"]);
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.waitForTimeout(300);
    await panel.screenshot({ path: `${SHOTS}/for-you-plan-${scheme}.png` });
    expect(describeFails(await contrastFails(page)), `contrast (${scheme})`).toBe("");
  }
  await chips.getByRole("link", { name: "Price Scout" }).click();
  await expect(page).toHaveURL(/#\/account\/price-scout$/);
  await context.close();

  // a plan that breaks the rules (a money screen, too many shortcuts) is ignored: today's order, no shortcuts
  const odd = await person(browser, "B");
  await odd.page.route("**/rest/v1/rpc/my_experience", (route) => route.fulfill({ json: { plan: { ...plan, card_order: ["wallet"], bring_forward: ["buy", "a", "b", "c"] }, source: "ai" } }));
  const p2 = await openForYou(odd.page);
  await expect(p2.getByTestId("home-cheapest")).toBeVisible();
  expect((await p2.getByTestId("home-cheapest").boundingBox())!.y).toBeLessThan((await p2.getByRole("link", { name: /Best rated/ }).boundingBox())!.y);
  await expect(p2.getByTestId("home-forward")).toHaveCount(0);
  await expect(p2.locator(".home-cards")).toHaveAttribute("data-density", "comfortable");
  await odd.context.close();

  // the real server, for a guest: the default plan, so nothing moves
  const g = await person(browser, null);
  const answer = g.page.waitForResponse(/\/rpc\/my_experience/);
  await openForYou(g.page);
  expect(((await (await answer).json()) as { source: string }).source).toBe("default");
  await expect(g.page.getByTestId("home-forward")).toHaveCount(0);
  await g.context.close();
});

test("the plan's look (lager or stout) only for someone who never chose an appearance", async ({ browser }) => {
  const plan = { version: 1, card_order: [], bring_forward: [], tone: "friendly", theme: "stout", density: "comfortable", alert_kinds: [] };
  const a = await person(browser, "B");
  await a.page.route("**/rest/v1/rpc/my_experience", (route) => route.fulfill({ json: { plan, source: "ai" } }));
  await a.page.goto("#/map");
  await expect(a.page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await a.page.evaluate(() => [localStorage.getItem("appearance") ?? "system", localStorage.getItem("appearanceChosen")])).toEqual(["system", null]);   // never saved as their own choice
  await a.context.close();

  const b = await person(browser, "B");
  await b.page.addInitScript(() => { localStorage.setItem("appearance", "light"); localStorage.setItem("appearanceChosen", "true"); });
  await b.page.route("**/rest/v1/rpc/my_experience", (route) => route.fulfill({ json: { plan, source: "ai" } }));
  await b.page.goto("#/map");
  await b.page.waitForResponse(/\/rpc\/my_experience/);
  await expect(b.page.locator("html")).toHaveAttribute("data-theme", "light");
  await b.context.close();
});

test("the assistant in Ask: not deployed yet means the plain line and search still works; an answer shows its pubs and who wrote it", async ({ browser }) => {
  const { context, page } = await person(browser, "B");
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 51.5073519, longitude: -0.1277583 });
  await page.goto("#/home/ask");
  const box = page.getByTestId("assistant");
  await expect(box.getByRole("heading", { name: "Ask the assistant" })).toBeVisible();
  await expect(box.getByRole("group", { name: "What to ask" }).getByRole("button")).toHaveText(
    ["Plan my night", "Find a pub", "Compare prices", "Explain my practice portfolio", "A crawl for a group"]);
  await expect(box.getByTestId("assistant-job-find_pub")).toHaveAttribute("aria-pressed", "true");
  await expect(box).toContainText("Sends only your words, the city and, if your browser already knows it, roughly where you are (to about 100 m).");

  // the real TEST project: the function isn't deployed (or fails): the plain line, and search below still works
  await box.getByTestId("assistant-field").fill("somewhere with a beer garden");
  await box.getByTestId("assistant-ask").click();
  await expect(box.getByTestId("assistant-unavailable")).toHaveText("The assistant isn't available yet. Search still works.");
  await page.getByLabel("Ask in plain English").fill("stout");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByRole("region", { name: "Results" })).toBeVisible();

  // an answer (faked here until the function is deployed): only the words, the job, the city and a rounded location are sent
  const pub = Number(testValue("select id from pubs where name = 'The Lamplighter (test)'"));
  let body: Record<string, unknown> = {};
  await page.route("**/functions/v1/assistant", async (route) => {
    body = route.request().postDataJSON();
    await route.fulfill({ json: { text: "The Lamplighter has a beer garden and Guinness at a fair price.", pubs: [{ id: pub, name: "The Lamplighter (test)", area: "Covent Garden" }], prices: [], source: "ai", job: "find_pub" } });
  });
  await page.getByRole("button", { name: "📍 Search near me" }).click().catch(() => { /* already known */ });
  await box.getByTestId("assistant-job-compare_prices").click();
  await expect(box.getByTestId("assistant-field")).toHaveAttribute("placeholder", "e.g. Guinness near me");
  await box.getByTestId("assistant-field").fill("Guinness near me");
  await box.getByTestId("assistant-ask").click();
  await expect(box.getByTestId("assistant-answer")).toHaveText("The Lamplighter has a beer garden and Guinness at a fair price.");
  await expect(box.getByTestId("assistant-source")).toHaveText("Written by AI from Pint Trader's prices and ratings");
  expect(Object.keys(body).sort()).toEqual(body.lat === undefined ? ["city", "job", "text"] : ["city", "job", "lat", "lng", "text"]);
  expect(body).toMatchObject({ job: "compare_prices", text: "Guinness near me", city: "london" });
  if (body.lat !== undefined) expect(body).toMatchObject({ lat: 51.507, lng: -0.128 });
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.waitForTimeout(300);
    await box.screenshot({ path: `${SHOTS}/assistant-${scheme}.png` });
    expect(describeFails(await contrastFails(page)), `contrast (${scheme})`).toBe("");
  }
  await box.getByTestId("assistant-pub").click();
  await expect(page).toHaveURL(new RegExp(`/prices/pub/${pub}$`));

  // the plain answer says so
  await page.goto("#/home/ask");
  await page.route("**/functions/v1/assistant", (route) => route.fulfill({ json: { text: "Here are the closest pubs.", pubs: [], prices: [], source: "fallback", job: "find_pub" } }));
  await page.getByTestId("assistant-ask").click();
  await expect(page.getByTestId("assistant-source")).toHaveText("Plain answer (no AI)");
  await context.close();
});

test("Me › Alerts: every kind off until chosen; switch one on and off (real server); Why am I seeing this? and Fewer like this", async ({ browser }) => {
  const { context, page } = await person(browser, "B");
  try {
    await page.goto("#/account");
    const row = page.getByTestId("me-alerts");
    await expect(row).toContainText("Only the kinds you choose, at most 3 a day. Each says why you're seeing it.");
    await row.click();
    await expect(page.getByTestId("alerts-limits")).toHaveText("At most 3 a day, none between 23:00 and 10:00. Notifications come later; for now they're here.");
    await expect(page.getByTestId("alerts-empty")).toHaveText("No alerts yet. Choose the kinds you'd like, and they'll appear here.");
    await page.getByTestId("alerts-settings").click();
    await expect(page.getByRole("heading", { level: 1, name: "Choose your alerts" })).toBeVisible();
    const kinds = page.locator("[data-testid^='alert-kind-']");
    await expect(kinds.first()).toBeVisible();
    for (const s of await page.getByRole("switch").all()) await expect(s).not.toBeChecked();   // all off until chosen
    expect(alertsOn("B")).toBe("0");
    const first = kinds.first();
    await first.locator("label.toggle").click();
    await expect(first.getByRole("switch")).toBeChecked();
    await expect.poll(() => alertsOn("B")).toBe("1");
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${SHOTS}/alerts-choose-${scheme}.png`, fullPage: true });
      expect(describeFails(await contrastFails(page)), `contrast (${scheme})`).toBe("");
    }
    await first.locator("label.toggle").click();
    await expect(first.getByRole("switch")).not.toBeChecked();
    await expect.poll(() => alertsOn("B")).toBe("0");
  } finally {
    turnOffEverything();
  }

  // an alert (faked: TEST builds them nightly): the unread dot on Me, why, and Fewer like this (sent, never acted on here)
  const pub = Number(testValue("select id from pubs where name = 'The Lamplighter (test)'"));
  await page.route("**/rest/v1/rpc/my_alerts", (route) => route.fulfill({ json: [
    { id: 991, kind: "report_confirmed", title: "Your price was confirmed", body: "Guinness £6.20 at The Lamplighter (test), backed up by 2 visitors.", why: "You reported this price, and you chose \"Your report confirmed\".", pub_id: pub, created_at: "2026-12-23T18:00:00+00:00", is_read: false },
  ] }));
  let fewer: unknown = null;
  await page.route("**/rest/v1/rpc/alert_fewer", (route) => { fewer = route.request().postDataJSON(); return route.fulfill({ json: "2027-01-06T00:00:00+00:00" }); });
  await page.route("**/rest/v1/rpc/alert_read", (route) => route.fulfill({ json: true }));
  await page.goto("#/account");
  await expect(page.getByTestId("me-alerts-unread")).toHaveAttribute("aria-label", "1 unread");
  await page.getByTestId("me-alerts").click();
  const alert = page.getByTestId("alert");
  await expect(alert).toContainText("Your price was confirmed");
  await expect(alert).toContainText("23 Dec · Unread");
  await alert.getByTestId("alert-why-toggle").click();
  await expect(alert.getByTestId("alert-why")).toHaveText("You reported this price, and you chose \"Your report confirmed\".");
  await expect(alert).not.toContainText("Unread");                               // opening why marks it read
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${SHOTS}/alerts-${scheme}.png`, fullPage: true });
    expect(describeFails(await contrastFails(page)), `contrast (${scheme})`).toBe("");
  }
  await alert.getByTestId("alert-fewer").click();
  await expect.poll(() => fewer).toEqual({ p_id: 991 });
  await context.close();
});

test("guests: no Me rows and no assistant (search as before)", async ({ browser }) => {
  const g = await person(browser, null);
  await g.page.goto("#/account");
  await expect(g.page.getByLabel("Email")).toBeVisible();
  await expect(g.page.getByTestId("me-taste-profile")).toHaveCount(0);
  await expect(g.page.getByTestId("me-alerts")).toHaveCount(0);
  await g.page.goto("#/home/ask");
  await expect(g.page.getByLabel("Ask in plain English")).toBeVisible();
  await expect(g.page.getByTestId("assistant")).toHaveCount(0);
  await g.context.close();
});
