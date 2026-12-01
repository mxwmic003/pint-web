import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { SUPABASE_URL } from "./src/config";

// Content Security Policy: the page may only load code from itself and Cloudflare's Turnstile check, and only talk to
// our Supabase project and Sentry. GitHub Pages can't send headers, so it goes in a <meta> tag, and only in the
// published build (the dev server needs inline scripts for instant reloads).
const supabaseHost = new URL(SUPABASE_URL).host;
const csp = [
  "default-src 'self'",
  "script-src 'self' https://challenges.cloudflare.com",
  "frame-src https://challenges.cloudflare.com",
  `connect-src 'self' https://${supabaseHost} wss://${supabaseHost} https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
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

export default defineConfig({
  base: "/pint-web/",   // published at https://mxwmic003.github.io/pint-web/
  plugins: [react(), securityPolicy],
  // React + Supabase come to ~180 KB compressed: normal, so only warn above 700 KB (uncompressed)
  build: { sourcemap: false, chunkSizeWarningLimit: 700 },
});
