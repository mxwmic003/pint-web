// The live Supabase project: its address and publishable key (public by design). Kept apart from config.ts so the
// build settings (vite.config.ts) can read them without the browser-only parts.
// Since 28 Dec live is the local Supabase on Michael's Mac, reached through Tailscale Funnel (only the API paths are
// public). The old cloud project (uwtmahxfxkowsiihfowc) is gone.
export const LIVE_SUPABASE_URL = "https://michaels-macbook-pro.tailda2909.ts.net";
export const LIVE_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_iubOQttM7VQZcBBumIY4IV_z25glP8B";
