import { describe, expect, it } from "vitest";
import { barLine, barPick, marketPrice, practiceValue, type BarPrice } from "./barPrice";
import type { City } from "./city";

const london = { id: "london", currency: "GBP", currency_symbol: "£", locale: "en_GB", short_whole_amounts: false } as unknown as City;
const row = (pub_name: string, price: number, lat: number, lng: number): BarPrice =>
  ({ pub_id: Math.round(price * 100), pub_name, area: null, latitude: lat, longitude: lng, price, checked_at: null, confidence: 90, on_pint_trader: false });

describe("Market naming and the bar price line (9 Dec)", () => {
  it("the Market column reads 5.12 PC while practice-only, £5.12 once real money is live", () => {
    expect(marketPrice(5.123, { rate: 1, live: false }, london)).toBe("5.12 PC");
    expect(marketPrice(5.123, { rate: 1, live: true }, london)).toBe("£5.12");
  });
  it("balances: ≈ £88.30 practice value, not real money, at the server's rate", () => {
    expect(practiceValue(88.3, { rate: 1, live: false }, london)).toBe("≈ £88.30 practice value, not real money");
    expect(practiceValue(10, { rate: 0.5, live: false }, london)).toBe("≈ £5.00 practice value, not real money");
  });
  it("picks the cheapest within about a mile of you, else the city's cheapest (rows come cheapest first)", () => {
    const far = row("Far Cheap", 4.0, 51.6, -0.3), near = row("Near Pricier", 5.5, 51.5101, -0.1201), nearer = row("Near Cheaper", 5.2, 51.511, -0.121);
    const rows = [far, nearer, near];
    expect(barPick(rows, { lat: 51.51, lng: -0.12 })?.pub_name).toBe("Near Cheaper");
    expect(barPick(rows, null)?.pub_name).toBe("Far Cheap");
    expect(barPick(rows, { lat: 53.48, lng: -2.24 })?.pub_name).toBe("Far Cheap");   // nothing near: the city's cheapest
    expect(barPick([], null)).toBeNull();
  });
  it("reads At the bar from £4.95 · The Lamplighter, cutting long names, never 'tonight'", () => {
    expect(barLine(row("The Lamplighter", 4.95, 0, 0), london)).toBe("At the bar from £4.95 · The Lamplighter");
    const long = barLine(row("The Very Long Name of a Pub Somewhere", 5, 0, 0), london);
    expect(long).toBe("At the bar from £5.00 · The Very Long Name of…");
    expect(long).not.toMatch(/tonight/i);
  });
});
