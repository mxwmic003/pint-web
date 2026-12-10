import { describe, expect, it } from "vitest";
import { maxQuantity, offerLive, offerStatus, orderPreview, type Offer } from "./payments";

describe("the Buy screen's preview (the app's BuyPintView; the server decides for real)", () => {
  it("no credit: pints + the £0.25 booking fee, all by card", () => {
    expect(orderPreview(5.12, 1, 0, true)).toEqual({ pints: 5.12, total: 5.37, creditToUse: 0, cardToPay: 5.37 });
  });
  it("credit covers it all: nothing by card", () => {
    expect(orderPreview(5, 2, 20, true)).toEqual({ pints: 10, total: 10.25, creditToUse: 10.25, cardToPay: 0 });
  });
  it("some credit: the card still pays at least the 30p minimum", () => {
    expect(orderPreview(5, 1, 5.1, true)).toMatchObject({ total: 5.25, creditToUse: 4.95, cardToPay: 0.3 });
    expect(orderPreview(5, 1, 2, true)).toMatchObject({ creditToUse: 2, cardToPay: 3.25 });
  });
  it("credit switched off: all by card", () => {
    expect(orderPreview(5, 1, 20, false)).toMatchObject({ creditToUse: 0, cardToPay: 5.25 });
  });
});

const offer = (o: Partial<Offer> = {}): Offer => ({ id: 1, pub_id: 1, drink_id: 1, offer_price: 4, total_pints: 20, sold_pints: 6,
  max_per_person: 4, starts_at: "2026-01-01T00:00:00Z", ends_at: "2099-01-01T00:00:00Z", active: true, ...o });

describe("limited offers (the app's Offer)", () => {
  it("how many at once: up to 6, the per-person max, and what's left", () => {
    expect(maxQuantity()).toBe(6);
    expect(maxQuantity(offer())).toBe(4);
    expect(maxQuantity(offer({ sold_pints: 18 }))).toBe(2);
    expect(maxQuantity(offer({ sold_pints: 20 }))).toBe(1);
  });
  it("status words and live", () => {
    expect(offerStatus(offer())).toBe("14 of 20 left");
    expect(offerStatus(offer({ sold_pints: 20 }))).toBe("Sold out");
    expect(offerStatus(offer({ active: false }))).toBe("Paused");
    expect(offerStatus(offer({ ends_at: "2020-01-01T00:00:00Z" }))).toBe("Ended");
    expect(offerLive(offer())).toBe(true);
    expect(offerLive(offer({ active: false }))).toBe(false);
  });
});
