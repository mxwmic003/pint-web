import { defineConfig, devices } from "@playwright/test";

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
    { name: "android", testMatch: /visitor-safety/, grep: /live #/, use: { ...devices["Pixel 7"], channel: "chrome" } },
    { name: "desktop", testMatch: /visitor-safety/, grep: /live #/, use: { ...devices["Desktop Chrome"], channel: "chrome" } },
  ],
});
