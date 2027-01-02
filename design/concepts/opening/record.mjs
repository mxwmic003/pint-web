// Records the concept to opening-day.mp4 and opening-night.mp4 (portrait, 30 fps, H.264): Playwright draws each frame
// with window.__seek, encode.swift writes the video. A browser run: use the Mac test queue,
//   ~/bin/mac-test-queue run "Pint Trader web" -- node design/concepts/opening/record.mjs
import { chromium } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { tmpdir } from "node:os";

const here = dirname(fileURLToPath(import.meta.url));
// compiled, not run as a script: `swift file.swift` can't load AppKit (NSImage) on this Mac
const encoder = join(tmpdir(), "pint-opening-encode");
execFileSync("swiftc", ["-O", join(here, "encode.swift"), "-o", encoder, "-framework", "AppKit", "-framework", "AVFoundation"], { stdio: "inherit" });
const themes = process.argv.slice(2).length ? process.argv.slice(2) : ["day", "night"];   // e.g. node record.mjs night
const browser = await chromium.launch();
try {
  for (const theme of themes) {
    const frames = join(here, `.frames-${theme}`);
    rmSync(frames, { recursive: true, force: true }); mkdirSync(frames);
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5 });
    await page.goto(pathToFileURL(join(here, "opening-concept.html")).href + `?record=1&theme=${theme}`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const length = await page.evaluate(() => window.__length());
    const total = Math.ceil(((length + 1200) / 1000) * 30);       // + 1.2 s holding the end state
    for (let i = 0; i < total; i++) {
      await page.evaluate((ms) => window.__seek(ms), (i * 1000) / 30);
      await page.screenshot({ path: join(frames, `${String(i).padStart(4, "0")}.png`) });
    }
    await page.close();
    execFileSync(encoder, [frames, join(here, `opening-${theme}.mp4`), "2400000"], { stdio: "inherit" });
    rmSync(frames, { recursive: true, force: true });
  }
} finally { await browser.close(); }
