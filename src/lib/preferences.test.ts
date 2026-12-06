import { describe, expect, it } from "vitest";
import { toggle } from "./preferences";

describe("onboarding choices", () => {
  it("taps a choice on, then off", () => {
    expect(toggle([], "Lager")).toEqual(["Lager"]);
    expect(toggle(["Lager", "Cider"], "Lager")).toEqual(["Cider"]);
  });
});
