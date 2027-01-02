import { describe, expect, it } from "vitest";
import { featureIcon, matchPub, type MatchInputs } from "./filters";
import type { FeatureState, Pub } from "./pubs";
import type { City } from "./city";

// Fireplace and log fire (50a, Chat 2 1 Jan 2027): the new open_fire has its own icon, and a pub with a real fire and
// nothing known about a fireplace counts as having a fireplace too (the app does the same).
const pub = { id: 1 } as Pub;
const yes = (status = "confirmed") => ({ value: true, status }) as unknown as FeatureState;
const inputs = (f: Record<string, FeatureState>): MatchInputs => ({ features: { 1: f }, pins: {}, sunIsOut: false, city: {} as City });
const filters = { selected: ["fireplace"], includeUnconfirmed: true };

describe("fireplace and log fire", () => {
  it("open_fire has the flame icon", () => expect(featureIcon("open_fire")).toBe("flame"));
  it("a log fire counts as a fireplace when the fireplace isn't known", () => {
    expect(matchPub(pub, filters, inputs({ open_fire: yes() }))).toBe("confirmed");
    expect(matchPub(pub, filters, inputs({ open_fire: yes("unconfirmed") }))).toBe("unconfirmed");
  });
  it("a known fireplace answer wins", () => {
    expect(matchPub(pub, filters, inputs({ open_fire: yes(), fireplace: { value: false, status: "confirmed" } as unknown as FeatureState }))).toBe("no");
  });
  it("no fire, no match", () => expect(matchPub(pub, filters, inputs({}))).toBe("no"));
});
