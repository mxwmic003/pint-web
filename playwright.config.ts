import { defineConfig, devices } from "@playwright/test";
import { testKey, testUrl } from "./e2e/env";

// Browser tests (npm run e2e): the site runs on this computer pointed at the TEST project ("PintTrader Test"), never
// the live one. Signed-in tests run one at a time in iPhone Safari (WebKit), as test accounts A and B; the screens
// test also runs at Android and desktop sizes. See e2e/README.md.
const PORT = 5174;
const iPhone = devices["iPhone 15"];

export default defineConfig({
  testDir: "e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  outputDir: "e2e/results",
  use: { baseURL: `http://localhost:${PORT}/pint-web/`, screenshot: "only-on-failure", trace: "off" },
  webServer: {
    command: `npx vite --mode e2e --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/pint-web/`,
    reuseExistingServer: false,
    env: { VITE_TEST_SUPABASE_URL: testUrl, VITE_TEST_SUPABASE_PUBLISHABLE_KEY: testKey },
  },
  projects: [
    { name: "sign-in", testMatch: /auth\.setup\.ts/, use: { ...iPhone } },
    { name: "iphone", testMatch: /\.spec\.ts/, dependencies: ["sign-in"], use: { ...iPhone } },
    { name: "android", testMatch: /screens\.spec\.ts/, use: { ...devices["Pixel 7"], channel: "chrome" } },
    ...(process.env.K_SHOTS ? [{ name: "shots", testMatch: /k\.shots\.ts/, use: { ...iPhone } }] : []),
    { name: "desktop", testMatch: /screens\.spec\.ts/, use: { ...devices["Desktop Chrome"], channel: "chrome" } },
  ],
});
