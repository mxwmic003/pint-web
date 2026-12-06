import { describe, expect, it } from "vitest";
import { photoMessage } from "./rewards";
import { isBounty } from "./pubs";

describe("the bounty map (27a)", () => {
  const now = Date.parse("2026-12-06T12:00:00Z");
  const day = 86_400_000;
  it("is a bounty when no price was checked in 30 days", () => {
    expect(isBounty({ drinks: [] }, now)).toBe(true);
    expect(isBounty({ drinks: [{ price: 5.5, price_checked_at: new Date(now - 31 * day).toISOString() }] }, now)).toBe(true);
    expect(isBounty({ drinks: [{ price: null, price_checked_at: new Date(now - day).toISOString() }] }, now)).toBe(true);
  });
  it("isn't once any price was checked recently", () => {
    expect(isBounty({ drinks: [{ price: 5.5, price_checked_at: new Date(now - 29 * day).toISOString() }] }, now)).toBe(false);
  });
});

describe("menu and receipt photos (27a)", () => {
  it("says what happened", () => {
    expect(photoMessage({ drinks: [], refused: "This photo has already been sent." })).toBe("This photo has already been sent.");
    expect(photoMessage({ drinks: [] })).toMatch(/couldn't find any pint prices/);
    expect(photoMessage({ drinks: [{ name: "Guinness", price: 6.2 }, { name: "Camden Hells", price: 6.5 }], saved: { saved: 2, points: 30, status: "pending", reason: null } }))
      .toBe("2 prices saved. +30 points, pending until one of them is confirmed.");
    expect(photoMessage({ drinks: [{ name: "Guinness", price: 6.2 }], saved: { saved: 1, points: 0, status: "capped", reason: "5 photos a day earn points" } }))
      .toBe("1 price saved. No points this time: 5 photos a day earn points");
  });
});
