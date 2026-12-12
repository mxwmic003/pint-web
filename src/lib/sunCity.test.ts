import { describe, expect, it } from "vitest";
import { BUILT_IN_CITIES, type City } from "./city";
import { readingIsFor } from "./sun";

const london = BUILT_IN_CITIES[0];
const capeTown: City = { ...london, id: "cape-town", name: "Cape Town" };

describe("a weather reading counts only for its own city (43a)", () => {
  it("London: as before, with or without city_id", () => {
    expect(readingIsFor(london, undefined)).toBe(true);
    expect(readingIsFor(london, "london")).toBe(true);
  });
  it("Cape Town: only a reading that says cape-town; never London's (an older weather-now sends none)", () => {
    expect(readingIsFor(capeTown, "cape-town")).toBe(true);
    expect(readingIsFor(capeTown, undefined)).toBe(false);
    expect(readingIsFor(capeTown, "london")).toBe(false);
  });
});
