import { NavLink, Outlet, useLocation } from "react-router";
import { useEffect } from "react";
import { useAuth } from "../lib/auth";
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

export function Layout() {
  const { linkProblem } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  // Design K: glass (lights on) or board (lights off, the Market); the CSS fades between them in 400 ms
  useEffect(() => {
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
        <p>Pub data © <a href="https://www.openstreetmap.org/copyright" rel="noreferrer" target="_blank">OpenStreetMap</a> contributors.</p>
      </footer>
      {bubble && <AskBubble />}
      <nav className="tabbar" aria-label="Main">
        {TABS.map(({ to, label, Icon, also }) => (
          <NavLink key={to} to={to} className={({ isActive }) => (isActive || also.some((a) => pathname.startsWith(a)) ? "tab on" : "tab")}>
            <Icon />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
