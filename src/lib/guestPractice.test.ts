import { describe, expect, it } from "vitest";
import { fresh, guestBuy, guestSell, guestWorth } from "./guestPractice";

describe("guest practice (browser only)", () => {
  it("starts with 100 PC, buys at the price, sells less the 2% fee (at least 0.05)", () => {
    const a = guestBuy(fresh(), "Guinness", 6.4, 2)!;
    expect(a.cash).toBe(87.2);
    expect(a.holdings.Guinness).toEqual({ qty: 2, avg: 6.4 });
    const b = guestSell(a, "Guinness", 7, 1)!;
    expect(b.cash).toBe(87.2 + 7 - 0.14);
    expect(b.holdings.Guinness.qty).toBe(1);
    expect(guestWorth(b, { Guinness: 7 })).toBe(Math.round((87.2 + 7 - 0.14 + 7) * 100) / 100);
  });
  it("refuses what you can't afford or don't hold", () => {
    expect(guestBuy(fresh(), "Guinness", 60, 2)).toBeNull();
    expect(guestSell(fresh(), "Guinness", 6, 1)).toBeNull();
  });
  it("averages the price over buys and drops a drink sold out", () => {
    const a = guestBuy(guestBuy(fresh(), "Lager", 5, 1)!, "Lager", 6, 1)!;
    expect(a.holdings.Lager).toEqual({ qty: 2, avg: 5.5 });
    expect(guestSell(a, "Lager", 6, 2)!.holdings.Lager).toBeUndefined();
  });
});
