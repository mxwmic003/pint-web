import { beforeEach, describe, expect, it } from "vitest";
import { answerOffer, finishTour, offerPending, queueOffer, setupShown, skipTour, skippedAt, TOUR_STEPS, tourDone, hideSetup, setSetupShown } from "./tour";

const store: Record<string, string> = {};
beforeEach(() => {
  for (const k of Object.keys(store)) delete store[k];
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } };
});

describe("the walkthrough (§5.3, agreed with the app 2 Jan 2027)", () => {
  it("has the app's 5 steps in order", () => expect(TOUR_STEPS.map((s) => s.title)).toEqual(["Explore", "I'm here", "Pour to rate", "Market", "Me"]));
  it("offers once after the welcome; answered = never again unasked", () => {
    queueOffer(); expect(offerPending()).toBe(true);
    answerOffer(false); expect(offerPending()).toBe(false);
    queueOffer(); expect(offerPending()).toBe(false);
  });
  it("Skip remembers the step; Done forgets it", () => {
    skipTour(2); expect(skippedAt()).toBe(3);
    finishTour(); expect(skippedAt()).toBe(null); expect(tourDone()).toBe(true);
  });
  it("Complete setup: on after the welcome, ✕ hides it, Help's switch brings it back", () => {
    expect(setupShown()).toBe(false);
    queueOffer(); expect(setupShown()).toBe(true);
    hideSetup(); expect(setupShown()).toBe(false);
    setSetupShown(true); expect(setupShown()).toBe(true);
  });
});
