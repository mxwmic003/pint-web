import { describe, expect, it } from "vitest";
import { spotWords, tally, type Iou } from "./rounds";

const iou = (friend: string, i_owe: boolean, status = "open"): Iou => ({ id: 1, friend, i_owe, note: null, status, waiting_for_me: false, created_at: "" });

describe("rounds and IOUs (like the app)", () => {
  it("adds up open IOUs per friend", () => {
    expect(tally([iou("sam", false), iou("sam", false), iou("jo", true), iou("jo", false), iou("al", true), iou("al", true, "settled")]))
      .toEqual([{ friend: "al", net: -1 }, { friend: "sam", net: 2 }]);
  });
  it("describes where a friend is sitting", () => {
    expect(spotWords({ spot: "garden", seats_saved: 2, spot_note: "Under the big umbrella" })).toBe("In the garden · saving 2 seats · Under the big umbrella");
    expect(spotWords({ spot: "bar", seats_saved: 1, spot_note: null })).toBe("By the bar · saving 1 seat");
    expect(spotWords({ spot: null, seats_saved: 0, spot_note: null })).toBe("");
  });
});
