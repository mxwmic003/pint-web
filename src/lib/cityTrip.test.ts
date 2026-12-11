import { beforeEach, describe, expect, it } from "vitest";
import { BUILT_IN_CITIES, type City } from "./city";
import { answerCityOffer, cityToOffer } from "./cityTrip";

const london = BUILT_IN_CITIES[0];
const capeTown: City = { ...london, id: "cape-town", name: "Cape Town", min_lat: -34.36, max_lat: -33.47, min_lng: 18.3, max_lng: 18.99 };
const cities = [london, capeTown];
const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
    getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } });
});

describe("You're in Cape Town (42a): from the city's box, once per trip", () => {
  it("inside Cape Town with London selected: offered; with Cape Town selected: not", () => {
    expect(cityToOffer(cities, london, -33.92, 18.42)?.id).toBe("cape-town");
    expect(cityToOffer(cities, capeTown, -33.92, 18.42)).toBeNull();
    expect(cityToOffer(cities, london, 51.5, -0.12)).toBeNull();
  });
  it("answered: not again this trip; after leaving the box, the next visit offers again", () => {
    answerCityOffer(capeTown);
    expect(cityToOffer(cities, london, -33.92, 18.42)).toBeNull();
    expect(cityToOffer(cities, london, -33.95, 18.5)).toBeNull();    // still in the box
    expect(cityToOffer(cities, london, 51.5, -0.12)).toBeNull();     // home: the trip ends
    expect(cityToOffer(cities, london, -33.92, 18.42)?.id).toBe("cape-town");
  });
  it("only cities in this account's list: a guest without Cape Town is never offered it", () => {
    expect(cityToOffer([london], london, -33.92, 18.42)).toBeNull();
  });
});
