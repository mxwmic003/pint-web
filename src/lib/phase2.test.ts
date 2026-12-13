import { describe, expect, it } from "vitest";
import { BUILT_IN_CITIES, cityArg, cityClock, comparePrice, fromServer, inCity, money, perCompareText, priceWithSize, servingLabel, type City } from "./city";
import { confidenceLevel, isOpen, trustLine, type DrinkRow, type Pub } from "./pubs";
import { matchPub, OPEN_NOW, SUN_OUT } from "./filters";
import { sunAltitude, sunReason } from "./sun";
import { clusters, zoomFor } from "../pages/MapPage";

const london = BUILT_IN_CITIES[0];
// A second city exactly as CAPE_TOWN_PLAN.md describes it, to prove nothing assumes London
const capeTown: City = {
  ...london, id: "cape-town", name: "Cape Town", country: "ZA", currency: "ZAR", currency_symbol: "R", locale: "en_ZA",
  time_zone: "Africa/Johannesburg", centre_lat: -33.92, centre_lng: 18.42, min_lat: -34.36, min_lng: 18.3, max_lat: -33.47, max_lng: 18.99,
  price_min: 20, price_max: 150, serving_ml: 500, compare_ml: 500, launch_status: "testers", weather_source: null, short_whole_amounts: true, buying_enabled: false,
};

describe("one city source", () => {
  it("reads the server's cities() row (its _lon and whole_amounts_short names)", () => {
    const row = { id: "london", name: "London", country: "GB", currency: "GBP", currency_symbol: "£", whole_amounts_short: false,
      locale: "en_GB", time_zone: "Europe/London", centre_lat: 51.5072, centre_lon: -0.1276, min_lat: 51.28, min_lon: -0.52,
      max_lat: 51.7, max_lon: 0.34, price_min: "1.00", price_max: "20.00", serving_ml: 568, buying_enabled: true };
    const c = fromServer(row);
    expect(c).toMatchObject({ centre_lng: -0.1276, min_lng: -0.52, max_lng: 0.34, price_min: 1, price_max: 20, short_whole_amounts: false, weather_source: "met_office" });
    const cape = fromServer({ ...row, id: "cape-town", whole_amounts_short: true });
    expect(cape.weather_source).toBe("met_office");   // 43a live 13 Dec: every city has its own Met Office reading
    expect(cape.short_whole_amounts).toBe(true);
    expect(c).toMatchObject({ compare_ml: 568, launch_status: "public" });   // older rows without the new columns
    expect(fromServer({ ...row, id: "cape-town", serving_ml: 500, compare_ml: 500, launch_status: "testers" })).toMatchObject({ compare_ml: 500, launch_status: "testers" });
  });
  it("money follows the city: £5.90, R45, R45.50", () => {
    expect(money(5.9, london)).toBe("£5.90");
    expect(money(6, london)).toBe("£6.00");
    expect(money(45, capeTown)).toBe("R45");          // exactly the server's format_price: no space, a full stop
    expect(money(45.5, capeTown)).toBe("R45.50");
    expect(money(1234.5, london)).toBe("£1234.50");
  });
  it("Cape Town sizes and per-500 ml comparisons (42a); London unchanged", () => {
    expect(priceWithSize(45, 440, capeTown)).toBe("R45 · 440 ml");
    expect(priceWithSize(45, null, capeTown)).toBe("R45");
    expect(priceWithSize(6.4, 568, london)).toBe("£6.40");
    expect(comparePrice(40, 330, capeTown)).toBe(60.61);      // the server's own example
    expect(perCompareText(45, 440, capeTown)).toBe("R51.14 per 500 ml");
    expect(perCompareText(45, null, capeTown)).toBeNull();        // already 500 ml: no per line (11 Dec)
    expect(perCompareText(45, 500, capeTown)).toBeNull();
    expect(perCompareText(6.4, 568, london)).toBeNull();
  });
  it("the city goes to the server only outside London", () => {
    expect(cityArg(london)).toEqual({});
    expect(cityArg(capeTown)).toEqual({ p_city: "cape-town" });
  });
  it("what a pint means, and the city's box", () => {
    expect(servingLabel(london)).toBe("pint");
    expect(servingLabel(capeTown)).toBe("500 ml");
    expect(inCity(london, 51.508, -0.128)).toBe(true);
    expect(inCity(capeTown, 51.508, -0.128)).toBe(false);
  });
  it("the clock is the city's, not this computer's", () => {
    const at = new Date("2026-12-01T21:30:00Z"); // 21:30 in London, 23:30 in Cape Town
    expect(cityClock(london, at).minutes).toBe(21 * 60 + 30);
    expect(cityClock(capeTown, at).minutes).toBe(23 * 60 + 30);
  });
});

const pub = (over: Partial<Pub> = {}): Pub => ({
  id: 1, name: "The Test", area: "Soho", latitude: 51.51, longitude: -0.13, on_pint_trader: false, address: null,
  closed_until: null, opening_schedule: { tu: [["12:00", "23:00"]], mo: [["12:00", "25:00"]] }, drinks: [], ...over,
});

describe("opening hours (the app's Pub.isOpen)", () => {
  it("open during today's hours, closed outside them", () => {
    expect(isOpen(pub(), london, new Date("2026-12-01T13:00:00Z"))).toBe(true);   // Tuesday 13:00
    expect(isOpen(pub(), london, new Date("2026-12-01T23:30:00Z"))).toBe(false);  // Tuesday 23:30
  });
  it("last night's hours that run past midnight count", () => {
    expect(isOpen(pub(), london, new Date("2026-12-01T00:30:00Z"))).toBe(true);   // Monday's 12:00–01:00
  });
  it("closed tonight always wins, and no hours = don't know", () => {
    expect(isOpen(pub({ closed_until: "2099-01-01T00:00:00Z" }), london, new Date("2026-12-01T13:00:00Z"))).toBe(false);
    expect(isOpen(pub({ opening_schedule: null }), london)).toBeNull();
  });
});

describe("filters (the app's PubFilter.match)", () => {
  const state = (key: string, status: string) => ({ pub_id: 1, key, value: true, status, source: "OpenStreetMap", yes: 0, no: 0, rating: null, ratings: 0 });
  const inputs = (features: Record<string, ReturnType<typeof state>>, sunIsOut = false) =>
    ({ features: { 1: features }, pins: {}, sunIsOut, city: london, now: new Date("2026-12-01T13:00:00Z") });
  it("a confirmed feature matches, an unconfirmed one matches only when included", () => {
    const f = { selected: ["beer_garden"], includeUnconfirmed: true };
    expect(matchPub(pub(), f, inputs({ beer_garden: state("beer_garden", "confirmed") }))).toBe("confirmed");
    expect(matchPub(pub(), f, inputs({ beer_garden: state("beer_garden", "unconfirmed") }))).toBe("unconfirmed");
    expect(matchPub(pub(), { ...f, includeUnconfirmed: false }, inputs({ beer_garden: state("beer_garden", "unconfirmed") }))).toBe("no");
    expect(matchPub(pub(), f, inputs({}))).toBe("no");
  });
  it("Sun's out needs the sun and somewhere to sit outside", () => {
    const f = { selected: [SUN_OUT], includeUnconfirmed: true };
    expect(matchPub(pub(), f, inputs({ waterside: state("waterside", "confirmed") }, true))).toBe("confirmed");
    expect(matchPub(pub(), f, inputs({ waterside: state("waterside", "confirmed") }, false))).toBe("no");
    expect(matchPub(pub(), f, inputs({ food: state("food", "confirmed") }, true))).toBe("no");
  });
  it("Open now uses the hours", () => {
    expect(matchPub(pub(), { selected: [OPEN_NOW], includeUnconfirmed: true }, inputs({}))).toBe("confirmed");
  });
});

describe("Sun's out", () => {
  it("the sun's height: high at a June noon in London, below the horizon at midnight", () => {
    expect(sunAltitude(new Date("2026-06-21T12:00:00Z"), 51.5, -0.12)).toBeGreaterThan(60);
    expect(sunAltitude(new Date("2026-06-21T00:00:00Z"), 51.5, -0.12)).toBeLessThan(0);
  });
  it("needs a recent sunny reading; a city without weather says so", () => {
    const noon = new Date("2026-06-21T12:00:00Z");
    expect(sunReason(london, { sunny: true, summary: "Sunny", temperature: 22, fetched_at: "2026-06-21T11:30:00Z" }, noon)).toBeNull();
    expect(sunReason(london, { sunny: false, summary: "Cloudy", temperature: 15, fetched_at: "2026-06-21T11:30:00Z" }, noon)).toBe("Cloudy in London now");
    expect(sunReason(london, { sunny: true, summary: "Sunny", temperature: 22, fetched_at: "2026-06-21T08:00:00Z" }, noon)).toBe("No recent weather reading");
    expect(sunReason(capeTown, null, new Date("2026-12-21T10:00:00Z"))).toBe("No weather for Cape Town yet");
  });
});

describe("prices you can trust (the app's confidence)", () => {
  const drink = (over: Partial<DrinkRow>): DrinkRow => ({ id: 1, name: "Guinness", type: "Stout", price: 6, live_price: null, source: "pub",
    price_checked_at: new Date().toISOString(), reporters: 1, available: true, ai_confidence: null, source_url: null, ...over });
  it("labels match the app", () => {
    expect(confidenceLevel(drink({ source: "pub" }))).toBe("Reliable");
    expect(confidenceLevel(drink({ source: "drinker", reporters: 2 }))).toBe("Likely");
    expect(confidenceLevel(drink({ source: "scraped", ai_confidence: "low" }))).toBe("Unconfirmed");
    expect(trustLine(drink({ source: "drinker", reporters: 3 }))).toBe("Confirmed by 3 drinkers");
  });
});

describe("the map at each zoom (the app's MapClusters)", () => {
  it("zoom levels by how much of the map shows", () => {
    expect(zoomFor(0.2)).toBe("city");
    expect(zoomFor(0.03)).toBe("area");
    expect(zoomFor(0.01)).toBe("street");
  });
  it("close pubs share a bubble; far ones don't", () => {
    const c = clusters([{ id: 1, latitude: 51.5001, longitude: -0.1201 }, { id: 2, latitude: 51.5002, longitude: -0.1202 }, { id: 3, latitude: 51.58, longitude: -0.01 }], 0.18, 0.3);
    expect(c.map((x) => x.ids.length).sort()).toEqual([1, 2]);
  });
});

describe("Price Scout (the app's Rewards.swift)", async () => {
  const { describePoints, progress, statusText, stillToCheck } = await import("./rewards");
  it("level progress and wording", () => {
    const r = { points: 30, level_starts_at: 20, next_level_at: 70 } as Parameters<typeof progress>[0];
    expect(progress(r)).toBeCloseTo(0.2);
    expect(progress({ ...r, next_level_at: null })).toBe(1);
    expect(describePoints(10, "pending", null)).toBe("+10 points, pending until 3 other visitors (or the pub) confirm the same price.");
    expect(describePoints(0, "none", "you reported this drink here this week")).toBe("No points this time: you reported this drink here this week");
    expect(statusText({ status: "rejected", points: 10 } as Parameters<typeof statusText>[0])).toBe("−5");
  });
  it("asks about prices over 2 weeks old, 3 at most", () => {
    const now = Date.parse("2026-12-01T12:00:00Z");
    const d = (days: number, price = 5) => ({ price, price_checked_at: new Date(now - days * 86_400_000).toISOString() });
    expect(stillToCheck([d(20), d(3), d(15, 0), d(30), d(40), d(50)], now).length).toBe(3);
    expect(stillToCheck([d(3)], now)).toEqual([]);
  });
});

describe("Pint Stats helpers (the app's)", async () => {
  const { signedPercent, valueText, pubsText } = await import("./stats");
  it("words and signs", () => {
    expect(signedPercent(2.44)).toBe("+2.4%");
    expect(signedPercent(-1)).toBe("−1.0%");
    expect(signedPercent(0.01)).toBe("0.0%");
    expect(valueText(-12.3)).toBe("12% below");
    expect(valueText(3, true)).toBe("3% pricier");
    expect(valueText(0.2)).toBe("Right on");
    expect(pubsText(1)).toBe("1 pub");
    expect(pubsText(3020)).toBe("3,020 pubs");
  });
});

describe("the I'm here distance", async () => {
  const { distanceWords } = await import("./ratings");
  it("in words", () => {
    expect(distanceWords(150)).toBe("150 m");
    expect(distanceWords(50000)).toBe("50 km");
    expect(distanceWords(1500)).toBe("1.5 km");
  });
});
