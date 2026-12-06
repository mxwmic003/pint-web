import { describe, expect, it } from "vitest";
import { changePercent, direction, gbp, pc, percentText } from "./format";

describe("money and percentages (same as the app)", () => {
  it("writes pounds with two decimals", () => {
    expect(gbp(4.2)).toBe("£4.20");
    expect(gbp(7)).toBe("£7.00");
  });
  it("writes practice money as PC, never £", () => {
    expect(pc(6.4)).toBe("PC 6.40");
    expect(pc(100)).toBe("PC 100.00");
  });
  it("writes changes with an arrow, so they read without colour", () => {
    expect(percentText(2.44)).toBe("▲ 2.4%");
    expect(percentText(-1)).toBe("▼ 1.0%");
    expect(percentText(0.04)).toBe("0.0%");
    expect(percentText(-0.04)).toBe("0.0%");
  });
  it("works out the change since the open, and 0 with no open price", () => {
    expect(changePercent(7.26, 7.21)).toBeCloseTo(0.6935, 3);
    expect(changePercent(5, 0)).toBe(0);
  });
  it("only colours real moves", () => {
    expect(direction(0.05)).toBe("flat");
    expect(direction(0.06)).toBe("up");
    expect(direction(-0.2)).toBe("down");
  });
});
