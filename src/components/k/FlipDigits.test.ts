import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FlipDigits } from "./FlipDigits";

describe("FlipDigits", () => {
  it("keeps the space in 5.12 PC (a lone space in an inline-block collapses)", () => {
    const html = renderToStaticMarkup(createElement(FlipDigits, { value: "5.12 PC" }));
    expect(html).toContain(" ");
    expect(html.replace(/<[^>]+>/g, "").replace(/ |&nbsp;/g, " ")).toBe("5.12 PC");
  });
});
