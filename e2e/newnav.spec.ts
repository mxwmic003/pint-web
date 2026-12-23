import { test, expect, devices, type Browser, type BrowserContextOptions } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { authFile, type Who } from "./helpers";
import { contrastFails, describeFails } from "./contrast";

// The new navigation (NAV_PROTO.md, phase 1, PARITY GAP 16; Michael 16 Dec). It's behind the new_nav switch, off on the
// live site; on the test build each test turns it on for itself (localStorage "newNav"), so the rest of the suite still
// runs the old tabs. Explore · 🍺 · Market, Me from your picture, the Wallet in Me, For you over the map, and the 🍺 as
// the private "I'm here" (the location never sent) with pour to rate.
const LAMP = { latitude: 51.508, longitude: -0.1265 };            // The Lamplighter (test); The Scout's Rest is 121 m away
const FAR_AWAY = { latitude: 51.53, longitude: -0.09 };
const SHOTS = "design/k-screenshots/new-nav-16dec";

async function newNav(browser: Browser, who: Who, extra: BrowserContextOptions = {}) {
  const context = await browser.newContext({ ...devices["iPhone 15"], storageState: authFile(who), ...extra });
  await context.addInitScript(() => localStorage.setItem("newNav", "1"));
  return { context, page: await context.newPage() };
}

test("switch off (as on the live site): the old tab bar, no 🍺", async ({ browser }) => {
  const context = await browser.newContext({ ...devices["iPhone 15"], storageState: authFile("A") });
  const page = await context.newPage();
  await page.goto("#/home");
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Wallet" })).toBeVisible();
  await expect(page.getByTestId("nav-pint")).toHaveCount(0);
  await context.close();
});

test("three tabs, Me from your picture, the Wallet in Me, Your pints on Market, For you over the map", async ({ browser }) => {
  const { context, page } = await newNav(browser, "A");
  await page.goto("#/home");                                          // Home and Explore both open the map
  await expect(page).toHaveURL(/#\/map$/);
  const bar = page.getByRole("navigation", { name: "Main" });
  await expect(bar.getByRole("link")).toHaveText(["Explore", "Market"]);
  await expect(bar.getByRole("button", { name: "I'm here: rate a pint or report a price" })).toBeVisible();
  await expect(bar.getByRole("link", { name: /Wallet|Home|Me/ })).toHaveCount(0);

  // For you: a panel over the map, as on the app (Michael 16 Dec), opened from "For you ⌃" next to List | Map
  const forYou = page.getByTestId("nav-foryou-toggle");
  const panel = page.getByRole("region", { name: "For you", exact: true });
  await expect(forYou).toHaveAttribute("aria-expanded", "false");
  await expect(panel).toHaveCount(0);
  await forYou.click();
  await expect(forYou).toHaveAttribute("aria-expanded", "true");
  await expect(panel.getByText("Cheapest pint near you")).toBeVisible();
  await expect(page.getByRole("heading", { name: "For you", exact: true })).toBeFocused();
  // it never covers the 🍺, the tab bar or the List | Map switch
  const p = (await panel.boundingBox())!;
  for (const el of [page.getByTestId("nav-pint"), bar, page.getByRole("group", { name: "Show the pubs as" })]) {
    expect(p.y + p.height, "the panel stops above it").toBeLessThanOrEqual((await el.boundingBox())!.y);
  }
  await page.getByRole("button", { name: "🗺 Map" }).click();               // "Map" closes it
  await expect(panel).toHaveCount(0);
  await forYou.click(); await page.keyboard.press("Escape");                  // so does Escape
  await expect(panel).toHaveCount(0);
  await expect(forYou).toBeFocused();

  await page.getByRole("button", { name: "Me", exact: true }).click();               // your picture opens Me, with the Wallet
  await expect(page).toHaveURL(/#\/account$/);
  await page.getByTestId("nav-wallet").click();
  await expect(page).toHaveURL(/#\/wallet$/);
  await page.getByRole("link", { name: "Me", exact: true }).click();     // "‹ Me" back from the Wallet, as on the app
  await expect(page).toHaveURL(/#\/account$/);
  await bar.getByRole("link", { name: "Market" }).click();              // Market: Your pints
  await page.getByTestId("nav-your-pints").click();
  await expect(page).toHaveURL(/#\/wallet$/);
  await context.close();
});

test("the 🍺 is the private I'm here: pick the pub, pour to rate with the keyboard and − / +; the location is never sent", async ({ browser }) => {
  const { context, page } = await newNav(browser, "A", { geolocation: LAMP, permissions: ["geolocation"] });
  const sent: string[] = [];
  page.on("request", (r) => sent.push(r.url() + " " + (r.postData() ?? "")));
  // friends is set up inside friends.spec and cleared by the reset, so here the answer is faked: A has friends set up
  await page.route("**/rest/v1/rpc/friends_me", (route) => route.fulfill({ json: { set_up: true, username: "pretend_a" } }));
  await page.goto("#/map");
  await page.getByTestId("nav-pint").click();
  const sheet = page.getByRole("dialog", { name: "I'm here" });
  await expect(sheet.getByText("Which pub are you in?")).toBeVisible({ timeout: 20_000 });   // two pubs within 150 m
  await sheet.getByRole("button", { name: /^The Lamplighter \(test\)/ }).click();
  await expect(sheet.getByTestId("nav-here")).toHaveText("📍 You're at The Lamplighter (test)");
  await expect(sheet.getByTestId("nav-tell-friends")).toHaveAttribute("href", /#\/friends\/check-in\/\d+$/);   // only if you choose

  await sheet.getByRole("button", { name: "Rate a pint" }).click();
  await sheet.getByRole("group", { name: "Which pint" }).getByRole("button").first().click();
  const glass = sheet.getByRole("slider", { name: "Score, 1 to 10" });
  await expect(glass).toHaveAttribute("aria-valuetext", "Not rated yet");
  await glass.focus();
  await page.keyboard.press("Home");                                    // 1 to 10 on the glass (Michael 16 Dec): never 0
  await page.keyboard.press("ArrowDown");
  await expect(glass).toHaveAttribute("aria-valuetext", "1 out of 10");
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowDown");
  await expect(glass).toHaveAttribute("aria-valuenow", "9");
  await sheet.getByRole("button", { name: "Raise score" }).click();
  await sheet.getByRole("button", { name: "Lower score" }).click();
  await sheet.getByRole("button", { name: "Lower score" }).click();
  await expect(glass).toHaveAttribute("aria-valuetext", "8 out of 10");
  // no Save button (Michael 17 Dec, as on the app): about 1 s after the last key it saves by itself, once
  await expect(sheet.getByTestId("pour-save")).toHaveCount(0);
  await expect(sheet.getByTestId("pour-said")).toHaveText("Saved, 8 out of 10", { timeout: 5_000 });
  await expect(sheet.getByTestId("pour-saved")).toHaveText("Saved 8/10 ·Undo");
  const rates = sent.filter((s) => s.includes("/rpc/rate_pint"));
  expect(rates.length, "one save for all those steps, not one per step").toBe(1);
  expect(rates[0]).toContain('"p_score":8');
  expect(rates[0], "no head chosen: p_freshness left out").not.toContain("p_freshness");
  // Undo: there was no rating before, so it's removed again
  await sheet.getByTestId("pour-saved").getByRole("button", { name: "Undo" }).click();
  await expect(sheet.getByTestId("pour-said")).toHaveText("Undone, rating removed");
  await expect(glass).toHaveAttribute("aria-valuetext", "Not rated yet");
  await expect(sheet.getByRole("group", { name: "Which pint" }).getByRole("button").first()).not.toContainText("you gave");
  // rate it again, for real
  await glass.focus(); await page.keyboard.press("End"); await page.keyboard.press("ArrowDown"); await page.keyboard.press("ArrowDown");
  await expect(sheet.getByTestId("pour-said")).toHaveText("Saved, 8 out of 10", { timeout: 5_000 });
  await expect(sheet.getByRole("group", { name: "Which pint" }).getByRole("button").first()).toContainText("you gave 8");
  // the head (45a, live 17 Dec): Fresh saves about 1 s later, as 2; Undo puts back 8 with no head
  await sheet.getByRole("radiogroup", { name: "Freshness" }).getByRole("radio", { name: "Fresh" }).click();
  await expect(sheet.getByTestId("pour-said")).toHaveText("Saved, 8 out of 10", { timeout: 5_000 });
  await expect.poll(() => sent.filter((s) => s.includes("/rpc/rate_pint") && s.includes('"p_freshness":2')).length).toBe(1);

  const pubCall = sent.find((s) => s.includes("/rpc/ratings_here"));
  expect(pubCall, "I'm here was sent").toBeTruthy();
  expect(sent.filter((s) => /51\.50|-0\.12|latitude|longitude/.test(s) && /rpc\//.test(s)), "no location in any call").toEqual([]);
  await context.close();
});

test("pour by sliding a finger up the glass; reduced motion: no pouring animation", async ({ browser }) => {
  const { context, page } = await newNav(browser, "A", { geolocation: LAMP, permissions: ["geolocation"], reducedMotion: "reduce" });
  await page.goto("#/map");
  await page.getByTestId("nav-pint").click();
  const sheet = page.getByRole("dialog", { name: "I'm here" });
  await sheet.getByRole("button", { name: /^The Lamplighter \(test\)/ }).click({ timeout: 20_000 });
  await sheet.getByRole("button", { name: "Rate a pint" }).click();
  await sheet.getByRole("group", { name: "Which pint" }).getByRole("button").first().click();
  await expect(sheet.locator(".pour")).toHaveAttribute("data-still", "1");
  const g = (await sheet.getByTestId("pour-glass").boundingBox())!;
  await page.mouse.move(g.x + g.width / 2, g.y + g.height - 6);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(g.x + g.width / 2, g.y + g.height - 6 - i * 16);
  await page.mouse.up();
  const v = Number(await sheet.getByTestId("pour-glass").getAttribute("aria-valuenow"));
  expect(v).toBeGreaterThan(4);
  await page.mouse.move(g.x + g.width / 2, g.y + g.height - 10);               // the lowest pour counts as 1
  await page.mouse.down(); await page.mouse.move(g.x + g.width / 2, g.y + g.height - 2); await page.mouse.up();
  await expect(sheet.getByTestId("pour-glass")).toHaveAttribute("aria-valuenow", "1");
  // lifting the finger saves at once; "Saved 1/10 · Undo" shows for 5 s, then goes
  await expect(sheet.getByTestId("pour-saved")).toHaveText("Saved 1/10 ·Undo", { timeout: 3_000 });
  await page.mouse.move(0, 0);
  await expect(sheet.getByTestId("pour-saved")).toHaveCount(0, { timeout: 8_000 });
  expect(await sheet.locator(".pour-beer").evaluate((e) => getComputedStyle(e).transitionDuration)).toBe("0s");
  await context.close();
});

test("Tell friends I'm here only shows once friends is set up (as on the app)", async ({ browser }) => {
  const { context, page } = await newNav(browser, "A", { geolocation: LAMP, permissions: ["geolocation"] });
  await page.route("**/rest/v1/rpc/friends_me", (route) => route.fulfill({ json: { set_up: false } }));
  await page.goto("#/map");
  await page.getByTestId("nav-pint").click();
  const sheet = page.getByRole("dialog", { name: "I'm here" });
  await sheet.getByRole("button", { name: /^The Lamplighter \(test\)/ }).click({ timeout: 20_000 });
  await expect(sheet.getByRole("button", { name: "Rate a pint" })).toBeVisible();
  await expect(sheet.getByTestId("nav-tell-friends")).toHaveCount(0);
  await context.close();
});

test("too far from any pub: the 🍺 says so and names the nearest", async ({ browser }) => {
  const { context, page } = await newNav(browser, "A", { geolocation: FAR_AWAY, permissions: ["geolocation"] });
  await page.goto("#/market");
  await page.getByTestId("nav-pint").click();
  await expect(page.getByTestId("nav-none-close")).toContainText("No pub within 150 m of you.", { timeout: 20_000 });
  await context.close();
});

for (const scheme of ["light", "dark"] as const) {
  test(`screenshots and contrast, ${scheme}`, async ({ browser }) => {
    mkdirSync(SHOTS, { recursive: true });
    const { context, page } = await newNav(browser, "A", { geolocation: LAMP, permissions: ["geolocation"], colorScheme: scheme });
    const low: string[] = [];
    const shot = async (n: string) => {
      await page.waitForTimeout(800);
      await page.screenshot({ path: `${SHOTS}/${n}-${scheme}.png` });
      const f = await contrastFails(page); if (f.length) low.push(`${n}:\n${describeFails(f)}`);
    };
    await page.route("**/rest/v1/rpc/friends_me", (route) => route.fulfill({ json: { set_up: true, username: "pretend_a" } }));   // show Tell friends
    await page.goto("#/map");
    await page.locator(".map-pint").first().waitFor({ timeout: 30_000 });
    await shot("1-explore-map");
    await page.getByTestId("nav-foryou-toggle").click(); await shot("2-for-you");
    await page.getByTestId("nav-foryou-toggle").click();
    await page.getByTestId("nav-pint").click();
    const sheet = page.getByRole("dialog", { name: "I'm here" });
    await expect(sheet.getByText("Which pub are you in?")).toBeVisible({ timeout: 20_000 });
    await shot("3-which-pub");
    await sheet.getByRole("button", { name: /^The Lamplighter \(test\)/ }).click();
    await expect(sheet.getByTestId("nav-here")).toBeVisible(); await shot("4-im-here");
    await sheet.getByRole("button", { name: "Rate a pint" }).click();
    await sheet.getByRole("group", { name: "Which pint" }).getByRole("button").first().click();
    await sheet.getByRole("slider").focus(); for (let i = 0; i < 7; i++) await page.keyboard.press("ArrowUp");
    await shot("5-pour-to-rate");
    await sheet.getByRole("button", { name: "Close" }).or(sheet.getByRole("button", { name: "Back" })).first().click();
    await page.keyboard.press("Escape");
    await page.goto("#/account"); await expect(page.getByTestId("nav-wallet")).toBeVisible(); await shot("6-me-with-wallet");
    await page.goto("#/market"); await expect(page.getByTestId("nav-your-pints")).toBeVisible(); await shot("7-market-your-pints");
    expect(low.join("\n\n"), "text below WCAG AA").toBe("");
    await context.close();
  });
}
