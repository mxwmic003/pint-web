import { useEffect, useState } from "react";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "../config";

// Is Pint Trader's server answering? (Michael, 30 Dec: a friendly "short break" page instead of a broken site when live
// can't be reached, e.g. while the Mac is asleep.) One small health call on load; only two failures in a row (no answer
// in 8 s, a network error, or a 5xx) count as down, so a single blip never shows the page. While down it checks again
// every 30 s and comes back by itself.

const TIMEOUT_MS = 8_000, RETRY_MS = 30_000, CONFIRM_MS = 3_000;

export async function serverAnswers(): Promise<boolean> {
  const ctl = new AbortController();
  const t = window.setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(`${SUPABASE_URL}/auth/v1/health`, { headers: { apikey: SUPABASE_PUBLISHABLE_KEY }, signal: ctl.signal, cache: "no-store" });
    return r.status < 500;
  } catch { return false; } finally { window.clearTimeout(t); }
}

/** true = answering (or not checked yet), false = down (two failures in a row) */
export function useServerUp(): { up: boolean; retry: () => void; checking: boolean } {
  const [up, setUp] = useState(true);
  const [checking, setChecking] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let gone = false, timer = 0;
    (async () => {
      setChecking(true);
      let ok = await serverAnswers();
      if (!ok && !gone) { await new Promise((r) => { timer = window.setTimeout(r, CONFIRM_MS); }); ok = await serverAnswers(); }
      if (gone) return;
      setChecking(false);
      setUp(ok);
      if (!ok) timer = window.setTimeout(() => setTick((n) => n + 1), RETRY_MS);
    })();
    return () => { gone = true; window.clearTimeout(timer); };
  }, [tick]);
  return { up, checking, retry: () => setTick((n) => n + 1) };
}
