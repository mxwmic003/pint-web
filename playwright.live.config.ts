import { defineConfig, devices } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { LIVE_SUPABASE_URL } from "./src/liveProject";

// On this Mac (and any device on Michael's Tailscale) the live API's name points at the Mac's private tailnet address,
// and Chrome then blocks the public site from calling it ("local address space"). Visitors get Funnel's public
// addresses, so Chrome here is pointed at one of those (public DNS), to check what a visitor gets (29 Dec).
const liveHost = new URL(LIVE_SUPABASE_URL).host;
const publicIp = liveHost.endsWith(".ts.net")
  ? execFileSync("dig", ["+short", "@1.1.1.1", liveHost], { encoding: "utf8" }).split("\n").find((l) => /^\d+\.\d+\.\d+\.\d+$/.test(l))
  : undefined;
const chromeAsVisitor = publicIp ? { launchOptions: { args: [`--host-resolver-rules=MAP ${liveHost} ${publicIp}`] } } : {};

// The visitor-safety check on the LIVE site (npm run safety:live). Read-only: no sign-in, no changes.
// The live pages are opened in iPhone Safari (WebKit) and desktop Chrome.
export default defineConfig({
  testDir: "safety",
  workers: 1,
  retries: 0,
  timeout: 120_000,
  reporter: [["list"]],
  outputDir: "e2e/results",
  use: { screenshot: "only-on-failure", trace: "off" },
  projects: [
    { name: "iphone", use: { ...devices["iPhone 15"] } },
    { name: "android", testMatch: /visitor-safety/, grep: /live #/, use: { ...devices["Pixel 7"], channel: "chrome", ...chromeAsVisitor } },
    { name: "desktop", testMatch: /visitor-safety/, grep: /live #/, use: { ...devices["Desktop Chrome"], channel: "chrome", ...chromeAsVisitor } },
  ],
});
