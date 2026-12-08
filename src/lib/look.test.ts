import { describe, expect, it } from "vitest";
import { groupFor, lookFor } from "./look";

describe("Design K: which look each screen gets", () => {
  it("the Market and trading are the board; the admin hub stays plain; everything else is glass", () => {
    for (const p of ["/market", "/market/drink/Guinness", "/market/portfolio", "/market/auctions", "/market/stats"]) expect(lookFor(p)).toBe("board");
    for (const p of ["/welcome", "/home", "/prices", "/map", "/prices/pub/3", "/wallet", "/wallet/7", "/account", "/friends", "/account/price-scout", "/crawl/plan", "/market/news"]) expect(lookFor(p)).toBe("glass");
    expect(lookFor("/admin")).toBe("plain");
  });
  it("crawl screens are their own group (for concept J later)", () => {
    expect(groupFor("/crawl/plan")).toBe("night");
    expect(groupFor("/account/crawls")).toBe("night");
    expect(groupFor("/home")).toBeNull();
  });
});
