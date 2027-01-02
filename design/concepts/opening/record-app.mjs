// Records the REAL welcome page's signature opening (src/components/SignatureOpening.tsx) at three sizes, 30 fps H.264:
// small phone (375×667), large phone (430×932) and desktop (1440×900). Playwright jumps the opening frame by frame
// (?record=1 turns the live loop off and adds window.__opening.seek), encode.swift writes each video.
// A browser run: use the Mac test queue,
//   ~/bin/mac-test-queue run "Pint Trader web" -- node design/concepts/opening/record-app.mjs
import { chromium } from "@playwright/test";
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "../../..");
const encoder = join(tmpdir(), "pint-opening-encode");
execFileSync("swiftc", ["-O", join(here, "encode.swift"), "-o", encoder, "-framework", "AppKit", "-framework", "AVFoundation"], { stdio: "inherit" });

const PORT = 5197;
const server = spawn("npx", ["vite", "--mode", "e2e", "--port", String(PORT), "--strictPort"], { cwd: root, stdio: "ignore" });
const base = `http://localhost:${PORT}/pint-web/`;
for (let i = 0; i < 60; i++) { try { if ((await fetch(base)).ok) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 500)); }

const SIZES = [
  { name: "small-phone", viewport: { width: 375, height: 667 }, scale: 2, mobile: true },
  { name: "large-phone", viewport: { width: 430, height: 932 }, scale: 2, mobile: true },
  { name: "desktop", viewport: { width: 1440, height: 900 }, scale: 1, mobile: false },
].filter((s) => process.argv.length < 3 || process.argv.slice(2).includes(s.name));

const browser = await chromium.launch();
try {
  for (const s of SIZES) {
    const frames = join(here, `.frames-${s.name}`);
    rmSync(frames, { recursive: true, force: true }); mkdirSync(frames);
    const context = await browser.newContext({ viewport: s.viewport, deviceScaleFactor: s.scale, isMobile: s.mobile, hasTouch: s.mobile });
    const page = await context.newPage();
    await page.goto(`${base}?record=1#/welcome`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => !!window.__opening);
    await page.waitForTimeout(500);
    const length = await page.evaluate(() => window.__opening.length());
    const total = Math.ceil(((length + 1500) / 1000) * 30);      // + 1.5 s holding the end state
    for (let i = 0; i < total; i++) {
      await page.evaluate((ms) => window.__opening?.seek(ms), (i * 1000) / 30);
      await page.screenshot({ path: join(frames, `${String(i).padStart(4, "0")}.png`) });
    }
    await context.close();
    execFileSync(encoder, [frames, join(here, `opening-${s.name}.mp4`), s.mobile ? "3000000" : "5000000"], { stdio: "inherit" });
    rmSync(frames, { recursive: true, force: true });
  }
} finally { await browser.close(); server.kill(); }
