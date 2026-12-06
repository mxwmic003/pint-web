import { describe, expect, it } from "vitest";
import { byArea, proofWords } from "./passport";

const stamp = (pub: string, area: string | null, first_at: string) => ({ pub_id: 1, pub, area, city: "London", first_at, proof: "here" });

describe("Pint passport", () => {
  it("groups stamps by area, biggest area first, newest stamp first", () => {
    const areas = byArea([stamp("A", "Soho", "2026-12-01"), stamp("B", "Clapham", "2026-12-02"), stamp("C", "Soho", "2026-12-03"), stamp("D", null, "2026-12-04")]);
    expect(areas.map((a) => a.name)).toEqual(["Soho", "Clapham", "Other"]);
    expect(areas[0].stamps.map((s) => s.pub)).toEqual(["C", "A"]);
  });
  it("says how the server knew you were there", () => {
    expect(proofWords("check_in")).toBe("Checked in");
    expect(proofWords("pint")).toBe("Pint redeemed");
    expect(proofWords("something new")).toBe("Visited");
  });
});
