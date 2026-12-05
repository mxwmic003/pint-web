import { test, expect, type Page } from "@playwright/test";
import { testValue } from "./helpers";

// Pint Stats with share cards (the app's PintStatsView). A visitor test; the unlocked part lowers the test project's
// "priced pubs needed" for a moment and puts it back.
async function openStats(page: Page) {
  await page.goto("#/market");
  await page.getByRole("link", { name: /Pint Stats/ }).click();
  await expect(page.getByRole("heading", { name: "Pint Stats" })).toBeVisible();
}

async function checkShare(page: Page, card: string, alt: RegExp) {
  await page.getByRole("region", { name: card }).getByRole("button", { name: "Share this stat" }).click();
  const sheet = page.getByRole("dialog", { name: "Share this stat" });
  const img = sheet.getByRole("img", { name: alt });
  await expect(img).toBeVisible();
  expect(await img.evaluate((i: HTMLImageElement) => [i.naturalWidth, i.naturalHeight])).toEqual([1080, 1350]);
  await expect(sheet.getByRole("link", { name: "Save image" })).toHaveAttribute("download", "pint-stats.png");
  await sheet.getByRole("button", { name: "Done" }).click();
}

test("locked price stats, pub names and the trading tab, each shareable as a picture", async ({ page }) => {
  testValue("update app_settings set value = 200 where key = 'stats_min_priced_pubs'; select refresh_pint_stats();");
  await openStats(page);
  await expect(page.getByRole("region", { name: "Price stats locked" })).toContainText("Unlocking at 200 priced pubs");
  await expect(page.getByRole("region", { name: "Pub names" })).toContainText("different names");
  await checkShare(page, "Pub names", /^LONDON'S MOST COMMON PUB NAME: /);

  await page.getByRole("group", { name: "Stats" }).getByRole("button", { name: "Trading" }).click();
  await expect(page.getByRole("region", { name: "Pints traded in 24 hours" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Leaderboard" })).toBeVisible();
  await checkShare(page, "Pints traded in 24 hours", /^PINTS TRADED IN 24 HOURS: \d/);
});

// The test project's pretend pubs don't count as priced, so this gives the page an unlocked answer shaped like the
// server's (pint_stats) to check every unlocked card and its share picture.
const UNLOCKED = {
  updated_at: new Date().toISOString(), priced_pubs: 240, pubs: 3020, needed: 200, unlocked: true, index_history: [],
  indices: [{ name: "London", kind: "basket", avg_price: 6.42, pubs: 210, enough: true, change_pct: 1.24, since: "2026-11-20T00:00:00Z", resolution: "day",
    points: [{ at: "2026-11-20T00:00:00Z", change_pct: 0 }, { at: "2026-11-27T00:00:00Z", change_pct: 0.6 }, { at: "2026-12-04T00:00:00Z", change_pct: 1.24 }] },
    { name: "Guinness", kind: "drink", avg_price: 6.3, pubs: 150, enough: true, change_pct: -0.8, since: "2026-11-20T00:00:00Z", resolution: "day", points: [] }],
  prices: {
    summary: { avg: 6.42, median: 6.35, low: 3.2, high: 9.8, prices: 1800, pubs: 240, drinks: 310 },
    areas: [{ district: "SE1", neighbourhood: "Borough", avg: 6.1, pubs: 12 }, { district: "W1D", neighbourhood: "Soho", avg: 7.4, pubs: 9 }],
    cheapest: [{ pub_id: 1, pub: "The Cheap Seat", area: "Hackney · E8", drink: "Carling", price: 3.2, on_app: false }],
    priciest: [{ pub_id: 2, pub: "The Gilded Tap", area: "Mayfair · W1J", drink: "Peroni", price: 9.8, on_app: true }],
    spread: { width: 0.5, p10: 5.1, p90: 7.6, buckets: [{ from: 5, prices: 300 }, { from: 5.5, prices: 600 }, { from: 6, prices: 500 }] },
    best_value: [{ pub_id: 3, pub: "The Fair Price", area: "Peckham · SE15", on_app: false, vs_london_pct: -14, drinks: 4 }],
  },
  pub_names: { pubs: 3020, names: 2114, common: [{ name: "The Crown", pubs: 27, priced: 5, avg: 6.2 }], words: [{ word: "Arms", pubs: 275 }] },
  trading: { volume: { pints: 12, value: 70, trades: 5, traders: 3, pints_before: 10, hourly: [] }, movers: [], most_traded: [], most_wanted: [] },
};

test("unlocked: every price card, and their share cards", async ({ page }) => {
  await page.route("**/rest/v1/rpc/pint_stats", (route) => route.fulfill({ json: UNLOCKED }));
  await openStats(page);
  const avg = page.getByRole("region", { name: "The average pint" });
  await expect(avg).toContainText("THE AVERAGE LONDON PINT");
  await expect(avg).toContainText("£6.42");
  await expect(avg).toContainText("Middle price £6.35 · from £3.20 to £9.80");
  await checkShare(page, "The average pint", /^THE AVERAGE LONDON PINT: £6\.42\. What a pint costs in London right now$/);
  await expect(page.getByRole("region", { name: "London Pint Index" })).toContainText("+1.2%");
  await expect(page.getByRole("img", { name: "London basket over time" })).toBeVisible();
  await checkShare(page, "London Pint Index", /^LONDON PINT INDEX: \+1\.2%\./);
  await expect(page.getByRole("region", { name: "By area" })).toContainText("Borough · SE1");
  await expect(page.getByRole("region", { name: "Price spread" })).toContainText("8 in 10 London pints cost between £5.10 and £7.60.");
  await expect(page.getByRole("region", { name: "Cheapest pints" })).toContainText("The Cheap Seat");
  await checkShare(page, "Cheapest pints", /^CHEAPEST PINTS IN LONDON: £3\.20\. Carling at The Cheap Seat$/);
  await expect(page.getByRole("region", { name: "Best-value pubs" })).toContainText("14% cheaper");
});
