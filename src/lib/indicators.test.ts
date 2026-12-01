import { describe, expect, it } from "vitest";
import { bollinger, rsi, sma } from "./indicators";
// Made by running the app's own Indicators.swift on the same prices (see the session 4 notes in ROADMAP)
import app from "./fixtures/indicators-from-app.json";

function same(web: (number | null)[], fromApp: (number | null)[]) {
  expect(web.length).toBe(fromApp.length);
  web.forEach((v, i) => {
    if (fromApp[i] === null) expect(v, `position ${i}`).toBeNull();
    else expect(v, `position ${i}`).toBeCloseTo(fromApp[i] as number, 9);
  });
}

describe("Pro chart maths matches the app exactly", () => {
  it("moving averages (20 and 50)", () => {
    same(sma(app.prices, 20), app.sma20);
    same(sma(app.prices, 50), app.sma50);
  });
  it("Bollinger bands", () => {
    const b = bollinger(app.prices);
    same(b.map((x) => x?.upper ?? null), app.bollUpper);
    same(b.map((x) => x?.middle ?? null), app.bollMiddle);
    same(b.map((x) => x?.lower ?? null), app.bollLower);
  });
  it("RSI 14, including flat, always rising and too-short series", () => {
    same(rsi(app.prices), app.rsi14);
    same(rsi(Array(16).fill(5)), app.flatRsi);
    same(rsi(Array.from({ length: 16 }, (_, i) => 5 + i * 0.1)), app.risingRsi);
    same(rsi([5, 6, 7]), app.shortRsi);
  });
  it("by hand: SMA of 1..5 over 3 is 2, 3, 4", () => {
    expect(sma([1, 2, 3, 4, 5], 3)).toEqual([null, null, 2, 3, 4]);
  });
});
