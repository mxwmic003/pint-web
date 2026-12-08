import { describe, expect, it } from "vitest";
import { likesFromPreferences, likesLine, shareText, stopDetails, walkMinutes, type CrawlStop } from "./crawls";

const stop = (o: Partial<CrawlStop>): CrawlStop => ({ position: 2, pub_id: 1, pub: "The Swan", area: null, latitude: 51.5, longitude: -0.1,
  planned_at: "2026-12-06T19:00:00Z", walk_m: 260, open: true, deal_percent: null, cheapest: null, outside: true, my_vote: null, votes: 0, ...o });

describe("pub crawls (like the app)", () => {
  it("describes a stop", () => {
    expect(stopDetails(stop({}), "Europe/London")).toBe("19:00 · 3 min walk · open · outside space");
    expect(stopDetails(stop({ position: 1, open: null, outside: false }), "Europe/London")).toBe("19:00 · hours unknown");
    expect(walkMinutes(20)).toBe(1);
  });
  it("turns favourite drinks into drink types", () => {
    expect(likesFromPreferences(["Guinness", "Stout", "Wine", "Pale ale"])).toEqual(["Pale Ale", "Stout"]);
  });
  it("shares counts, never who, and the app's link", () => {
    expect(likesLine({ Lager: 1, Stout: 2 })).toBe("2 like Stout · 1 like Lager");
    expect(shareText({ title: "Friday", code: "AB12CD34" })).toBe('Join my pub crawl "Friday" on Pint Trader: code AB12CD34 (Me > Pub crawls), or https://mxwmic003.github.io/pint-web/#/crawl/AB12CD34');
  });
});

describe("Plan it for me: the words", async () => {
  const { splitPlanWords } = await import("./crawls");
  it("finds the number of stops and where it ends; the rest goes to parse-search", () => {
    expect(splitPlanWords("4 cheap pubs in Shoreditch ending near Liverpool St")).toEqual({ stops: 4, end: "Liverpool St", rest: "4 cheap pubs in Shoreditch" });
    expect(splitPlanWords("three pubs with gardens, finish at The Crown.")).toEqual({ stops: 3, end: "The Crown", rest: "three pubs with gardens" });
    expect(splitPlanWords("cheap stout")).toEqual({ stops: null, end: null, rest: "cheap stout" });
  });
});
