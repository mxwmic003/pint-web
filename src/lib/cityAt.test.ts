import { describe, expect, it } from "vitest";
import { cityAt } from "../components/CityChip";
import { BUILT_IN_CITIES } from "./city";

const capeTown = { ...BUILT_IN_CITIES[0], id: "cape-town", name: "Cape Town", min_lat: -34.36, max_lat: -33.47, min_lng: 18.3, max_lng: 19.0 };
describe("the city a device is in (worked out on the device)", () => {
  it("finds the live city whose box holds the point", () => {
    expect(cityAt([BUILT_IN_CITIES[0], capeTown], 51.5, -0.12)?.id).toBe("london");
    expect(cityAt([BUILT_IN_CITIES[0], capeTown], -33.92, 18.42)?.id).toBe("cape-town");
  });
  it("is none outside every live city (the chip decides)", () => {
    expect(cityAt([BUILT_IN_CITIES[0]], 48.86, 2.35)).toBeNull();
    expect(cityAt([BUILT_IN_CITIES[0]], -33.92, 18.42)).toBeNull();   // Cape Town while it isn't live
  });
});
