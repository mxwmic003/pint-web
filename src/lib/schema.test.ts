import { describe, expect, it } from "vitest";
import { pubJsonLd } from "./schema";

const pub = { id: 12, name: "The Lamplighter (test)", address: "1 Test Street", area: "Soho", latitude: 51.5, longitude: -0.13 };

describe("schema.org for pubs", () => {
  it("only for pubs whose owner is on Pint Trader", () => {
    expect(pubJsonLd({ ...pub, on_pint_trader: false })).toBeNull();
    expect(pubJsonLd({ ...pub, on_pint_trader: null })).toBeNull();
    const d = pubJsonLd({ ...pub, on_pint_trader: true }) as Record<string, unknown>;
    expect(d["@type"]).toBe("BarOrPub");
    expect(d.url).toBe("https://mxwmic003.github.io/pint-web/#/prices/pub/12");
    expect(d.address).toEqual({ "@type": "PostalAddress", streetAddress: "1 Test Street", addressLocality: "Soho" });
  });
  it("no prices, ratings or hours", () => {
    const text = JSON.stringify(pubJsonLd({ ...pub, on_pint_trader: true }));
    expect(text).not.toMatch(/"(price\w*|offers|aggregateRating|review|openingHours\w*)":/i);
  });
});
