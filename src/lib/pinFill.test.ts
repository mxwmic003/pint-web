import { describe, expect, it } from "vitest";
import { beerTop, clusterHeight, keyWords, MUG_BODY, MUG_HANDLE, mugSvg, priceFill, ratingFill } from "./pinFill";

describe("map mug pins", () => {
  it("price: cheaper = fuller, an unknown price = empty", () => {
    const f = priceFill([4.5, 5.5, 6.5]);
    expect(f(4.5)).toBe(1);
    expect(f(6.5)).toBeCloseTo(0.2);
    expect(f(5.5)).toBeCloseTo(0.6);
    expect(f(null)).toBeNull();
    expect(priceFill([5])(5)).toBe(0.6);            // only one price: half full, not "cheapest"
    expect(priceFill([])(5)).toBeNull();
  });
  it("rating: out of 10, none until rated enough", () => {
    expect(ratingFill(8)).toBe(0.8);
    expect(ratingFill(null)).toBeNull();
  });
  it("the mug: the app's exact paths (design/map-mug.svg)", () => {
    expect(MUG_BODY).toBe("M3.5 5 H15.5 A1.5 1.5 0 0 1 17 6.5 V23 A3 3 0 0 1 14 26 H5 A3 3 0 0 1 2 23 V6.5 A1.5 1.5 0 0 1 3.5 5 Z");
    expect(MUG_HANDLE).toBe("M17 9.5 H19.5 A3 3 0 0 1 22.5 12.5 V16.5 A3 3 0 0 1 19.5 19.5 H17");
  });
  it("the beer: y = 25.5 − level × 18.5, clamped 0.06–1; empty has no beer; a white head 2.2 high", () => {
    expect(beerTop(1)).toBe(7);
    expect(beerTop(0.5)).toBe(16.25);
    expect(beerTop(0)).toBeCloseTo(24.39);
    expect(mugSvg(null)).not.toContain("pin-beer");
    expect(mugSvg(1)).toContain('class="pin-beer" x="0" y="7.00"');
    expect(mugSvg(1)).toContain('class="pin-head" x="0" y="4.80" width="24" height="2.2"');
  });
  it("sizes: a pin 28 tall (24 wide), selected 34 with the amber ring, clusters 32/36/40 with the count", () => {
    expect(mugSvg(0.5)).toContain('width="24.0" height="28"');
    expect(mugSvg(0.5, { height: 34, selected: true })).toContain("mug-ring");
    expect(mugSvg(0.5)).not.toContain("mug-ring");
    expect([clusterHeight(9), clusterHeight(10), clusterHeight(49), clusterHeight(50)]).toEqual([32, 36, 36, 40]);
    expect(mugSvg(1, { height: 36, count: "24" })).toContain(">24</text>");
  });
  it("the key's words", () => {
    expect(keyWords("busy").empty).toBe("Empty = not enough data");
    expect(keyWords("price").full).toBe("Fuller = cheaper");
  });
});
