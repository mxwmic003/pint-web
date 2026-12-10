// Makes the Home Screen icons from design/icon/*.svg. 10 Dec (Michael): the web's Home Screen icon is the amber pint
// on a black tile (#0A0907), like the app's dark icon (iOS fills a see-through web icon with black anyway).
// k-icon.svg (amber tile) and k-icon-dark.svg (no background) stay the app's light and dark icons.
// Run: node scripts/make-icons.mjs   (uses Playwright's WebKit, already installed for the e2e tests)
import { webkit } from "@playwright/test";
import { readFileSync, writeFileSync, copyFileSync } from "node:fs";

const jobs = [["design/icon/k-icon-black.svg", "public/icon-180.png", 180], ["design/icon/k-icon-black.svg", "public/icon-192.png", 192],
              ["design/icon/k-icon-black.svg", "public/icon-512.png", 512], ["design/icon/k-icon-black-maskable.svg", "public/icon-512-maskable.png", 512],
              ["design/icon/k-icon-black.svg", "design/icon/k-icon-black-1024.png", 1024],
              ["design/icon/k-icon.svg", "design/icon/k-icon-1024.png", 1024], ["design/icon/k-icon-dark.svg", "design/icon/k-icon-dark-1024.png", 1024]];
const browser = await webkit.launch();
for (const [src, out, size] of jobs) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  const svg = readFileSync(src, "utf8").replace('width="512" height="512"', `width="${size}" height="${size}"`);
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
  writeFileSync(out, await page.screenshot({ clip: { x: 0, y: 0, width: size, height: size }, omitBackground: true }));   // the dark icon keeps its see-through background
  await page.close();
}
await browser.close();
copyFileSync("design/icon/k-icon-black.svg", "public/icon.svg");
copyFileSync("design/icon/k-icon-dark.svg", "public/icon-dark.svg");
console.log("icons made");
