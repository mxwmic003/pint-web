import { createClient } from "@supabase/supabase-js";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "../config";

// The one Supabase client. The publishable key only lets the website do what the database's own rules allow
// (row level security and function grants), exactly like the app.
// PKCE: links in sign-up emails come back as ?code=..., which doesn't clash with the #/ page addresses.
export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
});
