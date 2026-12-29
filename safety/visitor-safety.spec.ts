import { test, expect, type APIRequestContext } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { dbPassword, testDbConninfo, testKey, testUrl } from "../e2e/env";
import { LIVE_SUPABASE_PUBLISHABLE_KEY, LIVE_SUPABASE_URL } from "../src/liveProject";

// Visitor safety on the LIVE site (npm run safety:live): what a stranger with the public key can reach. Read-only:
// it never signs in and never changes anything. The table list comes from the TEST project, which is a copy of live's
// structure (no live data is needed to know which tables exist).
const LIVE_URL = LIVE_SUPABASE_URL;   // one place: src/liveProject.ts (also what the published site uses)
const LIVE_KEY = LIVE_SUPABASE_PUBLISHABLE_KEY;
const SITE = "https://mxwmic003.github.io/pint-web/";
const headers = { apikey: LIVE_KEY, Authorization: `Bearer ${LIVE_KEY}` };
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

// Columns a visitor must never read, in any table
const PRIVATE = /^(user_id|owner_id|buyer_user_id|seller_user_id|first_user_id|from_user|to_user|friend_id|email|contact_email|code|friend_code.*|payment_intent_id|stripe_.*|username.*|reporter_id|reported_by)$/;

function structure(): { table: string; column: string }[] {
  const out = execFileSync(process.env.PSQL ?? "/opt/homebrew/opt/libpq/bin/psql", [
    testDbConninfo(), "-At", "-X", "-F", "\t", "-c",
    "select table_name, column_name from information_schema.columns where table_schema = 'public' order by 1, ordinal_position",
  ], { env: { ...process.env, PGPASSWORD: dbPassword() } }).toString();
  return out.trim().split("\n").map((l) => { const [table, column] = l.split("\t"); return { table, column }; });
}

async function get(request: APIRequestContext, path: string) {
  const r = await request.get(`${LIVE_URL}/rest/v1/${path}`, { headers });
  return { status: r.status(), body: await r.text() };
}
async function rpc(request: APIRequestContext, name: string, params: Record<string, unknown> = {}) {
  const r = await request.post(`${LIVE_URL}/rest/v1/rpc/${name}`, { headers: { ...headers, "Content-Type": "application/json" }, data: params });
  return { status: r.status(), body: await r.text() };
}
const refusedOrEmpty = (r: { status: number; body: string }) => r.status >= 400 || r.body.trim() === "[]";

test("a visitor can't read any private column in any table", async ({ request }) => {
  const columns = structure().filter((c) => PRIVATE.test(c.column));
  expect(columns.length).toBeGreaterThan(20); // the structure really loaded
  const leaks: string[] = [];
  for (const { table, column } of columns) {
    const r = await get(request, `${table}?select=${column}&limit=1`);
    if (!refusedOrEmpty(r)) leaks.push(`${table}.${column}: ${r.body.slice(0, 80)}`);
  }
  expect(leaks).toEqual([]);
});

test("tables a visitor can read show no account ids", async ({ request }) => {
  const tables = [...new Set(structure().map((c) => c.table))];
  const found: string[] = [];
  for (const table of tables) {
    const r = await get(request, `${table}?select=*&limit=20`);
    if (r.status < 400 && UUID.test(r.body)) found.push(table);
  }
  expect(found).toEqual([]);
});

test("signed-in actions refuse a visitor", async ({ request }) => {
  const calls: [string, Record<string, unknown>][] = [
    ["sim_trade", { p_drink_name: "Guinness", p_side: "buy", p_quantity: 1 }],
    ["sim_join", {}], ["sim_portfolio", {}], ["sim_my_trades", {}], ["sim_performance", { p_days: 7 }],
    ["my_orders", {}], ["my_credit_balance", {}], ["cancel_order", { p_order_id: 1 }], ["swap_voucher", {}],
    ["post_news_comment", { p_event_id: 1, p_body: "visitor test" }], ["set_news_cheer", { p_event_id: 1, p_on: true }],
    ["set_leaderboard_name", { p_show: true, p_name: "Visitor" }], ["report_leaderboard_name", { p_name: "x", p_reason: null }],
    // phase 2 (pubs): a pub that doesn't exist, so nothing could change even if a check were missing
    ["answer_pub_feature", { p_pub_id: -1, p_key: "beer_garden", p_answer: true, p_rating: null }], ["my_pub_ids", {}],
    ["set_pub_closed", { p_pub_id: -1, p_closed: true }], ["set_drink_available", { p_drink_id: -1, p_available: false }],
    ["set_pub_features", { p_pub_id: -1, p_values: {} }],
    // phase 3 and later (friends, check-ins, ratings, rewards, delete): refused, or not on live yet
    ["friends_me", {}], ["friends_list", {}], ["friends_feed", { p_limit: 5 }], ["my_check_ins", { p_limit: 5 }],
    ["check_in", { p_pub_id: -1, p_note: null, p_audience: "friends" }], ["ratings_here", { p_pub_id: -1 }], ["my_ratings", {}],
    ["my_rewards", {}], ["confirm_price", { p_pub_id: -1, p_drink_name: "x" }], ["account_deletion_check", {}],
    ["delete_my_account", { p_confirm: "DELETE" }],
    // the data QC hub (25a): admins only, and never visitors
    ["qc_queue", {}], ["qc_counts", {}], ["qc_scorecard", {}], ["qc_items", {}],
    ["qc_decide", { p_kind: "comment", p_ref_id: "comment:1", p_decision: "reject" }], ["report_pub", { p_pub_id: -1, p_kind: "closed" }],
  ];
  const allowed: string[] = [];
  for (const [name, params] of calls) {
    const r = await rpc(request, name, params);
    // refused outright, or the function's own "please sign in" answer; never a success with data
    if (r.status < 400 && !/sign in|signed in|not allowed|null|^\[\]$|^false$/i.test(r.body.trim())) allowed.push(`${name}: ${r.status} ${r.body.slice(0, 80)}`);
  }
  expect(allowed).toEqual([]);
});

test("a visitor can't report a price (refused by the security rules, not just by a missing pub)", async ({ request }) => {
  const r = await request.post(`${LIVE_URL}/rest/v1/price_reports`, {
    headers: { ...headers, "Content-Type": "application/json", Prefer: "return=minimal" },
    data: { pub_id: -1, drink_name: "Visitor test", drink_type: "Lager", price: 5 },
  });
  expect([401, 403]).toContain(r.status()); // 409 would mean the rules let it through and only the missing pub stopped it
});

test("public functions work for visitors and never return account ids", async ({ request }) => {
  const feed = await rpc(request, "sim_news_feed", { p_limit: 5 });
  expect(feed.status).toBe(200);
  const firstStory = (JSON.parse(feed.body) as { id: number }[])[0]?.id ?? 1;
  const calls: [string, Record<string, unknown>][] = [
    ["pint_stats", {}], ["sim_market", {}], ["sim_leaderboard", {}], ["weekend_cup", { p_limit: 20 }],
    ["sim_trade_feed", { p_limit: 20 }], ["sim_news_feed", { p_limit: 40 }], ["news_comments_for", { p_event_id: firstStory }],
    ["rating_pins", { p_pub_ids: [1, 2, 3] }], ["pub_rating_scores", { p_pub_id: 2 }],
  ];
  for (const table of ["pub_feature_list?select=*&limit=5", "pub_feature_status?select=*&limit=50", "london_weather?select=*"]) {
    const r = await get(request, table);
    expect(r.status, `${table} readable`).toBe(200);
    expect(UUID.test(r.body), `${table} has no account ids`).toBe(false);
  }
  for (const [name, params] of calls) {
    const r = await rpc(request, name, params);
    expect(r.status, `${name} works for visitors`).toBe(200);
    expect(UUID.test(r.body), `${name} returns no account ids`).toBe(false);
  }
});

test("the live site: right keys, no secrets, security policy on", async ({ request }) => {
  const html = await (await request.get(SITE)).text();
  expect(html).toContain('http-equiv="Content-Security-Policy"');
  // The policy lets in only what's listed here; the web checkout (10 Dec) added Stripe's documented addresses, nothing else
  const policy = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)?.[1] ?? "";
  const outside = [...new Set(policy.match(/https:\/\/[^\s;]+|wss:\/\/[^\s;]+/g) ?? [])].filter((h) => !/supabase\.co$/.test(h) && h.replace(/^wss:/, "https:") !== LIVE_URL).sort();
  expect(policy).toContain(LIVE_URL);   // the live API (since 29 Dec on the Mac, through Tailscale Funnel)
  expect(outside).toEqual(["https://*.ingest.de.sentry.io", "https://*.ingest.sentry.io", "https://*.ingest.us.sentry.io",
    "https://*.js.stripe.com", "https://*.stripe.com", "https://api.stripe.com", "https://challenges.cloudflare.com",
    "https://hooks.stripe.com", "https://js.stripe.com", "https://tiles.openfreemap.org"]);
  const scripts = [...html.matchAll(/src="([^"]+\.js)"/g)].map((m) => new URL(m[1], SITE).href);
  expect(scripts.length).toBeGreaterThan(0);
  let js = "";
  for (const s of scripts) js += await (await request.get(s)).text();
  // the main file loads the rest on demand: fetch those too
  for (const m of new Set(js.match(/assets\/[\w.-]+\.js/g) ?? [])) js += await (await request.get(new URL(m, SITE).href)).text();

  expect(js).toContain("0x4AAAAAAGa1ojLPmNCDQ2v-"); // the live Turnstile site key
  expect(js).not.toContain("1x00000000000000000000AA"); // never Cloudflare's always-pass test key
  expect(js).not.toContain(testUrl); // never the test project's address
  expect(js).not.toContain(testKey); // or its key
  // secret-key patterns, written in pieces so no-secrets.test.ts doesn't flag this file itself
  // (the prefix plus a key's characters: Supabase's library mentions the prefix "sb_secret_" to recognise key types)
  for (const secret of ["sk_(live|test)_[A-Za-z0-9]{8,}", "whsec" + "_[A-Za-z0-9]{8,}", "sb_" + "secret_[A-Za-z0-9_-]{8,}",
    "service" + "_role", "sk-" + "ant-[A-Za-z0-9-]{8,}"]) {
    expect(js).not.toMatch(new RegExp(secret));
  }
  expect((await request.get(`${SITE}assets/index.js.map`)).status()).not.toBe(200); // no source maps published
});

const PAGES = ["#/prices", "#/prices/pub/2", "#/market", "#/market/drink/Guinness", "#/market/news", "#/map", "#/wallet", "#/wallet/1", "#/account", "#/friends", "#/prices/best", "#/account/ratings", "#/market/portfolio"];
for (const path of PAGES) {
  test(`live ${path} opens for a visitor with no errors and fits the screen`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // Cloudflare's Turnstile box logs its own messages from inside its frame: only our page's errors count
    page.on("console", (m) => { if (m.type() === "error" && !/cloudflare/.test(m.location().url)) errors.push(m.text()); });
    await page.goto(SITE + path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.waitForTimeout(2000);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    // Turnstile's script (Account page only) probes a "data:" connection, which our security policy blocks on purpose
    const known = /challenges\.cloudflare\.com|turnstile|Private Access Token|connect to data:|load data:,/i;
    expect(errors.filter((e) => !known.test(e))).toEqual([]);
  });
}

test("live map: tiles draw and pubs show (the map's worker and tiles get past the security policy)", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(SITE + "#/map");
  const map = page.getByRole("region", { name: /^Map of .+ pubs$/ });
  await expect(map.locator("canvas")).toBeVisible();
  await expect(map.locator(".map-bubble, .map-dot, .map-pin").first()).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".maplibregl-ctrl-attrib")).toContainText(/OpenStreetMap/);
  expect(errors).toEqual([]);
});

test("live weather: the site can ask the shared weather-now function (CORS) and gets one reading", async ({ page }) => {
  await page.goto(SITE + "#/prices");
  const answer = await page.evaluate(async ([url, key]) => {
    const r = await fetch(url, { method: "POST", headers: { apikey: key, Authorization: `Bearer ${key}` } });
    return { status: r.status, body: await r.json() };
  }, [`${LIVE_URL}/functions/v1/weather-now`, LIVE_KEY]);
  expect(answer.status).toBe(200);
  expect(answer.body.attribution).toBe("Data supplied by the Met Office");
  expect(typeof answer.body.fetched_at).toBe("string");
});

test("Delete my account and Price Scout are on the live site (20a, 21a), asking a visitor to sign in", async ({ page }) => {
  await page.goto(SITE + "#/account/delete");
  await expect(page.getByRole("heading", { name: "Sign in first" })).toBeVisible();
  await page.goto(SITE + "#/account/price-scout");
  await expect(page.getByRole("heading", { name: "Sign in to see your points" })).toBeVisible();
});

test("the cities come from the server (22a): cities() works for visitors and lists only live cities", async ({ request }) => {
  const r = await rpc(request, "cities");
  expect(r.status).toBe(200);
  const rows = JSON.parse(r.body) as { id: string; currency_symbol: string }[];
  expect(rows.map((c) => c.id)).toContain("london");
  expect(UUID.test(r.body)).toBe(false);
});

// Session 16 finding: a visitor could call instrument_for_drink, which adds a row (closed by 23a, run on live 2 Dec)
test("a visitor can't call instrument_for_drink (23a)", async ({ request }) => {
  const r = await rpc(request, "instrument_for_drink", { p_drink_id: -1 }); // no such drink: nothing can change
  expect(r.status).toBeGreaterThanOrEqual(400);
});
