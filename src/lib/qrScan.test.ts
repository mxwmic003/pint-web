import { describe, expect, it } from "vitest";
import { friendCodeFrom } from "./qrScan";

describe("scanning a friend's QR code", () => {
  it("takes the friend code from a Pint Trader friend QR", () => {
    expect(friendCodeFrom("pinttrader-friend:7F3A9C21B0")).toBe("7F3A9C21B0");
  });
  it("ignores other QR codes", () => {
    expect(friendCodeFrom("https://example.com")).toBeNull();
    expect(friendCodeFrom("pinttrader:voucher:ABC")).toBeNull();
    expect(friendCodeFrom("pinttrader-friend:<script>")).toBeNull();
    expect(friendCodeFrom(null)).toBeNull();
  });
});
