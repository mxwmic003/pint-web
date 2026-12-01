import { describe, expect, it } from "vitest";
import { placeText } from "./WeekendCupCard";

describe("places", () => {
  it("1st, 2nd, 3rd, 4th, 11th, 12th, 13th, 21st, 22nd, 101st, 111th", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 101, 111].map(placeText))
      .toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "101st", "111th"]);
  });
});
