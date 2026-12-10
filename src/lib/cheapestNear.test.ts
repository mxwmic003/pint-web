import { describe, expect, it } from "vitest";
import { cheapestNear, milesText } from "./cheapestNear";
import type { DrinkRow, Pub } from "./pubs";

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
    const p = cheapestNear(pubs, at, ["guinness"]);
    expect([p?.pub.id, p?.drink.name, p?.what]).toEqual([1, "Guinness", "guinness"]);
  });
  it("otherwise the cheapest featured pint", () => {
    const p = cheapestNear(pubs, at, ["Cider"]);
    expect([p?.pub.id, p?.drink.price, p?.what]).toEqual([2, 4.5, "pint"]);
  });
  it("a live deal price counts", () => {
    const deal = [pub(4, 0, [drink(6, "Lager", 6, { live_price: 4 })]), pub(5, 0, [drink(7, "Lager", 4.5)])];
    expect(cheapestNear(deal, at, [])?.pub.id).toBe(4);
  });
  it("nothing near: no card", () => expect(cheapestNear([pubs[2]], at, [])).toBeNull());
  it("metres up close, then miles", () => { expect(milesText(120)).toBe("120 m"); expect(milesText(1609.34 * 0.4)).toBe("0.4 mi"); });
});
