/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { LIVE_SUPABASE_URL } from "./src/liveProject";
import { ownerContact } from "./scripts/owner-contact.mjs";

// Content Security Policy: the page may only load code from itself, Cloudflare's Turnstile check and Stripe's card form
// (only what Stripe documents for Stripe.js, WEB_CHECKOUT_PLAN.md section 3), and only talk to our Supabase project,
// Sentry, OpenFreeMap's map tiles and Stripe's API. GitHub Pages can't send headers, so it goes in a <meta> tag, and only in the
// published build (the dev server needs inline scripts for instant reloads).
const supabaseHost = new URL(LIVE_SUPABASE_URL).host;
/** Stripe's documented Stripe.js addresses, nothing more (safety/visitor-safety.spec.ts checks the live page has only these) */
export const STRIPE = {
  script: "https://js.stripe.com https://*.js.stripe.com",
  frame: "https://js.stripe.com https://*.js.stripe.com https://hooks.stripe.com",
  connect: "https://api.stripe.com",
  img: "https://*.stripe.com",
};
const csp = [
  "default-src 'self'",
  `script-src 'self' https://challenges.cloudflare.com ${STRIPE.script}`,
  `frame-src https://challenges.cloudflare.com ${STRIPE.frame}`,
  `connect-src 'self' https://${supabaseHost} wss://${supabaseHost} https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io https://tiles.openfreemap.org ${STRIPE.connect}`,
  // the map draws in a background worker that MapLibre starts from a blob: address
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://tiles.openfreemap.org ${STRIPE.img}`,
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
    // the table-talker's contact line (OWNER_WHATSAPP / OWNER_EMAIL, set at publish; empty on this computer)
    define: { __OWNER_CONTACT__: JSON.stringify(ownerContact()) },
    // React + Supabase come to ~190 KB compressed: normal. The map library (~300 KB compressed) only loads on the Map
    // tab, so only warn above 1,100 KB (uncompressed)
    build: { sourcemap: false, chunkSizeWarningLimit: 1100 },
    // unit tests only; the browser tests in e2e/ run with Playwright (npm run e2e)
    test: { include: ["src/**/*.test.ts"] },
  };
});
