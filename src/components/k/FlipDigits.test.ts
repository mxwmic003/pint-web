import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FlipDigits, tickFrame, tickSteps } from "./FlipDigits";
import { flipsFor } from "./FlapText";

describe("FlipDigits", () => {
  it("keeps the space in 5.12 PC (a lone space in an inline-block collapses)", () => {
    const html = renderToStaticMarkup(createElement(FlipDigits, { value: "5.12 PC" }));
    expect(html).toContain(" ");
    expect(html.replace(/<[^>]+>/g, "").replace(/ |&nbsp;/g, " ")).toBe("5.12 PC");
  });
  it("only the changed digits tick, counting up through the numbers to the new value", () => {
    expect(tickSteps("5.12 PC", "5.15 PC")).toEqual([0, 0, 0, 3, 0, 0, 0]);
    expect(tickSteps("5.19", "5.20")).toEqual([0, 0, 1, 1]);        // 1 → 2, and 9 wraps round to 0
    expect(tickFrame("5.12", "5.15", 0).join("")).toBe("5.12");
    expect(tickFrame("5.12", "5.15", 1).join("")).toBe("5.13");
    expect(tickFrame("5.12", "5.15", 2).join("")).toBe("5.14");
    expect(tickFrame("5.12", "5.15", 3).join("")).toBe("5.15");
  });
  it("a longer number lines up from the right", () => {
    expect(tickSteps("9.99", "10.01")).toEqual([1, 1, 0, 1, 2]);
  });
});

describe("the departures-board name", () => {
  it("each tile flips about 6 + 2 × its position times, left to right", () => {
    expect([0, 1, 2, 9].map(flipsFor)).toEqual([6, 8, 10, 24]);
  });
  it("lands well under 2 s for PINT TRADER at 70 ms a flip", () => {
    expect(flipsFor(9) * 70).toBeLessThan(2000);
  });
});
