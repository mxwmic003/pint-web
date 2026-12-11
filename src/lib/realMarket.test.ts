import { describe, expect, it } from "vitest";
import { changeText, sortMarket, type MarketDrink } from "./realMarket";

const d = (name: string, avg: number, ago: number, traded: number, pubs = 1): MarketDrink => ({ drink_name: name, drink_type: "Lager",
  pubs, avg_price: avg, normal_price: avg, low_price: avg, high_price: avg, deals: 0, price_24h_ago: ago, pints_24h: traded, buyable_pubs: 1 });

describe("Buy at a pub's sorts (the app's MarketView.Sort)", () => {
  const rows = [d("Beta", 5, 5, 3), d("Alpha", 6, 5, 1), d("Gamma", 4, 4.5, 3, 4)];
  const names = (r: MarketDrink[]) => r.map((x) => x.drink_name);
  it("Movers: the biggest move either way", () => expect(names(sortMarket(rows, "Movers"))).toEqual(["Alpha", "Gamma", "Beta"]));
  it("Traded: most pints, then most pubs", () => expect(names(sortMarket(rows, "Traded"))).toEqual(["Gamma", "Beta", "Alpha"]));
  it("Cheapest and A–Z", () => {
    expect(names(sortMarket(rows, "Cheapest"))).toEqual(["Gamma", "Beta", "Alpha"]);
    expect(names(sortMarket(rows, "A–Z"))).toEqual(["Alpha", "Beta", "Gamma"]);
  });
});

describe("changeText (the app's ChangeText)", () => {
  it("pence and percent, with arrows", () => {
    expect(changeText(6.0, 6.1)).toBe("▲ 10p (▲ 1.7%)");
    expect(changeText(6.4, 6.35)).toBe("▼ 5p (▼ 0.8%)");
  });
  it("no change under half a penny", () => {
    expect(changeText(6.0, 6.004)).toBe("No change");
  });
});
