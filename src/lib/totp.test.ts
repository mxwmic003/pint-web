import { describe, expect, it } from "vitest";
import { fromBase64, rotatingQrText, secondsLeft, totp } from "./totp";

describe("rotating QR digits (RFC 6238, HMAC-SHA-256, 30 s), the app chat's test values", () => {
  const key = new TextEncoder().encode("12345678901234567890123456789012");
  it("matches the known values", async () => {
    expect(await totp(key, 59)).toBe("119246");
    expect(await totp(key, 1111111109)).toBe("084774");
  });
  it("the same digits for 30 seconds, then new ones", async () => {
    expect(await totp(key, 60)).toBe(await totp(key, 89));
    expect(await totp(key, 89)).not.toBe(await totp(key, 90));
    expect(secondsLeft(60)).toBe(30);
    expect(secondsLeft(89.5)).toBe(1);
  });
  it("text and secret format", () => {
    expect(rotatingQrText("AB12CD34", "084774")).toBe("PTQ1.AB12CD34.084774");
    expect(Array.from(fromBase64("AQID"))).toEqual([1, 2, 3]);
  });
});
