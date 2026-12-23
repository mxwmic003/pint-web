import { IS_TEST_PROJECT } from "../config";

// The new navigation (NAV_PROTO.md, phase 1, PARITY GAP 16; Michael 16 Dec): Explore · a big centre 🍺 · Market, Me from
// your picture. OFF on the live site until the app and the web both pass; then set NEW_NAV_LIVE to true (the app has
// its own switch: switch both together). The browser tests turn it on per test with localStorage "newNav" = "1";
// that only works on the test build (IS_TEST_PROJECT is fixed when the site is built, so the live build drops it).
export const NEW_NAV_LIVE = true;   // on with the 23 Dec release, together with the app's (Michael, 23 Dec)
export const NEW_NAV = NEW_NAV_LIVE || (IS_TEST_PROJECT && typeof localStorage !== "undefined" && localStorage.getItem("newNav") === "1");
