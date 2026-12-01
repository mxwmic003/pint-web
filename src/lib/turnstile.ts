import { TURNSTILE_SITE_KEY } from "../config";

// Cloudflare Turnstile: a free "are you human?" check that blocks sign-up bots, usually without a puzzle.
// The token goes to Supabase with every sign-in and sign-up. (Supabase only checks it once the captcha switch is on:
// agreed 1 Dec to keep it off until the iPhone app sends tokens too, because it's one switch for both.)

interface TurnstileApi {
  render(el: HTMLElement, options: Record<string, unknown>): string;
  reset(id: string): void;
  remove(id: string): void;
}
declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let loading: Promise<TurnstileApi> | null = null;

function loadScript(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("Turnstile didn't start")));
    script.onerror = () => {
      loading = null;
      reject(new Error("Turnstile didn't load"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

/** Puts the check into `el`. Calls onToken with a fresh token (or null when it expires), onError if it fails.
 *  Returns a reset and a remove. */
export async function mountTurnstile(
  el: HTMLElement,
  onToken: (token: string | null) => void,
  theme: "light" | "dark" | "auto",
  onError: () => void,
): Promise<{ reset: () => void; remove: () => void }> {
  const api = await loadScript();
  const id = api.render(el, {
    sitekey: TURNSTILE_SITE_KEY,
    theme,
    size: "flexible",
    callback: (token: string) => onToken(token),
    "expired-callback": () => onToken(null),
    "error-callback": () => {
      onError();
      return true; // we've handled it (stops Cloudflare logging it as unhandled)
    },
  });
  return { reset: () => api.reset(id), remove: () => api.remove(id) };
}
