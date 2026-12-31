// Five phone screenshots of the LIVE site, light and dark, as a visitor (read-only: no sign-in, nothing saved).
// A browser run: ~/bin/mac-test-queue run "Pint Trader web" -- node scripts/phone-shots.mjs
// Chrome on this Mac sees the live API as a private tailnet address and blocks it, so it's pointed at Funnel's public
// address, as a visitor's phone would be (see playwright.live.config.ts).
import { chromium, devices } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";

const SITE = "https://mxwmic003.github.io/pint-web/";
// Read-only screenshots of the public site. The server's host name is given when run (API_HOST=…), so no script names
// the live project (src/live-writes.test.ts); this Mac's Chrome needs it mapped to its public address (see HANDOVER).
const API_HOST = process.env.API_HOST;
if (!API_HOST) throw new Error("Give the server's host: API_HOST=<host> node scripts/phone-shots.mjs");
const OUT = "design/screenshots/wow-30dec";
const ip = execFileSync("dig", ["+short", "@1.1.1.1", API_HOST], { encoding: "utf8" }).split("\n").find((l) => /^\d+\.\d+\.\d+\.\d+$/.test(l));
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ args: ip ? [`--host-resolver-rules=MAP ${API_HOST} ${ip}`] : [] });
const shots = [
  ["1-welcome", "#/welcome", async (p) => p.waitForTimeout(3000)],
  ["2-map", "#/map", async (p) => { await p.locator(".maplibregl-canvas").waitFor(); await p.waitForTimeout(2500); }],
  ["3-prices", "#/prices", async (p) => { await p.locator("ul.rows li .number").first().waitFor(); await p.waitForTimeout(800); }],
  ["4-market", "#/market", async (p) => { await p.getByTestId("market-row").first().waitFor(); await p.waitForTimeout(1500); }],
  ["5-try-market", "#/market/try", async (p) => { await p.getByTestId("try-row").first().waitFor(); await p.waitForTimeout(800); }],
];
try {
  for (const scheme of ["light", "dark"]) {
    const ctx = await browser.newContext({ ...devices["iPhone 15"], colorScheme: scheme, geolocation: { latitude: 51.5131, longitude: -0.1246 }, permissions: ["geolocation"] });
    // returning visitor for 2–5 (the welcome is shot first on its own)
    for (const [name, hash, ready] of shots) {
      const page = await ctx.newPage();
      if (name !== "1-welcome") await page.addInitScript(() => { localStorage.setItem("welcomeDone", "true"); localStorage.setItem("installHintDismissed", "1"); });
      await page.goto(SITE + hash);
      await ready(page);
      await page.screenshot({ path: `${OUT}/${name}-${scheme}.png` });
      await page.close();
    }
    await ctx.close();
  }
  console.log(`written to ${OUT}`);
} finally { await browser.close(); }
