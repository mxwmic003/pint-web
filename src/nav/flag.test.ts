import { describe, expect, it } from "vitest";
import { NEW_NAV_LIVE, newNavOn } from "./flag";

describe("the new navigation switch", () => {
  it("is on for the live site (23 Dec release)", () => {
    expect(NEW_NAV_LIVE).toBe(true);
    expect(newNavOn(false, NEW_NAV_LIVE, null)).toBe(true);
  });
  it("the live build ignores what's in localStorage", () => {
    expect(newNavOn(false, true, "0")).toBe(true);
    expect(newNavOn(false, false, "1")).toBe(false);
  });
  it("the test build shows it only when a test asks", () => {
    expect(newNavOn(true, true, null)).toBe(false);
    expect(newNavOn(true, true, "1")).toBe(true);
  });
});
