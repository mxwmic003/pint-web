import { describe, expect, it } from "vitest";
import { canCancel, canRemove, codeChars, gateStep, logWords, reportCsv, reportDay, reportFileName, roleName, spacedCode, type PubWeekReport } from "./portal";

describe("the pub portal's helpers", () => {
  it("names roles and spaces codes like the app", () => {
    expect(roleName("owner")).toBe("Owner");
    expect(roleName("manager")).toBe("Manager");
    expect(roleName("staff")).toBe("Staff");
    expect(spacedCode("ABCDEFGH")).toBe("ABCD-EFGH");
    expect(codeChars(" abcd-efgh ")).toBe("ABCDEFGH");
  });

  it("who can remove whom and cancel which codes (the server checks too)", () => {
    expect(canRemove("owner", { role: "manager", is_me: false })).toBe(true);
    expect(canRemove("manager", { role: "staff", is_me: false })).toBe(true);
    expect(canRemove("manager", { role: "manager", is_me: false })).toBe(false);
    expect(canRemove("owner", { role: "manager", is_me: true })).toBe(false);
    expect(canRemove("staff", { role: "staff", is_me: false })).toBe(false);
    expect(canCancel("manager", { role: "manager" })).toBe(false);
    expect(canCancel("manager", { role: "staff" })).toBe(true);
    expect(canCancel("owner", { role: "manager" })).toBe(true);
  });

  it("the two-step gate: set up when required, the code once set up, otherwise open", () => {
    const s = { required: false, manages_a_pub: true, enrolled: false, done: false, backup_codes_left: 0 };
    expect(gateStep(s)).toBe("open");                                   // not required yet: suggested only
    expect(gateStep({ ...s, required: true })).toBe("setup");
    expect(gateStep({ ...s, enrolled: true })).toBe("code");             // set up: the code every session, like the app
    expect(gateStep({ ...s, enrolled: true, done: true })).toBe("open");
    expect(gateStep(null)).toBe("open");
  });

  it("the team log's words", () => {
    expect(logWords("invite_created")).toBe("made an invite code");
    expect(logWords("two_step_reset_with_backup_code")).toBe("two step reset with backup code");
  });

  it("the report's day is in the city's calendar", () => {
    const now = new Date("2026-12-10T23:30:00Z");
    expect(reportDay(0, "Europe/London", now)).toBe("2026-12-10");
    expect(reportDay(0, "Africa/Johannesburg", now)).toBe("2026-12-11");
    expect(reportDay(1, "Europe/London", now)).toBe("2026-12-03");
  });

  it("the weekly report as CSV: quoted where needed, never a formula", () => {
    const r: PubWeekReport = {
      pub: "The \"Wells\", Hampstead", week_start: "2026-12-07",
      sales: { pints_sold: 12, takings: 64.5, pints_redeemed: 10, first_visits: 3 },
      visitors: "5-10", new_visitors: "fewer than 5",
      ratings: { pub_score: 7.84, raters: 9, pint_ratings_this_week: 4, best_pints: [{ drink: "=HYPERLINK(1)", score: 8.5 }] },
      prices: { listed: 20, checked_this_week: 6, confirmed_by_drinkers: 3, oldest_days: 40 },
      area_compare: { pub: 5.9, area: 6.1, district: "NW3" }, games_shown: 2, deals: 1,
    };
    const lines = reportCsv(r).trim().split("\n");
    expect(lines[0]).toBe("Metric,Value");   // the app's layout (Reports.swift)
    expect(lines.slice(1, 9)).toEqual(['"Pub","The ""Wells"", Hampstead"', '"Week starting","2026-12-07"', '"Visitors","5-10"',
      '"New visitors","fewer than 5"', '"Pints sold","12"', '"Takings (£)","64.50"', '"Pints redeemed","10"', '"First visits","3"']);
    expect(lines).toContain('"Pub score","7.8"');
    expect(lines.at(-1)).toBe(`"Best pint: =HYPERLINK(1)","8.5"`);
    expect(reportCsv({ ...r, sales: null })).not.toContain("Takings");
    expect(reportCsv({ ...r, ratings: { ...r.ratings, pub_score: null } })).toContain('"Pub score",""');
    expect(reportCsv({ ...r, pub: "=cmd()" }).split("\n")[1]).toBe(`"Pub","'=cmd()"`);
    expect(reportFileName({ ...r, pub: "Bar/Kitchen" })).toBe("Pint Trader Bar-Kitchen week 2026-12-07.csv");
  });
});
