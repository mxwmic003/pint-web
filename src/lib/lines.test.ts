import { describe, expect, it } from "vitest";
import { lineKey, lineTitle, parseLineKey, stationsInOrder, type LineStation } from "./lines";
import { filterLabel, matchPub } from "./filters";
import type { Pub } from "./pubs";
import type { City } from "./city";

describe("pubs along a line (51a)", () => {
  it("names lines like the app", () => {
    expect(lineTitle({ name: "Victoria", mode: "tube" })).toBe("Victoria line");
    expect(lineTitle({ name: "Mildmay", mode: "overground" })).toBe("Mildmay line");
    expect(lineTitle({ name: "Elizabeth line", mode: "elizabeth-line" })).toBe("Elizabeth line");
    expect(lineTitle({ name: "DLR", mode: "dlr" })).toBe("DLR");
  });
  it("the filter key carries the title for the chip, and only pubs near the line match", () => {
    const key = lineKey({ id: "victoria", name: "Victoria", mode: "tube", colour: null, stations: 16, credit: "" });
    expect(parseLineKey(key)).toEqual({ id: "victoria", title: "Victoria line" });
    expect(filterLabel(key, {})).toBe("Near the Victoria line");
    const x = { features: {}, pins: {}, sunIsOut: false, city: {} as City, nearLine: new Set([1]) };
    const f = { selected: [key], includeUnconfirmed: true };
    expect(matchPub({ id: 1 } as Pub, f, x)).toBe("confirmed");
    expect(matchPub({ id: 2 } as Pub, f, x)).toBe("no");
  });
  it("lists each station once, in order, across branches", () => {
    const s = (branch: number, seq: number, id: string) => ({ branch, seq, station_id: id, name: id, latitude: 0, longitude: 0 }) as LineStation;
    expect(stationsInOrder([s(2, 1, "A"), s(1, 2, "B"), s(1, 1, "A"), s(2, 2, "C")]).map((x) => x.station_id)).toEqual(["A", "B", "C"]);
  });
});
