import { describe, expect, it } from "vitest";
import { keywords, noteOpened, picks, runQuery, type TasteProfile } from "./forYou";
import { BUILT_IN_CITIES } from "./city";
import type { Pub } from "./pubs";

const city = BUILT_IN_CITIES[0];
const pub = (id: number, types: string[], over: Partial<Pub> = {}): Pub => ({ id, name: `Pub ${id}`, area: "Clapham · SW4", latitude: 51.4620, longitude: -0.1380,
  on_pint_trader: false, address: null, closed_until: null, opening_schedule: null,
  drinks: types.map((t, i) => ({ id: id * 10 + i, name: t === "Stout" ? "Guinness" : `${t} ${i}`, type: t, price: 5 + i, live_price: null, source: null, price_checked_at: null, reporters: 1, available: true, ai_confidence: null, source_url: null })), ...over });
const taste: TasteProfile = { types: { Stout: 2 }, features: { beer_garden: 1 }, hiddenPubs: [] };
const features = { 1: { beer_garden: { pub_id: 1, key: "beer_garden", value: true, status: "confirmed", source: null, yes: 1, no: 0, rating: null, ratings: 0 } } };

describe("For you (picked in the browser, like the app)", () => {
  it("scores on your taste and says why", () => {
    const at = { lat: 51.4620, lng: -0.1300 }; // about 550 m east
    const p = picks([pub(1, ["Stout", "Lager"]), pub(2, ["Lager"])], at, taste, features, { beer_garden: "Beer garden" }, city);
    expect(p.map((x) => x.pub.id)).toEqual([1]);
    expect(p[0].reasons).toEqual(["You like Stout", "Beer garden", "6 min walk"]);
  });
  it("leaves out pubs marked Not for me and ones over 1.5 km away", () => {
    expect(picks([pub(1, ["Stout"])], null, { ...taste, hiddenPubs: [1] }, {}, {}, city)).toEqual([]);
    expect(picks([pub(1, ["Stout"])], { lat: 51.50, lng: -0.10 }, taste, {}, {}, city)).toEqual([]);
  });
  it("nudges the profile when a pub is opened, capped at 3", () => {
    const n = noteOpened({ types: { Stout: 2.95 }, features: {}, hiddenPubs: [] }, pub(1, ["Stout", "Cider"]), ["quiet"]);
    expect(n.types).toEqual({ Stout: 3, Cider: 0.1 });
    expect(n.features).toEqual({ quiet: 0.05 });
  });
});

describe("Ask in plain English", () => {
  it("understands words without AI", () => {
    const q = keywords("cheap guinness with a beer garden under £6 in Clapham");
    expect(q).toMatchObject({ drink: "Guinness", drink_type: "Stout", max_price: 6, features: ["beer_garden"], area: "Clapham", sort: "cheapest" });
  });
  it("runs a query over the loaded pubs", () => {
    const q = keywords("stout with a garden");
    expect(runQuery(q, [pub(1, ["Stout"]), pub(2, ["Stout"])], null, features, city).map((p) => p.id)).toEqual([1]);
  });
});

describe("nothing matched: leave out one filter at a time, and say which", async () => {
  const { runRelaxed } = await import("./forYou");
  const stoutGarden = pub(1, ["Stout"]);
  it("drops the feature first when that's what stops a match", () => {
    const q = { ...keywords("stout with a beer garden"), features: ["beer_garden", "quiz"] };
    const r = runRelaxed(q, [stoutGarden, pub(2, ["Lager"])], null, features, city);
    expect(r.pubs.map((p) => p.id)).toEqual([1]);
    expect(r.relaxed).toEqual(["quiz"]);
  });
  it("then the price, then the exact drink", () => {
    const q = keywords("cheap guinness under £3");
    const r = runRelaxed(q, [stoutGarden], null, {}, city);
    expect(r.relaxed).toEqual(["under £3.00"]);
    expect(r.pubs.map((p) => p.id)).toEqual([1]);
    const r2 = runRelaxed({ ...keywords("guinness"), drink: "Murphy's" }, [stoutGarden], null, {}, city);
    expect(r2.relaxed).toEqual(["just Murphy's"]);
  });
  it("says nothing when everything matched, or when nothing ever does", () => {
    expect(runRelaxed(keywords("stout"), [stoutGarden], null, {}, city).relaxed).toEqual([]);
    expect(runRelaxed(keywords("stout"), [], null, {}, city)).toEqual({ pubs: [], relaxed: [] });
  });
});
