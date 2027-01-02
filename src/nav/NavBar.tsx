import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router";
import { useAuth } from "../lib/auth";
import { KExploreIcon, KMarketIcon } from "../components/k/KIcons";
import { lightsDim } from "../components/Layout";
import { SkeletonRows } from "../components/Skeleton";
// For you's cards load when the panel first opens (30 Dec): they bring Home, Friends and the QR code reader, which the
// start page doesn't need (Lighthouse on a phone)
const ForYouCards = lazy(() => import("../pages/HomePage").then((m) => ({ default: m.ForYouCards })));
import { PintSheet } from "./PintSheet";
import { OPEN_IM_HERE } from "../lib/tour";
import "./nav.css";
import { PintGlass } from "../components/k/Icon";

// The new navigation (NAV_PROTO.md, phase 1, PARITY GAP 16): Explore (opens on the map) · a big centre 🍺 ("I'm here")
// · Market. Me opens from your picture at the top right; the Wallet is inside Me, with "Your pints" on Market.

export function NavTabBar() {
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  // What next? › Report a price where you are opens this sheet (the walkthrough, §5.3)
  useEffect(() => { const o = () => setOpen(true); window.addEventListener(OPEN_IM_HERE, o); return () => window.removeEventListener(OPEN_IM_HERE, o); }, []);
  const explore = ["/explore", "/map", "/prices", "/home"].some((a) => pathname.startsWith(a));
  return (
    <>
      <nav className="tabbar nav-tabbar" aria-label="Main">
        <NavLink to="/map" data-tour="explore" {...lightsDim(pathname, "/map")} className={explore ? "tab on" : "tab"}><KExploreIcon /><span>Explore</span></NavLink>
        <button type="button" className="nav-pint" aria-label="I'm here: rate a pint or report a price" data-testid="nav-pint" data-tour="im-here" onClick={() => setOpen(true)}>
          <PintGlass size={40} outline="#3A1F04" pour />
        </button>
        <NavLink to="/market" data-tour="market" {...lightsDim(pathname, "/market")} className={({ isActive }) => (isActive ? "tab on" : "tab")}><KMarketIcon /><span>Market</span></NavLink>
      </nav>
      {open && <PintSheet onClose={() => setOpen(false)} />}
    </>
  );
}

/** Your picture, top right on every screen: opens Me (signed out: 👤, which opens sign-in) */
export function MeAvatar() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const name = (session?.user.user_metadata?.display_name as string | undefined) || session?.user.email?.split("@")[0] || "";
  const initials = name.split(/[\s._-]+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("") || "👤";
  const on = pathname.startsWith("/account") || pathname.startsWith("/wallet") || pathname.startsWith("/friends");
  return (
    <div className="nav-top">
      <button type="button" className={`nav-me${on ? " on" : ""}`} aria-label="Me" data-testid="nav-me" data-tour="me" onClick={() => navigate("/account")}>{initials}</button>
    </div>
  );
}

/** Home's "For you" cards in a panel over the map, as on the app (Michael, 16 Dec: not a pull-up sheet, which would
 *  cover the 🍺 and the tab bar). It opens from "For you ⌃" next to List | Map and sits between your picture and that
 *  switch. Close it with "For you ⌄", "Map", Escape, or by pulling its top edge down. */
export function ForYouPanel({ onClose }: { onClose: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const startY = useRef<number | null>(null);
  useEffect(() => {
    heading.current?.focus();
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);
  // when it closes, focus goes back to "For you" (unless you've already moved on, e.g. tapped a card's link)
  useEffect(() => () => {
    const a = document.activeElement;
    if (!a || a === document.body || a.closest("#nav-foryou") || a.closest(".explore-switch")) {
      (document.querySelector("[data-testid='nav-foryou-toggle']") as HTMLElement | null)?.focus();
    }
  }, []);
  return (
    <section id="nav-foryou" className="nav-foryou" aria-labelledby="nav-foryou-title" data-testid="nav-foryou">
      <div className="nav-foryou-head"
        onPointerDown={(e) => { startY.current = e.clientY; }}
        onPointerUp={(e) => { const y0 = startY.current; startY.current = null; if (y0 != null && e.clientY - y0 > 30) onClose(); }}>
        <span className="nav-grip" aria-hidden="true" />
        <h2 id="nav-foryou-title" ref={heading} tabIndex={-1}>For you</h2>
        <span className="muted small">Pull down or tap Map for the map</span>
      </div>
      <div className="nav-foryou-body stack"><Suspense fallback={<SkeletonRows rows={3} label="Loading For you" />}><ForYouCards /></Suspense></div>
    </section>
  );
}
