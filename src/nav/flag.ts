import { IS_TEST_PROJECT } from "../config";

// The new navigation (NAV_PROTO.md, phase 1, PARITY GAP 16; Michael 16 Dec): Explore · a big centre 🍺 · Market, Me from
// your picture. ON on the live site since the 23 Dec release, together with the app's (switch both together).
// The test build keeps today's navigation unless a test asks for the new one with localStorage "newNav" = "1"
// (newnav, progression and preshow do): most browser tests were written around Home and the tab bar. IS_TEST_PROJECT is
// fixed when the site is built, so the live build ignores localStorage and follows NEW_NAV_LIVE only.
export const NEW_NAV_LIVE = true;

/** Whether the new navigation shows: the live build follows NEW_NAV_LIVE; the test build follows localStorage only */
export function newNavOn(isTest: boolean, live: boolean, stored: string | null): boolean {
  return isTest ? stored === "1" : live;
}

export const NEW_NAV = newNavOn(IS_TEST_PROJECT, NEW_NAV_LIVE, typeof localStorage !== "undefined" ? localStorage.getItem("newNav") : null);
