import { describe, expect, it } from "vitest";
import { matchesType, typesToShow } from "./drinkTypes";

describe("drink type filters (same as the app)", () => {
  it("All shows everything, a type shows only its drinks, Other only under All", () => {
    expect(matchesType("Stout", "")).toBe(true);
    expect(matchesType("Other", "")).toBe(true);
    expect(matchesType("Stout", "Stout")).toBe(true);
    expect(matchesType("Lager", "Stout")).toBe(false);
    expect(matchesType(null, "Stout")).toBe(false);
  });
  it("only offers types that have drinks, in the app's order, plus the chosen one", () => {
    expect(typesToShow(["Stout", "Lager", "Other", null], "")).toEqual(["Lager", "Stout"]);
    expect(typesToShow(["Lager"], "Cider")).toEqual(["Lager", "Cider"]);
  });
});
