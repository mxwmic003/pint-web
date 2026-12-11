import { describe, expect, it } from "vitest";
import { cheapestNear, milesText } from "./cheapestNear";
import type { DrinkRow, Pub } from "./pubs";
import { BUILT_IN_CITIES, type City } from "./city";

const london = BUILT_IN_CITIES[0];
const capeTown: City = { ...london, id: "cape-town", currency_symbol: "R", serving_ml: 500, compare_ml: 500, short_whole_amounts: true };

const drink = (id: number, name: string, price: number, extra: Partial<DrinkRow> = {}): DrinkRow => ({
  id, name, type: "Lager", price, live_price: null, source: null, price_checked_at: null, reporters: null, available: true,
  ai_confidence: null, source_url: null, ...extra });
const pub = (id: number, lat: number, drinks: DrinkRow[]): Pub => ({
  id, name: `Pub ${id}`, area: "", latitude: lat, longitude: 0, on_pint_trader: true, address: null, closed_until: null,
  opening_schedule: null, drinks });
const at = { lat: 0, lng: 0 };

describe("cheapestNear (the app's CheapestNearCard)", () => {
  const pubs = [pub(1, 0.001, [drink(1, "Lager", 5), drink(2, "Guinness", 6.2)]),
                pub(2, 0.002, [drink(3, "Pale ale", 4.5), drink(4, "Guinness", 5.9, { available: false })]),
                pub(3, 0.05, [drink(5, "Guinness", 3)])];   // 5.5 km away: too far
  it("your favourite drink first, in stock and within a mile", () => {
    const p = cheapestNear(pubs, at, ["guinness"], london);
    expect([p?.pub.id, p?.drink.name, p?.what]).toEqual([1, "Guinness", "guinness"]);
  });
  it("otherwise the cheapest featured pint", () => {
    const p = cheapestNear(pubs, at, ["Cider"], london);
    expect([p?.pub.id, p?.drink.price, p?.what]).toEqual([2, 4.5, "pint"]);
  });
  it("a live deal price counts", () => {
    const deal = [pub(4, 0, [drink(6, "Lager", 6, { live_price: 4 })]), pub(5, 0, [drink(7, "Lager", 4.5)])];
    expect(cheapestNear(deal, at, [], london)?.pub.id).toBe(4);
  });
  it("nothing near: no card", () => expect(cheapestNear([pubs[2]], at, [], london)).toBeNull());
  it("metres up close, then miles", () => { expect(milesText(120)).toBe("120 m"); expect(milesText(1609.34 * 0.4)).toBe("0.4 mi"); });
});

describe("Cape Town ranks per 500 ml (42a)", () => {
  it("a 330 ml R40 beer is dearer than a 500 ml R50 one", () => {
    const small = { id: 10, name: "Small", area: "", latitude: 0, longitude: 0, on_pint_trader: null, address: null, closed_until: null,
      opening_schedule: null, drinks: [drink(1, "Castle", 40, { serving_ml: 330 })] } as Pub;
    const big = { ...small, id: 11, name: "Big", drinks: [drink(2, "Castle", 50, { serving_ml: 500 })] } as Pub;
    expect(cheapestNear([small, big], null, [], capeTown)?.pub.id).toBe(11);   // R60.61 vs R50 per 500 ml
    expect(cheapestNear([small, big], null, [], london)?.pub.id).toBe(10);     // London: just the price
  });
});
