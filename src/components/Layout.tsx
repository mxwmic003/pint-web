import { NavLink, Outlet, useLocation } from "react-router";
import { useEffect } from "react";
import { useAuth } from "../lib/auth";
import { InstallHint } from "./InstallHint";
import { AskBubble } from "./AskBubble";
import { AccountIcon, HomeIcon, MapIcon, MarketIcon, WalletIcon } from "./Icons";

// The app's tab bar (2 Dec): Home, Explore (the pub list and the Map), Market, Wallet, Me (the Wallet is read-only here)
const TABS = [
  { to: "/home", label: "Home", Icon: HomeIcon, also: [] as string[] },
  { to: "/explore", label: "Explore", Icon: MapIcon, also: ["/prices", "/map"] },
  { to: "/market", label: "Market", Icon: MarketIcon, also: [] },
  { to: "/wallet", label: "Wallet", Icon: WalletIcon, also: [] },
  { to: "/account", label: "Me", Icon: AccountIcon, also: ["/friends", "/admin", "/crawl"] },
];

export function Layout() {
  const { linkProblem } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  // The Ask bubble on the pages where people look for a pub (not on the map, which has its own buttons)
  const bubble = pathname === "/home" || pathname === "/prices";

  return (
    <div className={`page${bubble ? " has-bubble" : ""}`}>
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
