import { describe, expect, it } from "vitest";
import { endsText, homeLine, medal, meLine, ordinal, shoutOut, weekDay, wonLine, type ScoutWeekBoard } from "./scoutWeek";

// Price Scout week (44e): the wording matches the app's ScoutWeek.swift line for line
describe("Price Scout week wording", () => {
  it("places and dates", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd", "101st", "111th"]);
    expect([1, 2, 3].map(medal)).toEqual(["🥇", "🥈", "🥉"]);
    expect(weekDay("2026-12-07")).toBe("7 Dec");
    expect(weekDay("2027-01-04")).toBe("4 Jan");
  });

  it("days left, then tonight, then ended", () => {
    const end = "2026-12-20T22:00:00+00:00";   // Cape Town: Sunday midnight
    expect(endsText(end, new Date("2026-12-17T21:00:00Z"))).toBe("4 days left · ends Sunday at midnight");
    expect(endsText(end, new Date("2026-12-18T00:00:00Z"))).toBe("3 days left · ends Sunday at midnight");
    expect(endsText(end, new Date("2026-12-19T21:59:00Z"))).toBe("2 days left · ends Sunday at midnight");
    expect(endsText(end, new Date("2026-12-20T00:00:00Z"))).toBe("Ends tonight at midnight");
    expect(endsText(end, new Date("2026-12-20T22:00:00Z"))).toBe("Ended");
  });

  it("your line, the well-done line and Home's line", () => {
    expect(meLine({ rank: 4, points: 120, prices: 12, pubs: 5 })).toBe("You: 4th with 120 points (12 prices confirmed)");
    expect(meLine({ rank: null, points: 0, prices: 0, pubs: 0 })).toBe("You haven't scored this week yet. Report or confirm a price: it counts once other visitors back it up.");
    expect(wonLine({ place: 1, name: "Sam", points: 300, prices: 42, pubs: 12, is_me: true }, "Cape Town"))
      .toBe("🥇 You were 1st in Cape Town last week: 42 prices confirmed at 12 bars. Your badge is on your profile.");
    const b: ScoutWeekBoard = { city: "cape-town", week_start: "2026-12-14", ends_at: "2026-12-20T22:00:00+00:00", top: [],
      me: { rank: 4, points: 120, prices: 12, pubs: 5 }, last_week: { week_start: "2026-12-07", top: [] } };
    expect(homeLine(b, new Date("2026-12-18T00:00:00Z"))).toBe("You're 4th. Top 3 this week get a badge and a shout-out card. 3 days left · ends Sunday at midnight.");
    expect(homeLine({ ...b, me: null }, new Date("2026-12-18T00:00:00Z"))).toBe("Top 3 this week get a badge and a shout-out card. 3 days left · ends Sunday at midnight.");
  });

  it("the shout-out card: recognition only", () => {
    const c = shoutOut({ place: 1, city: "Cape Town", week_start: "2026-12-07", points: 300, prices: 42, pubs: 12 });
    expect(c).toEqual({
      kicker: "PRICE SCOUT WEEK", headline: "🥇 1st in Cape Town",
      caption: "Top Price Scout for the week of 7 Dec: 42 prices confirmed at 12 bars, keeping pint prices right",
      rows: [["Points that week", "300"], ["Prices confirmed", "42"], ["Bars", "12"]],
      basedOn: "Verified by other visitors · Pint Trader",
    });
    expect(shoutOut({ place: 3, city: "London", week_start: "2026-12-07", points: 3, prices: 1, pubs: 1 }).caption)
      .toBe("Top Price Scout for the week of 7 Dec: 1 price confirmed at 1 bar, keeping pint prices right");
    expect(JSON.stringify(c)).not.toMatch(/£|R\d|prize|win|cash|credit/i);
  });
});
