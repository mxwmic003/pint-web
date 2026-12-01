/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { LIVE_SUPABASE_URL } from "./src/liveProject";

// Content Security Policy: the page may only load code from itself and Cloudflare's Turnstile check, and only talk to
// our Supabase project, Sentry and OpenFreeMap's map tiles. GitHub Pages can't send headers, so it goes in a <meta> tag, and only in the
// published build (the dev server needs inline scripts for instant reloads).
const supabaseHost = new URL(LIVE_SUPABASE_URL).host;
const csp = [
  "default-src 'self'",
  "script-src 'self' https://challenges.cloudflare.com",
  "frame-src https://challenges.cloudflare.com",
  `connect-src 'self' https://${supabaseHost} wss://${supabaseHost} https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io https://tiles.openfreemap.org`,
  // the map draws in a background worker that MapLibre starts from a blob: address
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://tiles.openfreemap.org",
  "font-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const securityPolicy: Plugin = {
  name: "content-security-policy",
  apply: "build",
  transformIndexHtml: (html) =>
    html.replace("<head>", `<head>\n    <meta http-equiv="Content-Security-Policy" content="${csp}" />`),
};

export default defineConfig(({ command, mode }) => {
  // The test-project mode is for the browser tests on this computer only: never build it for publishing
  if (command === "build" && mode === "e2e") throw new Error("Refusing to build the test-project mode for publishing");
  return {
    base: "/pint-web/",   // published at https://mxwmic003.github.io/pint-web/
    plugins: [react(), securityPolicy],
    // React + Supabase come to ~190 KB compressed: normal. The map library (~300 KB compressed) only loads on the Map
    // tab, so only warn above 1,100 KB (uncompressed)
    build: { sourcemap: false, chunkSizeWarningLimit: 1100 },
    // unit tests only; the browser tests in e2e/ run with Playwright (npm run e2e)
    test: { include: ["src/**/*.test.ts"] },
  };
});
