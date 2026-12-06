import { describe, expect, it } from "vitest";
import { profitSlices, ringSlices, shade, typeColour, typeSlices } from "./portfolio";

const rows = [
  { drink_name: "Guinness", drink_type: "Stout", quantity: 2, value: 12, unrealised: 1, realised: 0.5 },
  { drink_name: "Murphy's", drink_type: "Stout", quantity: 1, value: 5, unrealised: -0.2, realised: 0 },
  { drink_name: "Camden Hells", drink_type: "Lager", quantity: 1, value: 6, unrealised: 0.3, realised: 0 },
  { drink_name: "Aspall", drink_type: "Cider", quantity: 0, value: 0, unrealised: 0, realised: -1 },
];

describe("portfolio drill-down (the app's PortfolioView)", () => {
  it("the ring opens on types plus cash; Stout = Guinness + Murphy's", () => {
    const top = ringSlices(rows, 10, null);
    expect(top.map((s) => s.name)).toEqual(["Lager", "Stout", "Cash"]); // fixed type order; sold-out Cider holds nothing
    expect(top[1]).toMatchObject({ value: 17, drinks: 2 });
    expect(top[1].contribution).toBeCloseTo(1.3);
    expect(ringSlices(rows, 10, "Stout").map((s) => [s.name, s.value])).toEqual([["Guinness", 12], ["Murphy's", 5]]);
  });
  it("what made you money: types by profit, then the drinks inside (sold ones too)", () => {
    expect(profitSlices(rows, null).map((s) => s.name)).toEqual(["Stout", "Lager", "Cider"]);
    expect(profitSlices(rows, "Stout").map((s) => s.name)).toEqual(["Guinness", "Murphy's"]);
    expect(profitSlices(rows, "Cider")[0].contribution).toBe(-1);
    expect(typeSlices(rows, "contribution")[0].name).toBe("Stout");
  });
  it("colours belong to the type, and a type's drinks are shades of it", () => {
    const top = ringSlices(rows, 10, null);
    expect(top.map((s) => s.colour)).toEqual(["var(--t-lager)", "var(--t-stout)", "var(--t-cash)"]);
    const stout = ringSlices(rows, 10, "Stout");
    expect(stout.map((s) => s.colour)).toEqual(["var(--t-stout)", "var(--t-stout)"]);
    expect(stout.map((s) => s.opacity)).toEqual([1, 0.4]);
    expect([0, 1, 2].map((i) => shade(i, 3))).toEqual([1, 0.7, 0.4]);
    expect(shade(0, 1)).toBe(1);
    expect(typeColour("Wheat beer")).toBe("var(--t-other)");
    // profit: drinks inside a type, shaded in profit order
    expect(profitSlices(rows, "Stout").map((s) => [s.name, s.opacity])).toEqual([["Guinness", 1], ["Murphy's", 0.4]]);
  });
  it("the fixed type order, others A to Z, Cash last", async () => {
    const { byTypeOrder } = await import("./portfolio");
    expect(["Wheat", "Cider", "Ale", "Lager", "Sour"].map((name) => ({ name })).sort(byTypeOrder).map((x) => x.name)).toEqual(["Lager", "Ale", "Cider", "Sour", "Wheat"]);
  });
});
