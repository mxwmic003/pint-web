import { describe, expect, it } from "vitest";
import { segmentPath, sliceAngles } from "./RingChart";

describe("allocation ring", () => {
  it("slices share the full circle in proportion", () => {
    const a = sliceAngles([50, 30, 20]);
    expect(a[0]).toEqual([0, 180]);
    expect(a[1][0]).toBe(180);
    expect(a[1][1]).toBeCloseTo(288);
    expect(a[2][1]).toBeCloseTo(360);
  });
  it("one holding draws an (almost) full ring", () => {
    const [[start, end]] = sliceAngles([10]);
    expect(start).toBe(0);
    expect(end).toBeCloseTo(359.99);
    expect(segmentPath(start, end)).toContain(" 0 1 1 "); // the long way round
  });
  it("nothing held draws nothing", () => {
    expect(sliceAngles([0, 0])).toEqual([[0, 0], [0, 0]]);
  });
});
