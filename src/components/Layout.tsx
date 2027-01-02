import { Link, NavLink, Outlet, useLocation } from "react-router";
import { lazy, Suspense, useEffect, useLayoutEffect } from "react";
import { offerPending, useTour } from "../lib/tour";
// the walkthrough (§5.3) loads only when it has something to show (the start page stays light)
const TourHost = lazy(() => import("./Tour").then((m) => ({ default: m.TourHost })));
import { MeAvatar, NavTabBar } from "../nav/NavBar";
import { NEW_NAV } from "../nav/flag";
import { useAuth } from "../lib/auth";
import { useAiCoreSync } from "../lib/aiCore";
import { InstallHint } from "./InstallHint";
import { AskBubble } from "./AskBubble";
import { KExploreIcon, KHomeIcon, KMarketIcon, KMeIcon, KWalletIcon } from "./k/KIcons";
import { Bubbles } from "./k/Bubbles";
import { groupFor, lookFor } from "../lib/look";

// The app's tab bar (2 Dec): Home, Explore (the pub list and the Map), Market, Wallet, Me (the Wallet is read-only here)
const TABS = [
  { to: "/home", label: "Home", Icon: KHomeIcon, also: [] as string[] },
  { to: "/explore", label: "Explore", Icon: KExploreIcon, also: ["/prices", "/map"] },
  { to: "/market", label: "Market", Icon: KMarketIcon, also: [] },
  { to: "/wallet", label: "Wallet", Icon: KWalletIcon, also: [] },
  { to: "/account", label: "Me", Icon: KMeIcon, also: ["/friends", "/admin", "/crawl"] },
];

/** "Lights dim" (9 Dec): moving between the Market's board and the glass screens is a real 400 ms crossfade (the View
 *  Transitions API, via react-router), never a blank frame. Browsers without it, and reduced motion, keep the plain
 *  fade of the dark layer (.k-lights). */
export function lightsDim(from: string, to: string): { viewTransition: boolean; onClick?: () => void } {
  const crossfade = lookFor(from) !== lookFor(to) && typeof document !== "undefined" && "startViewTransition" in document;
  if (!crossfade) return { viewTransition: false };
  // while the crossfade runs, the dark layer switches at once (its own fade would show a glass frame in the "after" picture)
  return { viewTransition: true, onClick: () => {
    const root = document.documentElement;
    root.dataset.vt = "1";
    window.setTimeout(() => { delete root.dataset.vt; }, 600);
  } };
}

export function Layout() {
  const tour = useTour();
  const { linkProblem } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  useAiCoreSync();   // AI core: a welcome "yes" sent at sign-in, and the plan's look (only if no appearance was chosen)
  // Design K: glass (lights on) or board (lights off, the Market). Set before the browser paints (a layout effect), so a
  // view transition's "after" picture already has the new look; see lightsDim() for the 400 ms crossfade.
  useLayoutEffect(() => {
    document.documentElement.dataset.look = lookFor(pathname);
    const group = groupFor(pathname);
    if (group) document.documentElement.dataset.group = group; else delete document.documentElement.dataset.group;
  }, [pathname]);
  // The Ask bubble on the pages where people look for a pub (not on the map, which has its own buttons)
  const bubble = pathname === "/home" || pathname === "/prices" || pathname === "/market";

  return (
    <div className={`page${bubble ? " has-bubble" : ""}`}>
      <div className="k-lights" aria-hidden="true" />
      <Bubbles />
      <InstallHint />
      {linkProblem && (
        <p className="notice">Your email is confirmed. That link was opened in a different browser, so please sign in on the Me tab.</p>
      )}
      <main>
        <Outlet />
      </main>
      <footer>
        <p>Practice market prices are in Pint Credits, which aren't money. Please drink responsibly.</p>
        <p>Pub data © <a href="https://www.openstreetmap.org/copyright" rel="noreferrer" target="_blank">OpenStreetMap</a> contributors. <Link to="/account/about">About and data sources</Link> · <Link to="/privacy">Privacy policy</Link></p>
      </footer>
      {(() => { const t = tour; return (t.running != null || t.whatNext || offerPending()) && <Suspense fallback={null}><TourHost /></Suspense>; })()}
      {bubble && <AskBubble />}
      {NEW_NAV ? <><MeAvatar /><NavTabBar /></> : <nav className="tabbar" aria-label="Main">
        {TABS.map(({ to, label, Icon, also }) => (
          <NavLink key={to} to={to} {...lightsDim(pathname, to)} className={({ isActive }) => (isActive || also.some((a) => pathname.startsWith(a)) ? "tab on" : "tab")}>
            <Icon />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>}
    </div>
  );
}
