import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Phase 2 and later are city-ready: no London, £, centre point, time zone or price limit outside src/lib/city.ts.
// (The practice market and Wallet are London-only for now and use format.ts; they move to city.ts with the city layer.)
const CITY_READY = [
  "pages/PricesPage.tsx", "pages/MapPage.tsx", "pages/PubPage.tsx", "pages/OwnerPage.tsx", "pages/PriceScoutPage.tsx",
  "lib/pubs.ts", "lib/filters.ts", "lib/sun.ts", "lib/pubHooks.ts", "lib/rewards.ts",
  "components/PubRow.tsx", "components/FilterSheet.tsx",
];

/** The code without its comments (comments may give examples like "Still £5.50?") */
const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

describe("city-ready: one city source", () => {
  for (const file of CITY_READY) {
    it(`${file} has no hard-coded city`, () => {
      const text = code(readFileSync(join(__dirname, file), "utf8")).replace(/london_weather/g, "");
      expect(text).not.toMatch(/London|£|Europe\/|\bgbp\(|51\.5\d|-0\.1\d\d/);
    });
  }
});
