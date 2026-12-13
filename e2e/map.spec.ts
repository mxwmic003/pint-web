import { test, expect, type Page } from "@playwright/test";

/** Wait until the map has finished moving and drawing (MapLibre's "idle" event, marked on the map's box) */
async function mapIdle(page: Page) {
  await expect(page.locator('[data-map-idle="false"]')).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator('[data-map-idle="true"]')).toHaveCount(1, { timeout: 15_000 });
}

// Session 8: the Map as a visitor on the TEST project: tiles draw, pubs show as clusters or beer mugs, tapping one opens its
// card and then its page, and the OpenStreetMap credit is there.
test("the map draws the pubs and opens a pub", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("#/map");
  const map = page.getByRole("region", { name: "Map of London pubs" });
  await expect(map.locator("canvas")).toBeVisible();
  await expect(map.locator(".map-bubble, .map-pint").first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".maplibregl-ctrl-attrib")).toContainText(/OpenStreetMap/);
  await mapIdle(page);

  // Tap bubbles until a single pub shows, then open it
  // Wait a moment for single pins before tapping a cluster: right after the map settles the markers can still be
  // redrawing, and tapping on an empty count zoomed past the clusters (13 Dec flake)
  for (let i = 0; i < 4; i++) {
    if (await map.locator(".map-pint").first().isVisible().catch(() => false)) break;
    await page.waitForTimeout(500);
    if (await map.locator(".map-pint").count()) break;
    const bubble = map.locator(".map-bubble").first();
    if (!(await bubble.count())) continue;
    await bubble.click();
    await mapIdle(page);
  }
  await map.locator(".map-pint").first().click();
  const card = page.locator(".map-card");
  await expect(card).toBeVisible();
  await card.getByRole("link", { name: "Open pub page" }).click();
  await expect(page.getByRole("heading", { level: 1, name: /\(test\)$/ })).toBeVisible();
  expect(errors).toEqual([]);
});

test("filters on the map: Beer garden leaves only matching pubs", async ({ page }) => {
  await page.goto("#/map");
  const map = page.getByRole("region", { name: "Map of London pubs" });
  await expect(map.locator(".map-bubble, .map-pint").first()).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Filters" }).click();
  await page.getByRole("dialog", { name: "Filters" }).getByRole("button", { name: /Beer garden/ }).click();
  await page.getByRole("dialog", { name: "Filters" }).getByRole("button", { name: /^Show \d+ pubs?$/ }).click();
  await expect(map.locator(".map-pint")).toHaveCount(1, { timeout: 15_000 });
  await expect(map.locator(".map-pint")).toHaveAttribute("aria-label", /The Lamplighter \(test\)/);
});

/** Zoom in by tapping clusters until single pubs (beer mugs) show */
async function toPints(page: Page) {
  await page.goto("#/map");
  const map = page.getByRole("region", { name: "Map of London pubs" });
  await expect(map.locator(".map-bubble, .map-pint").first()).toBeVisible({ timeout: 20_000 });
  await mapIdle(page);
  // Wait a moment for single pins before tapping a cluster: right after the map settles the markers can still be
  // redrawing, and tapping on an empty count zoomed past the clusters (13 Dec flake)
  for (let i = 0; i < 4; i++) {
    if (await map.locator(".map-pint").first().isVisible().catch(() => false)) break;
    await page.waitForTimeout(500);
    if (await map.locator(".map-pint").count()) break;
    const bubble = map.locator(".map-bubble").first();
    if (!(await bubble.count())) continue;
    await bubble.click();
    await mapIdle(page);
  }
  await expect(map.locator(".map-pint").first()).toBeVisible();
  return map;
}

// 10 Dec (Michael): pubs are little pint glasses again; how full shows "Fill shows" from Filters (Price by default:
// cheaper = fuller), with a small key on the map. Busy shows only when the server has enough data.
test("mug pins: Fill shows price by default, then rating, with a key; Busy hidden without enough data", async ({ page }) => {
  const map = await toPints(page);
  const key = page.getByTestId("map-key");
  await expect(key).toContainText("Fuller = cheaper");
  await expect(key).toContainText("Empty = no price yet");
  await expect(map.locator(".map-pint .pin-beer").first()).toBeAttached();      // a priced pub has beer in its mug
  // Nothing overlaps: the key, the map's buttons and the credit
  const [k, c, credit] = [await key.boundingBox(), await page.locator(".map-controls").boundingBox(), await page.locator(".maplibregl-ctrl-attrib").first().boundingBox()];
  const apart = (a: typeof k, b: typeof k) => a!.x + a!.width <= b!.x || b!.x + b!.width <= a!.x || a!.y + a!.height <= b!.y || b!.y + b!.height <= a!.y;
  expect(apart(k, c)).toBe(true);
  expect(apart(k, credit)).toBe(true);

  await page.getByRole("button", { name: "Filters" }).click();
  const sheet = page.getByRole("dialog", { name: "Filters" });
  const fill = sheet.getByRole("group", { name: "Fill shows" });
  await expect(fill.getByRole("button", { name: "Price" })).toHaveAttribute("aria-pressed", "true");
  await expect(fill.getByRole("button", { name: "Busy" })).toHaveCount(0);       // the test project hasn't enough check-ins
  await fill.getByRole("button", { name: "Rating" }).click();
  await sheet.getByRole("button", { name: "Done" }).click();
  await expect(key).toContainText("Fuller = rated higher");
  await expect(map.locator(".map-pint").first()).toHaveAttribute("aria-label", /rated \d|not rated enough yet/);
});

// The Lamplighter (test), from the test project's seed (pint-scraper supabase/test-project/seed.sql)
const AT_LAMPLIGHTER = { latitude: 51.508, longitude: -0.1265 };

test("Busy: once there's enough data it shows in Fill shows, and the glasses fill by how busy each pub is", async ({ page, context }) => {
  // Go straight to The Lamplighter: the phone is there and Find me zooms to street level, where every pub is its own
  // mug (tapping clusters landed somewhere different each time, so The Lamplighter wasn't always on screen)
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(AT_LAMPLIGHTER);
  // The server's answer when enough pubs have 3+ people (41a): faked here, as the test project has too few check-ins
  await page.route("**/rest/v1/rpc/pub_busy_levels", (route) => route.fulfill({ json: {
    enough: true, window_minutes: 120, pubs: [{ pub_id: 165, level: 0.8, band: "packed" }],
  } }));
  await page.goto("#/map");
  const map = page.getByRole("region", { name: "Map of London pubs" });
  await expect(map.locator(".map-bubble, .map-pint").first()).toBeVisible({ timeout: 20_000 });
  await mapIdle(page);
  await page.getByRole("button", { name: "Find me" }).click();
  await expect(map.locator('.map-pint[aria-label*="The Lamplighter (test)"]')).toBeVisible({ timeout: 15_000 });
  await mapIdle(page);
  await page.getByRole("button", { name: "Filters" }).click();
  const sheet = page.getByRole("dialog", { name: "Filters" });
  await sheet.getByRole("group", { name: "Fill shows" }).getByRole("button", { name: "Busy" }).click();
  await sheet.getByRole("button", { name: "Done" }).click();
  await expect(page.getByTestId("map-key")).toContainText("Fuller = busier now");
  await expect(page.getByTestId("map-key")).toContainText("Empty = not enough data");
  await expect(map.locator('.map-pint[aria-label*="The Lamplighter (test)"]')).toHaveAttribute("aria-label", /packed now/);
  await expect(map.locator('.map-pint[aria-label*="not enough data on how busy"]').first()).toBeAttached();
  await expect(map.locator(".map-pint:has(.pin-beer)")).toHaveCount(1);           // only the pub with data has beer
});

// 11 Dec (Michael): back to the beer mug, handle on the right, the app's own drawing (design/map-mug.svg). Pins are 28 px
// tall in a 44 px tap area; the selected one is 34 tall with an amber ring; clusters are full mugs with the count.
test("beer-mug pins: 28 tall in a 44 px tap area, the selected pin bigger with an amber ring, clusters show the count", async ({ page }) => {
  await page.goto("#/map");
  const map = page.getByRole("region", { name: "Map of London pubs" });
  const cluster = map.locator(".map-mug-cluster").first();
  await expect(cluster).toBeVisible({ timeout: 20_000 });
  await expect(cluster.locator("text.mug-count")).toHaveText(/^\d+$/);
  const h = Number(await cluster.locator("svg").getAttribute("height"));
  expect([32, 36, 40]).toContain(h);

  const pins = await toPints(page);
  const pin = pins.locator(".map-pint").first();
  await expect(pin.locator("svg")).toHaveAttribute("height", "28");
  const box = (await pin.boundingBox())!;
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(box.width).toBeGreaterThanOrEqual(44);
  await expect(pin.locator("path.mug-handle")).toHaveAttribute("d", "M17 9.5 H19.5 A3 3 0 0 1 22.5 12.5 V16.5 A3 3 0 0 1 19.5 19.5 H17");
  await pin.click();
  const chosen = pins.locator(".map-pint.selected");
  await expect(chosen).toHaveCount(1);
  await expect(chosen.locator("svg")).toHaveAttribute("height", "34");
  await expect(chosen.locator(".mug-ring")).toHaveCount(2);
  // the key: a full and an empty mug, 18 tall
  await expect(page.getByTestId("map-key").locator("svg")).toHaveCount(2);
  await expect(page.getByTestId("map-key").locator("svg").first()).toHaveAttribute("height", "18");
});

test("reduced motion: the beer doesn't pour", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  const map = await toPints(page);
  const pour = map.locator(".map-pint .pin-pour").first();
  await expect(pour).toBeAttached();
  expect(await pour.evaluate((e) => getComputedStyle(e).animationName)).toBe("none");
  await context.close();
});
