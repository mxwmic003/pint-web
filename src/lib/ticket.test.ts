import { describe, expect, it } from "vitest";
import { bestPrice, sellerFee } from "./ticket";
import { depthSteps } from "../components/charts/DepthChart";

describe("trade ticket sums (same as the app)", () => {
  it("seller's fee is 2%, at least 5p", () => {
    expect(sellerFee(6.95, 1)).toBe(0.14);
    expect(sellerFee(1, 1)).toBe(0.05);
    expect(sellerFee(7.33, 10)).toBe(1.47);
  });
  it("best price: cheapest seller to buy, highest buyer to sell", () => {
    const book = [{ side: "bid", price: 7.11 }, { side: "bid", price: 7.0 }, { side: "ask", price: 7.33 }, { side: "ask", price: 7.5 }] as const;
    expect(bestPrice([...book], true)).toBe(7.33);
    expect(bestPrice([...book], false)).toBe(7.11);
    expect(bestPrice([], true)).toBeNull();
  });
  it("depth adds up from the best price outwards", () => {
    const { bidSteps, askSteps } = depthSteps([
      { side: "bid", price: 7.0, quantity: 5, orders: 1, issuer: false },
      { side: "bid", price: 7.1, quantity: 2, orders: 1, issuer: false },
      { side: "ask", price: 7.4, quantity: 4, orders: 1, issuer: false },
      { side: "ask", price: 7.3, quantity: 1, orders: 1, issuer: false },
    ]);
    expect(bidSteps).toEqual([{ price: 7.1, pints: 2 }, { price: 7.0, pints: 7 }]);
    expect(askSteps).toEqual([{ price: 7.3, pints: 1 }, { price: 7.4, pints: 5 }]);
  });
});
