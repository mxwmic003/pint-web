import { NavLink, Outlet, useLocation } from "react-router";
import { useEffect } from "react";
import { useAuth } from "../lib/auth";
import { InstallHint } from "./InstallHint";
import { AccountIcon, MapIcon, MarketIcon, PricesIcon, WalletIcon } from "./Icons";

// The app's tab bar: Prices, Market, Map, Wallet, Account (the Wallet is read-only on the web)
const TABS = [
  { to: "/prices", label: "Prices", Icon: PricesIcon },
  { to: "/market", label: "Market", Icon: MarketIcon },
  { to: "/map", label: "Map", Icon: MapIcon },
  { to: "/wallet", label: "Wallet", Icon: WalletIcon },
  { to: "/account", label: "Account", Icon: AccountIcon },
];

export function Layout() {
  const { linkProblem } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);

  return (
    <div className="page">
      <InstallHint />
      {linkProblem && (
        <p className="notice">Your email is confirmed. That link was opened in a different browser, so please sign in on the Account tab.</p>
      )}
      <main>
        <Outlet />
      </main>
      <footer>
        <p>Practice market prices are in Pint Credits, which aren't money. Please drink responsibly.</p>
        <p>Pub data © <a href="https://www.openstreetmap.org/copyright" rel="noreferrer" target="_blank">OpenStreetMap</a> contributors.</p>
      </footer>
      <nav className="tabbar" aria-label="Main">
        {TABS.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => (isActive ? "tab on" : "tab")}>
            <Icon />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
