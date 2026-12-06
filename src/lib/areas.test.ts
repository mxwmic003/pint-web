import { describe, expect, it } from "vitest";
import { areasMatching } from "./pubs";

const pts = [
  { neighbourhood: "Clapham", postcode_district: "SW4" }, { neighbourhood: "Clapham", postcode_district: "SW4" },
  { neighbourhood: "Clapham Junction", postcode_district: "SW11" }, { neighbourhood: "Battersea", postcode_district: "SW11" },
  { neighbourhood: null, postcode_district: "SW4" },
];

describe("finding an area for Best rated", () => {
  it("finds neighbourhoods and postcode districts by part of their name, with pub counts", () => {
    expect(areasMatching(pts, "clap")).toEqual([{ name: "Clapham", pubs: 2 }, { name: "Clapham Junction", pubs: 1 }]);
    expect(areasMatching(pts, "sw4")).toEqual([{ name: "SW4", pubs: 3 }]);
  });
  it("puts names that start with the text first", () => {
    expect(areasMatching(pts, "sea").map((a) => a.name)).toEqual(["Battersea"]);
    expect(areasMatching(pts, "")).toEqual([]);
  });
});
