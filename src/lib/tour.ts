import { useEffect, useState } from "react";

// The optional walkthrough (Design Standard v1.2.1 §5.3), the same steps and words as the app (Chat 2, inbox a54666d,
// agreed 2 Jan 2027). Nothing is sent to the server: everything here stays in this browser.

/** Opens I'm here from anywhere (What next? › Report a price where you are) */
export const OPEN_IM_HERE = "pt-open-im-here";

export interface TourStep { target: string; title: string; text: string; sample?: boolean }
export const TOUR_STEPS: TourStep[] = [
  { target: "explore", title: "Explore", text: "Every pub near you with its pint prices, kept up to date. Switch between the map and the list, use Filters (beer garden, near a station and more) and tap a pub for its prices, deals and ratings." },
  { target: "im-here", title: "I'm here", text: "At a pub? Tap the pint. Your phone checks you're there and only the pub is sent, never where you are. From there you can report a price or rate what you're drinking." },
  { target: "im-here", title: "Pour to rate", sample: true, text: "Rate a pint by pouring it: slide the glass up from 1 to 10. Letting go saves, and Undo stays for 5 seconds. Ratings earn nothing; they help other drinkers find a good pint." },
  { target: "market", title: "Market", text: "The pint stock market: what pints cost across the city and how prices move. Practise trading with Pint Credits, which are practice money, never real." },
  { target: "me", title: "Me", text: "Your profile, friends, ratings, Wallet and Settings. This tour is always in Settings › Help, or tap ? on Me." },
];

export const OFFER = {
  title: "Want a quick look around?",
  text: "5 short steps over the real app: Explore, I'm here, rating, the Market and Me. It's always in Settings › Help later.",
  yes: "Show me around (about 2 min)",
  no: "Not now",
};

const K = { answered: "tourOfferAnswered", step: "tourStep", done: "tourDone", setup: "setupCard", hidden: "setupHidden", offerNow: "tourOfferNow", alerts: "alertsChosen" };
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k: string, v: string | null) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* storage blocked: fine */ } };

// one small store, so the offer, the tour, What next? and Complete setup all see the same thing
type State = { running: number | null; whatNext: boolean; tick: number };
let state: State = { running: null, whatNext: false, tick: 0 };
const listeners = new Set<() => void>();
const emit = (next: Partial<State>) => { state = { ...state, ...next, tick: state.tick + 1 }; listeners.forEach((l) => l()); };
export function useTour() {
  const [s, set] = useState(state);
  useEffect(() => { const l = () => set(state); listeners.add(l); l(); return () => { listeners.delete(l); }; }, []);
  return s;
}

/** The offer shows once, just after the welcome (or sign-up) in this browser, until it's answered */
export const offerPending = () => get(K.offerNow) === "1" && get(K.answered) !== "1";
export function queueOffer() { if (get(K.answered) !== "1") put(K.offerNow, "1"); put(K.setup, get(K.setup) ?? "on"); }
export function answerOffer(yes: boolean) {
  put(K.answered, "1"); put(K.offerNow, null);
  if (yes) startTour(0); else emit({ whatNext: true });
}
export const dropOffer = () => { put(K.offerNow, null); emit({}); };

/** Skipped at step N: Help says "Carry on with the tour (step N of 5)" */
export const skippedAt = (): number | null => { const n = Number(get(K.step)); return Number.isInteger(n) && n >= 1 && n <= TOUR_STEPS.length ? n : null; };
export const tourDone = () => get(K.done) === "1";
export function startTour(from = 0) { put(K.answered, "1"); put(K.offerNow, null); emit({ running: from, whatNext: false }); }
export function skipTour(at: number) { put(K.step, String(at + 1)); emit({ running: null }); }
export function finishTour() { put(K.done, "1"); put(K.step, null); emit({ running: null, whatNext: true }); }
export const goToStep = (i: number) => emit({ running: i });
export const openWhatNext = () => emit({ whatNext: true });
export const closeWhatNext = () => emit({ whatNext: false });

/** Complete setup on Home: on for someone who came through the welcome in this browser; Help has the switch */
export const setupShown = () => get(K.setup) === "on" && get(K.hidden) !== "1";
export function setSetupShown(on: boolean) { put(K.setup, on ? "on" : "off"); put(K.hidden, on ? null : "1"); emit({}); }
export const hideSetup = () => { put(K.hidden, "1"); emit({}); };
export const markAlertsChosen = () => put(K.alerts, "1");
export const alertsChosen = () => get(K.alerts) === "1";
