import { describe, expect, it } from "vitest";
import { cellsFor, CELL_LAT, CELL_LNG } from "./pubs";
import { withoutIds } from "./monitoring";

describe("your location never leaves the browser", () => {
  it("pubs are asked for in fixed grid cells, never in a box centred on you", () => {
    const me = { lat: 51.50735, lng: -0.1279 };
    const cells = cellsFor({ minLat: me.lat - 0.02, maxLat: me.lat + 0.02, minLng: me.lng - 0.03, maxLng: me.lng + 0.03 });
    expect(cells.length).toBeLessThanOrEqual(16);
    for (const c of cells) {
      for (const v of [c.minLat, c.maxLat]) expect(Math.abs(v / CELL_LAT - Math.round(v / CELL_LAT))).toBeLessThan(1e-6);
      for (const v of [c.minLng, c.maxLng]) expect(Math.abs(v / CELL_LNG - Math.round(v / CELL_LNG))).toBeLessThan(1e-6);
      expect(JSON.stringify(c)).not.toMatch(/5073|1279/);
    }
    // two people a few hundred metres apart ask for exactly the same cells
    const other = cellsFor({ minLat: 51.509 - 0.02, maxLat: 51.509 + 0.02, minLng: -0.125 - 0.03, maxLng: -0.125 + 0.03 });
    expect(new Set(other.map((c) => JSON.stringify(c)))).toEqual(new Set(cells.map((c) => JSON.stringify(c))));
  });
  it("a huge box (the whole city) is one snapped box", () => {
    expect(cellsFor({ minLat: 51.28, maxLat: 51.7, minLng: -0.52, maxLng: 0.34 }).length).toBe(1);
  });
});

describe("error reports carry no ids", () => {
  it("pint, pub and story ids come out of addresses", () => {
    expect(withoutIds("https://x/pint-web/#/wallet/3f2a9c1e-1111-4a2b-9c3d-0123456789ab")).toBe("https://x/pint-web/#/wallet/:id");
    expect(withoutIds("#/prices/pub/165")).toBe("#/prices/pub/:id");
    expect(withoutIds("#/market/news/12/")).toBe("#/market/news/:id/");
  });
});
