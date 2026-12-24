import { describe, expect, it } from "vitest";
import { APP_ORDER, assistantRequest, CARDS, day, DEFAULT_PLAN, footnote, homeOrder, planOk, round3, startTaste } from "./aiCore";

describe("the experience plan (the same checks as experience_plan_ok)", () => {
  it("accepts the default", () => expect(planOk(DEFAULT_PLAN)).toBe(true));
  it("refuses unknown keys, repeats, unknown cards, too many shortcuts, odd values", () => {
    expect(planOk({ ...DEFAULT_PLAN, extra: 1 })).toBe(false);
    expect(planOk({ ...DEFAULT_PLAN, card_order: ["near_you", "near_you"] })).toBe(false);
    expect(planOk({ ...DEFAULT_PLAN, card_order: ["wallet"] })).toBe(false);          // never a money or safety screen
    expect(planOk({ ...DEFAULT_PLAN, bring_forward: ["price_scout", "passport", "crawls", "friends"] })).toBe(false);
    expect(planOk({ ...DEFAULT_PLAN, bring_forward: ["buy"] })).toBe(false);
    expect(planOk({ ...DEFAULT_PLAN, theme: "neon" })).toBe(false);
    expect(planOk({ ...DEFAULT_PLAN, version: 2 })).toBe(false);
    expect(planOk(null)).toBe(false);
    expect(planOk([])).toBe(false);
  });
  it("the default keeps the site's own layout", () => expect(homeOrder(DEFAULT_PLAN)).toBeNull());
  it("a plan only reorders: listed cards first, then every other card in the site's order, none lost", () => {
    const order = homeOrder({ ...DEFAULT_PLAN, card_order: ["best_rated", "near_you"] })!;
    expect(order.slice(0, 2)).toEqual(["best_rated", "near_you"]);
    expect(order.slice(2)).toEqual(APP_ORDER.filter((c) => c !== "best_rated" && c !== "near_you"));
    expect([...order].sort()).toEqual([...CARDS].sort());
  });
});

describe("taste learning", () => {
  it("the welcome answers as the start of the profile, the same mapping as the app", () => {
    expect(startTaste({ uses: [], drinks: ["Guinness", "Stout", "Wine"], vibes: ["Beer garden", "Lively"], homeArea: "" }))
      .toEqual({ types: { Stout: 2 }, features: { beer_garden: 1 } });
    expect(startTaste({ uses: ["Find cheap pints"], drinks: [], vibes: [], homeArea: "SW4" })).toBeNull();
  });
});

describe("the assistant: exactly what's sent", () => {
  it("rounds the location to about 100 m, and sends none when the browser hasn't one", () => {
    expect(round3(51.507351)).toBe(51.507);
    expect(assistantRequest("find_pub", "somewhere quiet", "london", { lat: 51.507351, lng: -0.127758 }))
      .toEqual({ job: "find_pub", text: "somewhere quiet", city: "london", lat: 51.507, lng: -0.128 });
    const r = assistantRequest("find_pub", "x", "london", null);
    expect(r).toEqual({ job: "find_pub", text: "Find a pub", city: "london" });   // under 2 letters: the job's name
    expect(Object.keys(r)).not.toContain("lat");
  });
  it("never more than 400 letters", () => expect(assistantRequest("plan_night", "a".repeat(900), "london", null).text).toHaveLength(400));
  it("the footnote says who wrote it", () => {
    expect(footnote("ai")).toBe("Written by AI from Pint Trader's prices and ratings");
    expect(footnote("fallback")).toBe("Plain answer (no AI)");
    expect(footnote("fixed")).toBeNull();
  });
});

it("alert dates as 23 Dec", () => expect(day("2026-12-23T22:30:00+00:00")).toBe("23 Dec"));
