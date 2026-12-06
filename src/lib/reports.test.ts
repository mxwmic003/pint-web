import { describe, expect, it } from "vitest";
import { londonMonthStart, monthName } from "./reports";

describe("Your month", () => {
  it("counts months back in London, across a year", () => {
    const now = new Date("2026-01-15T12:00:00Z");
    expect(londonMonthStart(0, now)).toBe("2026-01-01");
    expect(londonMonthStart(1, now)).toBe("2025-12-01");
    expect(londonMonthStart(5, now)).toBe("2025-08-01");
  });
  it("uses London's day at midnight", () => {
    expect(londonMonthStart(0, new Date("2026-03-31T23:30:00Z"))).toBe("2026-04-01"); // already April in London (BST)
  });
  it("names the month", () => expect(monthName("2026-12-01")).toBe("December 2026"));
});
