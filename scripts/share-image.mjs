// Renders design/share/share-card.html to public/og-image.png (1200×630), the picture shown when someone shares the
// site (Open Graph / Twitter). A browser run: use the Mac test queue,
//   ~/bin/mac-test-queue run "Pint Trader web" -- node scripts/share-image.mjs
import { chromium } from "@playwright/test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(join(root, "design/share/share-card.html")).href);
  await page.evaluate(() => document.fonts.ready);
  await page.locator("#card").screenshot({ path: join(root, "public/og-image.png") });
  console.log("public/og-image.png written");
} finally { await browser.close(); }
