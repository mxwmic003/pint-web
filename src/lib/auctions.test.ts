import { describe, expect, it } from "vitest";
import { countdown, myLine, type Auction } from "./auctions";

const a = (o: Partial<Auction>): Auction => ({ id: 1, drink_name: "Guinness", quantity: 2, seller: "A drinker", start_price: 5, top_bid: null, min_bid: 5,
  bids: 0, ends_at: "", status: "open", final_price: null, is_mine: false, my_status: null, ...o });

describe("practice auctions (like the app)", () => {
  it("counts down", () => {
    const now = Date.parse("2026-12-07T12:00:00Z");
    expect(countdown("2026-12-07T13:05:30Z", now)).toBe("1h 05m");
    expect(countdown("2026-12-07T12:04:09Z", now)).toBe("4m 09s");
    expect(countdown("2026-12-07T11:59:00Z", now)).toBe("Ended");
  });
  it("says where you stand", () => {
    expect(myLine(a({ is_mine: true }))).toBe("Your auction");
    expect(myLine(a({ my_status: "outbid" }))).toBe("You've been outbid");
    expect(myLine(a({}))).toBeNull();
  });
});
