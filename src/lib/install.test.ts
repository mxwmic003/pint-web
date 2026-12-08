import { describe, expect, it } from "vitest";
import { browserKind } from "./install";

const SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";
describe("Add to Home Screen: which steps to show", () => {
  it("knows Safari, Chrome and other browsers on iPhone", () => {
    expect(browserKind(SAFARI)).toBe("ios-safari");
    expect(browserKind(SAFARI.replace("Version/18.5", "CriOS/131.0.6778.73"))).toBe("ios-chrome");
    expect(browserKind(SAFARI.replace("Version/18.5", "FxiOS/133.0"))).toBe("ios-other");
    expect(browserKind("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.5 Safari/605.1.15", true)).toBe("ios-safari");
  });
  it("knows in-app browsers, which can't add to the Home Screen", () => {
    expect(browserKind(SAFARI + " Instagram 350.0.0")).toBe("in-app");
    expect(browserKind(SAFARI.replace("Safari/604.1", "WhatsApp/24.1"))).toBe("in-app");
    expect(browserKind("Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36")).toBe("in-app");
  });
  it("knows Android and computers", () => {
    expect(browserKind("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36")).toBe("android");
    expect(browserKind("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/131.0 Safari/537.36", false)).toBe("computer");
  });
});
