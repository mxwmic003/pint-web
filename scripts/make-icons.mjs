// Makes the Home Screen icons from design/icon/*.svg (Design K: the amber tile with the white-outline full pint).
// Run: node scripts/make-icons.mjs   (uses Playwright's WebKit, already installed for the e2e tests)
import { webkit } from "@playwright/test";
import { readFileSync, writeFileSync, copyFileSync } from "node:fs";

const jobs = [["design/icon/k-icon.svg", "public/icon-180.png", 180], ["design/icon/k-icon.svg", "public/icon-192.png", 192],
              ["design/icon/k-icon.svg", "public/icon-512.png", 512], ["design/icon/k-icon-maskable.svg", "public/icon-512-maskable.png", 512]];
const browser = await webkit.launch();
for (const [src, out, size] of jobs) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  const svg = readFileSync(src, "utf8").replace('width="512" height="512"', `width="${size}" height="${size}"`);
  await page.setContent(`<html><body style="margin:0">${svg}</body></html>`);
  writeFileSync(out, await page.screenshot({ clip: { x: 0, y: 0, width: size, height: size } }));
  await page.close();
}
await browser.close();
copyFileSync("design/icon/k-icon.svg", "public/icon.svg");
console.log("icons made");
