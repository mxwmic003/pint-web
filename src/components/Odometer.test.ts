import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Odometer } from "./Odometer";

describe("odometer", () => {
  it("at rest it's plain text: the number once, no rolling picture", () => {
    const html = renderToStaticMarkup(createElement(Odometer, { text: "£12.50", testid: "t" }));
    expect(html.replace(/<[^>]+>/g, "")).toBe("£12.50");
    expect(html).not.toContain("odo-roll");
  });
});
