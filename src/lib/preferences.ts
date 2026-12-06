// Onboarding answers (the app's Preferences, 5 Dec): kept in THIS browser only, never sent, editable in Me.
export interface Preferences { uses: string[]; drinks: string[]; vibes: string[]; homeArea: string }

export const USE_CHOICES = ["Find cheap pints", "Deals near me", "Rate pints and pubs", "Practice trading",
  "Nights out with friends", "Keep prices right (Price Scout)"];
export const DRINK_CHOICES = ["Guinness", "Lager", "Pale ale", "Ale", "Stout", "Cider", "Alcohol-free", "Cocktails", "Wine"];
export const VIBE_CHOICES = ["Quiet pub", "Lively", "Beer garden", "Live sport", "Live music", "Quiz night", "Dog-friendly", "Late night"];

const KEY = "preferences";
export const WELCOME_DONE = "welcomeDone";
export const EMPTY: Preferences = { uses: [], drinks: [], vibes: [], homeArea: "" };

export function loadPreferences(): Preferences {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...EMPTY };
    const p = JSON.parse(raw) as Partial<Preferences>;
    const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
    return { uses: list(p.uses), drinks: list(p.drinks), vibes: list(p.vibes), homeArea: typeof p.homeArea === "string" ? p.homeArea : "" };
  } catch { return { ...EMPTY }; }
}

export function savePreferences(p: Preferences) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch { /* storage blocked: fine */ }
}

/** Tap a choice on or off */
export const toggle = (list: string[], choice: string) => (list.includes(choice) ? list.filter((c) => c !== choice) : [...list, choice]);

export function welcomeDone(): boolean {
  try { return localStorage.getItem(WELCOME_DONE) === "true"; } catch { return true; } // storage blocked: don't trap them
}
export function markWelcomeDone() {
  try { localStorage.setItem(WELCOME_DONE, "true"); } catch { /* fine */ }
}
