import { describe, expect, it } from "vitest";
import { byPub, listLine, when, type Screening } from "./matchday";

const game = (over: Partial<Screening>): Screening => ({
  id: 1, pub_id: 7, pub: "The Ferryman", area: null, title: "Arsenal v Spurs", sport: "football",
  starts_at: "2026-12-06T20:00:00Z", ends_at: "2026-12-06T22:00:00Z", sound: false, note: null, deal_percent: null, on_now: false, ...over,
});
const tz = "Europe/London";

describe("match-day wording (like the app)", () => {
  it("on now", () => {
    const now = new Date("2026-12-06T20:30:00Z");
    expect(when(game({ sound: true }), tz, now)).toBe("On now · sound on");
    expect(listLine(game({}), tz, now)).toBe("On now: Arsenal v Spurs");
  });
  it("later today: Tonight from 17:00, else Today", () => {
    const now = new Date("2026-12-06T10:00:00Z");
    expect(when(game({}), tz, now)).toBe("Tonight 20:00 · sound off");
    expect(when(game({ starts_at: "2026-12-06T15:00:00Z", ends_at: "2026-12-06T17:00:00Z", sound: null }), tz, now)).toBe("Today 15:00");
    expect(listLine(game({}), tz, now)).toBe("Arsenal v Spurs · Tonight 20:00 · sound off");
  });
  it("another day: the weekday", () => {
    expect(when(game({ starts_at: "2026-12-12T17:30:00Z", sound: null }), tz, new Date("2026-12-06T10:00:00Z"))).toBe("Sat 17:30");
  });
  it("puts a pub's game on now first", () => {
    const now = new Date("2026-12-06T20:30:00Z");
    const m = byPub([game({ id: 2, starts_at: "2026-12-07T12:00:00Z", ends_at: "2026-12-07T14:00:00Z" }), game({ id: 3 })], now);
    expect(m.get(7)!.map((g) => g.id)).toEqual([3, 2]);
  });
});
