import { describe, expect, it } from "vitest";
import { monthFromPints } from "./monthPints";
import type { HeldPint } from "./wallet";

const pint = (over: Partial<HeldPint>): HeldPint => ({ id: "x", pub_id: 1, drink_name: "Guinness", quantity: 1, unit_price: 5, normal_price: 5,
  status: "active", bought_at: "2026-12-03T19:00:00Z", redeem_by: "", redeemed_at: null, deal_label: null, payment_status: "captured", pubs: null, ...over });

describe("Your month from the Wallet", () => {
  it("spent, drinks by day, average pint and last month's", () => {
    const r = monthFromPints([
      pint({ quantity: 2, unit_price: 5.5, status: "redeemed", redeemed_at: "2026-12-04T21:00:00Z" }),
      pint({ unit_price: 4.2, bought_at: "2026-12-05T18:00:00Z" }),
      pint({ unit_price: 9, status: "refunded" }),                                   // refunded: not counted
      pint({ unit_price: 5.64, bought_at: "2026-11-20T18:00:00Z" }),
    ], "2026-12-01", "2026-11-01");
    expect(r.spent).toBe(15.2);
    expect(r.byDay).toHaveLength(31);
    expect(r.byDay[3]).toBe(2);
    expect(r.average).toBe(5.07);
    expect(r.previous).toBe(5.64);
  });
  it("a redemption just after midnight in London counts on the London day", () => {
    const r = monthFromPints([pint({ status: "redeemed", redeemed_at: "2026-12-31T23:30:00Z" })], "2026-12-01", "2026-11-01");
    expect(r.byDay[30]).toBe(1);
  });
  it("nothing bought: no average", () => {
    expect(monthFromPints([], "2026-12-01", "2026-11-01").average).toBeNull();
  });
});
