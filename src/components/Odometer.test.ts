import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Odometer } from "./Odometer";

describe("odometer", () => {
  it("the page's text is the number once; the rolling digits are a hidden picture", () => {
    const html = renderToStaticMarkup(createElement(Odometer, { text: "£12.50", testid: "t" }));
    const text = html.replace(/<[^>]+>/g, "");
    expect(text).toBe("£12.50");
    expect(html).toContain('aria-hidden="true"');
    expect(html.match(/class="odo-col"/g)).toHaveLength(4);
    expect(html).toContain('style="--d:5"');
    expect(html).toContain('data-c="£"');
  });
});
