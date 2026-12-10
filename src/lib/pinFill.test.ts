import { describe, expect, it } from "vitest";
import { keyWords, pintSvg, priceFill, ratingFill } from "./pinFill";

describe("map pint pins", () => {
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
  it("the glass: empty has no beer, full reaches the top", () => {
    expect(pintSvg(null)).not.toContain("pin-beer");
    expect(pintSvg(1)).toContain('class="pin-beer" d="M1.66 3.00');
    expect(pintSvg(0.5)).toContain("pin-head");
  });
  it("the key's words", () => {
    expect(keyWords("busy").empty).toBe("Empty = not enough data");
    expect(keyWords("price").full).toBe("Fuller = cheaper");
  });
});
