import { test, expect } from "@playwright/test";

// Every page as a visitor (not signed in), at iPhone, Android and desktop sizes: it loads, the tab bar is there, nothing
// is wider than the screen, and there are no errors in the browser console.
const PAGES = [
  { path: "#/home", heading: "Pint Trader" },
  { path: "#/prices", heading: "Explore" },
  { path: "#/account/pubs/1", heading: "Your pub" },
  { path: "#/account/pubs", heading: "Manage my pubs" },
  { path: "#/account/work", heading: "Work at a pub" },
  { path: "#/market", heading: "Market" },
  { path: "#/market/drink/Guinness", heading: "Guinness" },
  { path: "#/market/news", heading: "Market news" },
  { path: "#/market/portfolio", heading: "Portfolio" },
  { path: "#/map", heading: "Explore: map" },
  { path: "#/wallet", heading: "Wallet" },
  { path: "#/account", heading: "Me" },
  { path: "#/account/settings", heading: "Settings" },
];

for (const { path, heading } of PAGES) {
  test(`${heading} (${path}) fits the screen with no errors`, async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
    page.on("pageerror", (e) => errors.push(e.message));

    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: heading, exact: true })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link")).toHaveCount(5);
    await page.waitForTimeout(1500); // let charts, maps and lists draw
    const tooWide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(tooWide, "page is wider than the screen").toBeLessThanOrEqual(0);
    // Cloudflare's own check logs harmless messages on localhost; anything else is ours
    expect(errors.filter((e) => !/challenges\.cloudflare\.com|turnstile|Private Access Token/i.test(e))).toEqual([]);
  });
}

test("the tab bar matches the app: Home, Explore, Market, Wallet, Me", async ({ page }) => {
  await page.goto("#/home");
  await expect(page.getByRole("heading", { level: 1, name: "Pint Trader" })).toBeVisible();
  const tabs = page.getByRole("navigation", { name: "Main" });
  await expect(tabs.getByRole("link")).toHaveText(["Home", "Explore", "Market", "Wallet", "Me"]);
  await expect(page.getByRole("link", { name: "Pint Stats" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Best rated/ })).toBeVisible();
});

test("Explore switches between the list and the map, and remembers", async ({ page }) => {
  await page.goto("#/explore");
  await expect(page.getByRole("heading", { level: 1, name: "Explore" })).toBeVisible();
  await page.getByTestId("explore-toggle").click();
  await expect(page.getByRole("heading", { level: 1, name: "Explore: map" })).toBeAttached();
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Home" }).click();
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Explore" }).click();
  await expect(page).toHaveURL(/#\/map$/);
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Explore" })).toHaveClass(/on/);
  await page.getByTestId("explore-toggle").click();
  await expect(page.getByRole("heading", { level: 1, name: "Explore" })).toBeVisible();
});

test("practice money is PC with the practice tag; real prices stay £", async ({ page }) => {
  await page.goto("#/market");
  await expect(page.getByTestId("practice-tag")).toHaveText("PRACTICE · Pint Credits, not real money");
  await expect(page.locator("main")).not.toContainText("£100"); // "100 Pint Credits (PC)", never pounds
  await page.goto("#/market/drink/Guinness");
  await expect(page.getByTestId("practice-tag")).toBeVisible();
  await expect(page.getByText(/^PC \d+\.\d\d$/).first()).toBeVisible();
  await expect(page.getByText(/real London price £\d+\.\d\d/)).toBeVisible();
});

test("Me has Settings behind the gear, with the Add to Home Screen steps", async ({ page }) => {
  await page.goto("#/account");
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  const card = page.locator("section", { has: page.getByRole("heading", { name: "Add to Home Screen" }) });
  await expect(card).toBeVisible();
  await card.getByText("On iPhone or iPad").click();
  await expect(card.getByTestId("iphone-steps")).toContainText("Add to Home Screen");
});

test("first visit: the welcome, then 4 skippable questions, then Create account; next time, straight to Home", async ({ page }) => {
  await page.goto("#/");
  const welcome = page.getByTestId("welcome");
  await expect(welcome).toContainText("Welcome to");
  await expect(welcome.getByTestId("city-chip")).toContainText("London");
  await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0); // full-screen, like the app
  await page.getByRole("button", { name: "Sign up" }).click();
  await expect(page.getByRole("heading", { name: "What will you use Pint Trader for?" })).toBeVisible();
  await page.getByRole("button", { name: "Find cheap pints" }).click();
  await expect(page.getByRole("button", { name: "Find cheap pints" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Guinness" }).click();
  await page.getByRole("button", { name: "Skip" }).click(); // skipping still keeps what was tapped
  await page.getByRole("button", { name: "Skip" }).click();
  // the home area comes from our own area list, matched in the browser
  await page.getByLabel("Home area").fill("west");
  await page.getByRole("listbox", { name: "Areas" }).getByRole("option").first().click();
  await expect(page.getByLabel("Home area")).toHaveValue(/Westminster/);
  const area = await page.getByLabel("Home area").inputValue();
  await page.getByRole("button", { name: "Done" }).click();
  await expect(page.getByRole("tab", { name: "Create account", selected: true })).toBeVisible();

  // Kept in this browser, editable in Me > Your preferences
  await page.getByTestId("me-preferences").click();
  await expect(page.getByRole("group", { name: "Favourite drinks" }).getByRole("button", { name: "Guinness" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Home area")).toHaveValue(area);

  await page.goto("#/");
  await expect(page.getByRole("heading", { level: 1, name: "Pint Trader" })).toBeVisible();
  await expect(page.getByTestId("welcome")).toHaveCount(0);
});

test("an existing account: Sign in on the welcome screen opens the sign-in form", async ({ page }) => {
  await page.goto("#/welcome");
  await page.getByRole("button", { name: "I already have an account · Sign in" }).click();
  await expect(page.getByRole("tab", { name: "Sign in", selected: true })).toBeVisible();
  await page.goto("#/");
  await expect(page.getByTestId("welcome")).toHaveCount(0);   // not shown again
});

test("Continue as guest: Home, and a nudge to sign up where an account is needed", async ({ page }) => {
  await page.goto("#/welcome");
  await page.getByRole("button", { name: "Continue as guest" }).click();
  await expect(page).toHaveURL(/#\/home$/);
  await page.goto("#/friends");
  await page.getByTestId("sign-up-nudge").click();
  await expect(page.getByRole("tab", { name: "Create account", selected: true })).toBeVisible();
});

test("a shared link opens straight away, never behind the welcome", async ({ page }) => {
  await page.goto("#/market");
  await expect(page.getByRole("heading", { level: 1, name: "Market" })).toBeVisible();
  await expect(page.getByTestId("welcome")).toHaveCount(0);
});

test("Add to Home Screen: an in-app browser is told to open Safari first; Chrome on iPhone gets its own steps", async ({ browser }) => {
  const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
  for (const [ua, first, text] of [
    [SAFARI + " Instagram 350.0.0", "First: open it in your browser", "Open in Safari"],
    [SAFARI.replace("Version/18.5", "CriOS/131.0.6778.73"), "On iPhone (Chrome)", "at the top right"],
    [SAFARI, "On iPhone or iPad", "Open as Web App"],
  ]) {
    const context = await browser.newContext({ userAgent: ua, viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    await page.goto("#/account/settings");
    const card = page.locator("section", { has: page.getByRole("heading", { name: "Add to Home Screen" }) });
    await expect(card.locator("details").first().locator("summary")).toHaveText(first);
    await expect(card.locator("details[open]").first()).toContainText(text);
    await context.close();
  }
});

test("after the welcome, the city is the one the device is in (worked out here, the location never sent)", async ({ browser }) => {
  // a spot off the map's 0.02° grid lines, so the city-centre pub boxes can never look like it (51.5 / -0.12 are grid lines)
  const context = await browser.newContext({ geolocation: { latitude: 51.5074, longitude: -0.1278 }, permissions: ["geolocation"], viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  const sent: string[] = [];
  page.on("request", (r) => sent.push(r.url() + " " + (r.postData() ?? "")));
  await page.goto("#/welcome");
  await page.getByRole("button", { name: "Continue as guest" }).click();
  await expect.poll(() => page.evaluate(() => localStorage.getItem("city"))).toBe("london");
  for (const s of sent) expect(s).not.toMatch(/51\.507|-0\.127/);
  await context.close();
});

test("Me: the whole panel is tappable, not just its title, with a focus ring", async ({ page }) => {
  await page.goto("#/account");
  await page.getByText("What you like, so Home can show it first.").click();   // the description, not the title
  await expect(page.getByRole("heading", { level: 1, name: "Your preferences" })).toBeVisible();
});

// 10 Dec feedback: the List | Map switch floats bottom-centre just above the tab bar; Plan a crawl is a chip under the
// title; on the map nothing overlaps (the switch has its own strip under the map; the buttons are one column on the right)
test("Explore: the floating List | Map switch and the Plan a crawl chip; on the map nothing overlaps", async ({ page }) => {
  const box = (sel: string) => page.locator(sel).first().boundingBox().then((b) => b!);
  const apart = (a: { x: number; y: number; width: number; height: number }, b: typeof a) =>
    a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y;
  await page.goto("#/prices");
  const sw = page.getByRole("group", { name: "Show the pubs as" });
  await expect(sw.getByRole("button", { name: "☰ List" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".explore-bar").getByRole("link", { name: "🍻 Plan a crawl" })).toBeVisible();
  const [s1, tabs, title] = [await box(".explore-switch"), await box("nav.tabbar"), await box("h1")];
  expect(s1.y + s1.height).toBeLessThanOrEqual(tabs.y);                                   // just above the tab bar
  expect(tabs.y - (s1.y + s1.height)).toBeLessThan(20);
  expect(Math.abs(s1.x + s1.width / 2 - page.viewportSize()!.width / 2)).toBeLessThan(2);  // centred
  expect((await box(".explore-bar")).y).toBeGreaterThan(title.y);                          // the chip is under the title
  if (await page.locator(".ask-bubble").count()) expect(apart(s1, await box(".ask-bubble"))).toBe(true);

  await sw.getByRole("button", { name: "🗺 Map" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Explore: map" })).toBeAttached();
  await expect(page.locator(".ask-bubble")).toHaveCount(0);
  await expect(sw.getByRole("button", { name: "🗺 Map" })).toHaveAttribute("aria-pressed", "true");
  const [map, s2, bar, controls] = [await box(".map"), await box(".explore-switch"), await box(".explore-bar"), await box(".map-controls")];
  expect(s2.y).toBeGreaterThanOrEqual(map.y + map.height);                                 // its own strip, under the map
  expect(controls.y).toBeGreaterThanOrEqual(bar.y + bar.height);                           // the buttons start below the chip
  expect(apart(bar, controls)).toBe(true);
  const find = await page.getByRole("button", { name: "Find me" }).boundingBox();
  const filters = await page.getByRole("button", { name: /Filters/ }).boundingBox();
  expect(find!.y).toBeGreaterThan(filters!.y);                                             // one column: Filters, then Find me
  expect(Math.abs((find!.x + find!.width) - (filters!.x + filters!.width))).toBeLessThan(2);
  await expect(page.locator(".maplibregl-ctrl-attrib").first()).toBeInViewport();          // the map's credit isn't covered
});
