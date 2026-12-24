import { IS_TEST_PROJECT } from "../config";

// The new navigation (NAV_PROTO.md, phase 1, PARITY GAP 16; Michael 16 Dec): Explore · a big centre 🍺 · Market, Me from
// your picture. ON on the live site since the 23 Dec release, together with the app's (switch both together).
// The test build follows the live switch too (24 Dec: the browser tests moved onto the new navigation); a test that
// still needs the old navigation sets localStorage "newNav" = "0" ("1" forces the new one). IS_TEST_PROJECT is fixed
// when the site is built, so the live build ignores localStorage and follows NEW_NAV_LIVE only.
export const NEW_NAV_LIVE = true;

/** Whether the new navigation shows: the live build follows NEW_NAV_LIVE; the test build too, unless a test overrides it */
export function newNavOn(isTest: boolean, live: boolean, stored: string | null): boolean {
  if (isTest && (stored === "0" || stored === "1")) return stored === "1";
  return live;
}

export const NEW_NAV = newNavOn(IS_TEST_PROJECT, NEW_NAV_LIVE, typeof localStorage !== "undefined" ? localStorage.getItem("newNav") : null);
