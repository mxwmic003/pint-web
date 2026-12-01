import { describe, expect, it } from "vitest";
import { fold, matchesSearch, noMatchText } from "./search";

const catalogue = { guinness: { brewery: "St. James's Gate", aliases: ["Guinness Draught"] }, "leffe blonde": { brewery: "Abbaye de Leffe", aliases: [] } };

describe("market search (the app's rule)", () => {
  it("matches the name, the brewery or an alias, ignoring case and accents", () => {
    expect(matchesSearch("Guinness", "guin", catalogue)).toBe(true);
    expect(matchesSearch("Guinness", "JAMES", catalogue)).toBe(true);
    expect(matchesSearch("Guinness", "draught", catalogue)).toBe(true);
    expect(matchesSearch("Leffe Blonde", "abbayé", catalogue)).toBe(true);
    expect(matchesSearch("Guinness", "lager", catalogue)).toBe(false);
    expect(matchesSearch("Camden Hells", "  ", catalogue)).toBe(true);
    expect(fold(" Lefèbvre ")).toBe("lefebvre");
  });
  it("says so when nothing matches", () => {
    expect(noMatchText("xyz ", "")).toBe('No drinks match "xyz".');
    expect(noMatchText("xyz", "Stout")).toBe('No stout matches "xyz". Try All.');
  });
});
